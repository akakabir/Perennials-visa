import crypto from 'crypto';
import { adminDb, adminReady } from './_firebaseAdmin.js';
import { checkRateLimit, getClientIp } from './_rateLimit.js';
import { validateEmail, validatePhone } from './_validation.js';

const UNAMBIGUOUS_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateReferenceId(prefix: 'APP' | 'LEAD' = 'APP'): string {
  const bytes = crypto.randomBytes(10);
  let token = '';
  for (let i = 0; i < 10; i++) {
    token += UNAMBIGUOUS_CHARS[bytes[i] % UNAMBIGUOUS_CHARS.length];
  }
  return `${prefix}-${token}`;
}

interface ExtractedAppState {
  name: string | null;
  email: string | null;
  phone: string | null;
  destination: string | null;
  visaType: string | null;
  travelDate: string | null;
  purpose: string | null;
  notes: string | null;
}

function cleanStringField(val: unknown): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  if (!trimmed || /^(null|none|n\/a|unknown|undefined)$/i.test(trimmed)) return null;
  return trimmed;
}

function stripMarkdown(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/gs, '$1')
    .replace(/__(.+?)__/gs, '$1')
    .replace(/^\s*#{1,6}\s+/gm, '')
    .replace(/^\s*[*-]\s+/gm, '• ')
    .replace(/[*`]/g, '')
    .trim();
}

function extractAppStateFromReply(rawContent: string): {
  cleanReply: string;
  state: ExtractedAppState;
} {
  const defaultState: ExtractedAppState = {
    name: null,
    email: null,
    phone: null,
    destination: null,
    visaType: null,
    travelDate: null,
    purpose: null,
    notes: null,
  };

  const markerMatch = rawContent.match(/@@APP_STATE:\s*(\{[\s\S]*?\})\s*(?:```)?\s*$/);
  if (!markerMatch) {
    return { cleanReply: stripMarkdown(rawContent), state: defaultState };
  }

  const cleanReply = stripMarkdown(rawContent.slice(0, markerMatch.index).trim());
  try {
    const parsed = JSON.parse(markerMatch[1]);
    return {
      cleanReply,
      state: {
        name: cleanStringField(parsed.name),
        email: cleanStringField(parsed.email),
        phone: cleanStringField(parsed.phone),
        destination: cleanStringField(parsed.destination),
        visaType: cleanStringField(parsed.visaType),
        travelDate: cleanStringField(parsed.travelDate),
        purpose: cleanStringField(parsed.purpose),
        notes: cleanStringField(parsed.notes),
      },
    };
  } catch {
    return { cleanReply, state: defaultState };
  }
}

function detectInvalidEmailInText(text: string): string | null {
  const emailLikeTokens = text.match(/\S+@\S*/g);
  if (!emailLikeTokens) return null;
  for (const token of emailLikeTokens) {
    const cleaned = token.replace(/[,;!?)]+$/, '');
    const check = validateEmail(cleaned);
    if (!check.valid) {
      return check.reason || 'Please enter a valid email address (for example, name@example.com).';
    }
  }
  return null;
}

function detectInvalidPhoneInText(text: string): string | null {
  const trimmed = text.trim();
  // Skip obvious ISO/slash dates like 2026-12-10 or 12/05/2026
  if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(trimmed) || /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(trimmed)) {
    return null;
  }

  if (!trimmed.includes('@') && /^[+\d\s().-]{4,}$/.test(trimmed)) {
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length >= 5 || (digits.length > 0 && digits.length !== 4)) {
      const check = validatePhone(trimmed);
      if (!check.valid) {
        return check.reason || 'Please provide a valid phone or WhatsApp number.';
      }
    }
  }

  const candidates = trimmed.match(/(?:\+?\d[\d\s().-]{4,}\d)/g);
  if (!candidates) return null;
  for (const cand of candidates) {
    const c = cand.trim();
    if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(c) || /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(c)) {
      continue;
    }
    const check = validatePhone(c);
    if (!check.valid) {
      return check.reason || 'Please provide a valid phone or WhatsApp number.';
    }
  }
  return null;
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // 1. Origin verification
  const origin = req.headers?.origin || req.headers?.referer || '';
  const appUrl = process.env.APP_URL || '';
  const isDev = process.env.NODE_ENV !== 'production';

  if (appUrl) {
    let allowed = false;
    try {
      const appUrlHost = new URL(appUrl).host;
      if (origin) {
        const originHost = new URL(origin).host;
        if (originHost === appUrlHost) allowed = true;
      }
    } catch {
      // url parse error
    }

    if (isDev && origin && (origin.includes('localhost') || origin.includes('127.0.0.1'))) {
      allowed = true;
    }

    if (!allowed && !isDev) {
      return res.status(403).json({ error: 'Forbidden: Origin verification failed.' });
    }
  }

  // 2. Rate limiting: 25 requests per 10 minutes per IP
  const clientIp = getClientIp(req);
  const rateLimit = await checkRateLimit(`chat:${clientIp}`, 25, 600);
  if (!rateLimit.allowed) {
    return res.status(429).json({
      error: 'Too many messages sent. Please wait a few minutes before asking another question.'
    });
  }

  // 3. Validate messages array
  const rawMessages = req.body?.messages;
  if (!rawMessages || !Array.isArray(rawMessages) || rawMessages.length === 0) {
    return res.status(400).json({ error: 'Invalid or empty messages array.' });
  }

  if (rawMessages.length > 40) {
    return res.status(400).json({ error: 'Maximum 40 messages per conversation session.' });
  }

  for (const m of rawMessages) {
    if (!m || typeof m.content !== 'string' || typeof m.role !== 'string') {
      return res.status(400).json({ error: 'Invalid message payload format.' });
    }
    if (m.content.length > 1000) {
      return res.status(400).json({ error: 'Message exceeds maximum length of 1,000 characters.' });
    }
  }

  // 4. Drop any client-supplied 'system' messages
  const sanitizedMessages = rawMessages
    .filter((m: any) => m.role !== 'system')
    .map((m: any) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m.content).trim()
    }));

  const applicationAlreadyFiled = Boolean(req.body?.applicationFiled);

  // 5. Read active visa plans to build authentic server-side system prompt & plan matching
  let plansContext = '';
  const activePlans: Array<{ id: string; name: string; destinationCountry: string }> = [];
  try {
    if (!adminReady) throw new Error('admin credentials unavailable');
    const plansSnap = await adminDb.collection('visaPlans')
      .where('status', '==', 'active')
      .get();

    if (!plansSnap.empty) {
      const planSummaries = plansSnap.docs.map((doc: any) => {
        const p = doc.data();
        activePlans.push({
          id: doc.id,
          name: String(p.name || ''),
          destinationCountry: String(p.destinationCountry || ''),
        });
        return `• ${p.name || ''} (${p.destinationCountry || ''}): ${p.description || ''} | Requirements: ${(p.requirements || []).join(', ')} | Processing: ${p.processingTime || 'Standard'}`;
      });
      plansContext = `Current Active Visa Plans offered:\n${planSummaries.join('\n')}`;
    }
  } catch (err) {
    console.warn('Could not read visaPlans for chat prompt:', err);
  }

  const serverSystemPrompt = {
    role: 'system',
    content: `You are the official AI visa consultant and application intake assistant for Perennials Visa.
Your responses must be STRICTLY SHORT, WARM, and CONCISE (maximum 2 to 3 sentences, strictly under 45 words per reply). Nobody will read long essays!
Provide quick, helpful visa information in plain text only. Do NOT use markdown bolding (**), asterisks (*), bullet points (• or -), or numbered lists (1. 2.).
Do NOT give definitive legal promises; visas are granted at the discretion of immigration authorities.
Never quote hardcoded prices or fees; explain that service fees are confirmed by our consultant based on the visa plan.
${plansContext}

CRITICAL RULES:
1. STRICTLY CONCISE: Never write long paragraphs, never dump bulleted requirement lists, and never ask for all details in a numbered questionnaire at once. Keep it to 1-2 brief sentences.
2. ONE OR TWO QUESTIONS AT A TIME: When asking for missing details, ask for only 1 or 2 items naturally (for example: "We support Canadian Visitor Visas! To start, what is your full name and planned travel date?").
3. REQUIRED APPLICATION DETAILS: To officially file the application in our Admin Portal, we need these 6 valid details across the conversation:
   - Destination country (and visa type if known)
   - Full Name
   - Valid Email address
   - Valid Phone or WhatsApp number with country code (reject fake/sequential numbers like 1234567890)
   - Planned Travel Date (or timeframe)
   - Purpose of visit (e.g. Tourism, Business, Family)
4. If an email or phone number is invalid or fake (such as 1234567890), briefly state in one sentence that it is invalid and ask for a valid one.
5. At the VERY END of EVERY reply, on a new final line, append ONLY this machine-readable tag (never explain it to the user) with cumulative details collected so far (use null for anything not yet provided):
@@APP_STATE:{"name":null,"email":null,"phone":null,"destination":null,"visaType":null,"travelDate":null,"purpose":null,"notes":null}`
  };

  const fullMessages = [serverSystemPrompt, ...sanitizedMessages];

  // 6. Gather all configured Groq keys (Primary + 2 Backups for automatic rate-limit failover)
  const rawGroqKeys = [
    process.env.GROQ_API_KEY,
    process.env.GROQ_API_KEY_1,
    process.env.GROQ_API_KEY_2,
    process.env.GROQ_BACKUP_API_KEY,
    process.env.GROQ_BACKUP_API_KEY_1,
    process.env.GROQ_API_KEY_3,
    process.env.GROQ_BACKUP_API_KEY_2,
  ];
  const groqKeys = Array.from(
    new Set(rawGroqKeys.map(k => (typeof k === 'string' ? k.trim() : '')).filter(Boolean))
  );

  if (groqKeys.length === 0) {
    return res.status(500).json({ error: 'No GROQ API keys are configured on the server.' });
  }

  // Model default is openai/gpt-oss-120b across all keys
  let groqModel = (process.env.GROQ_MODEL || 'openai/gpt-oss-120b').trim();
  if (groqModel.startsWith('chatgpt/')) {
    groqModel = groqModel.replace(/^chatgpt\//, 'openai/');
  }
  if (groqModel === 'openai/oss-120b' || groqModel === 'gpt-oss-120b') {
    groqModel = 'openai/gpt-oss-120b';
  }
  if (groqModel === 'openai/oss-20b' || groqModel === 'gpt-oss-20b') {
    groqModel = 'openai/gpt-oss-20b';
  }

  try {
    let response: any = null;
    let lastErrorStatus = 500;
    let lastErrorText = '';

    for (let keyIdx = 0; keyIdx < groqKeys.length; keyIdx++) {
      const currentKey = groqKeys[keyIdx];
      const keyLabel = `Key #${keyIdx + 1}${keyIdx === 0 ? ' (primary)' : ` (backup ${keyIdx})`}`;

      try {
        const callGroq = async (model: string) => {
          return fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${currentKey}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              model,
              messages: fullMessages,
              max_tokens: 650,
              temperature: 0.3
            })
          });
        };

        let res = await callGroq(groqModel);

        // Fallback model if gpt-oss-120b is unavailable or returns 404/400
        if (!res.ok && (res.status === 404 || res.status === 400) && groqModel !== 'openai/gpt-oss-20b') {
          console.warn(`Groq model '${groqModel}' returned ${res.status} on ${keyLabel}, falling back to 'openai/gpt-oss-20b'`);
          res = await callGroq('openai/gpt-oss-20b');
        }

        if (res.ok) {
          response = res;
          break;
        }

        lastErrorStatus = res.status;
        lastErrorText = await res.text();
        console.warn(`Groq ${keyLabel} returned HTTP ${res.status}: ${lastErrorText.slice(0, 160)}`);

        // If rate limited (429), auth failed (401/403), or server error (5xx), fail over to next backup key
        if ((res.status === 429 || res.status === 401 || res.status === 403 || res.status >= 500) && keyIdx < groqKeys.length - 1) {
          console.log(`Failing over to next backup Groq API key (${keyIdx + 2} of ${groqKeys.length})...`);
          continue;
        }

        break;
      } catch (netErr: any) {
        console.warn(`Groq ${keyLabel} network error:`, netErr?.message || netErr);
        if (keyIdx < groqKeys.length - 1) {
          console.log(`Network error on ${keyLabel}, failing over to backup key...`);
          continue;
        }
      }
    }

    if (!response || !response.ok) {
      return res.status(lastErrorStatus === 429 ? 429 : 500).json({
        error: lastErrorStatus === 429
          ? 'The AI assistant is temporarily busy across all keys. Please wait a moment and try again.'
          : 'Failed to generate response from AI assistant.'
      });
    }

    const data = await response.json();
    const rawContent = String(data?.choices?.[0]?.message?.content || data?.choices?.[0]?.message?.reasoning || '').trim();
    let { cleanReply, state } = extractAppStateFromReply(rawContent);

    // 7. Server-side validation of email & phone
    const lastUserMsg = [...sanitizedMessages].reverse().find(m => m.role === 'user')?.content || '';
    const validationIssues: string[] = [];

    if (state.email) {
      const emailRes = validateEmail(state.email);
      if (!emailRes.valid) {
        validationIssues.push(emailRes.reason || 'Please provide a valid email address.');
        state.email = null;
      } else {
        state.email = emailRes.normalized;
      }
    } else {
      const inlineEmailIssue = detectInvalidEmailInText(lastUserMsg);
      if (inlineEmailIssue) {
        validationIssues.push(inlineEmailIssue);
      }
    }

    if (state.phone) {
      const phoneRes = validatePhone(state.phone);
      if (!phoneRes.valid) {
        validationIssues.push(phoneRes.reason || 'Please provide a valid phone or WhatsApp number.');
        state.phone = null;
      } else {
        state.phone = phoneRes.normalized;
      }
    } else {
      const inlinePhoneIssue = detectInvalidPhoneInText(lastUserMsg);
      if (inlinePhoneIssue) {
        validationIssues.push(inlinePhoneIssue);
      }
    }

    // Validate name sanity
    if (state.name && (state.name.length < 2 || /^\d+$/.test(state.name))) {
      state.name = null;
    }

    const missingLabels: string[] = [];
    if (!state.destination) missingLabels.push('destination');
    if (!state.name) missingLabels.push('full name');
    if (!state.email) missingLabels.push('valid email address');
    if (!state.phone) missingLabels.push('valid phone/WhatsApp number (with country code)');
    if (!state.travelDate) missingLabels.push('planned travel date');
    if (!state.purpose) missingLabels.push('purpose of travel');

    let filedApplication: any = null;
    let pendingApplication: any = null;

    if (validationIssues.length > 0) {
      cleanReply = `${validationIssues[0]} Please provide valid details so we can file your application.`;
    } else if (missingLabels.length === 0 && !applicationAlreadyFiled) {
      const destLower = state.destination!.toLowerCase();
      const matchedPlan = activePlans.find(p =>
        p.name.toLowerCase() === destLower ||
        p.destinationCountry.toLowerCase() === destLower ||
        destLower.includes(p.name.toLowerCase()) ||
        (p.destinationCountry && destLower.includes(p.destinationCountry.toLowerCase()))
      );

      const planId = matchedPlan
        ? matchedPlan.id
        : state.destination!.slice(0, 64);

      const id = `${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const referenceId = generateReferenceId('APP');
      const adminNote = [
        'Chatbot Application',
        `Destination: ${state.destination}`,
        state.visaType ? `Visa Type: ${state.visaType}` : null,
        `Travel Date: ${state.travelDate}`,
        `Purpose: ${state.purpose}`,
        state.notes ? `Notes: ${state.notes}` : null,
      ]
        .filter(Boolean)
        .join(' | ')
        .slice(0, 1000);

      const appDoc = {
        id,
        referenceId,
        name: state.name!.slice(0, 128),
        email: state.email!.slice(0, 256),
        phone: state.phone!.slice(0, 64),
        planId,
        submittedDate: new Date().toISOString(),
        status: 'New' as const,
        adminNote,
      };

      const displayPayload = {
        ...appDoc,
        destination: state.destination!,
        planName: matchedPlan?.name || state.destination!,
        travelDate: state.travelDate!,
        purpose: state.purpose!,
      };

      if (adminReady) {
        try {
          await adminDb.collection('applications').doc(id).set(appDoc);
          filedApplication = { ...displayPayload, savedOnServer: true };
        } catch (writeErr) {
          console.error('Server application write failed, passing pendingApplication to client:', writeErr);
          pendingApplication = { ...displayPayload, savedOnServer: false };
        }
      } else {
        pendingApplication = { ...displayPayload, savedOnServer: false };
      }

      cleanReply = `Your visa application for ${state.destination} has been filed (Ref: ${referenceId})! Our team will contact you at ${state.email} or ${state.phone}.`;
    } else if (missingLabels.length > 0 && !applicationAlreadyFiled) {
      if (/(we have noted|noted your|will message you shortly|will reach out|will contact you|specialist will)/i.test(cleanReply)) {
        const nextMissing = missingLabels.slice(0, 2).join(' and ');
        cleanReply = `To file your visa application, could you share your ${nextMissing}?`;
      }
    }

    if (data?.choices?.[0]?.message) {
      data.choices[0].message.content = cleanReply;
    }

    return res.status(200).json({
      ...data,
      extractedState: state,
      missingFields: missingLabels,
      filedApplication,
      pendingApplication,
    });
  } catch (err: any) {
    console.error('Groq proxy error:', err);
    return res.status(500).json({ error: 'An unexpected error occurred while contacting AI services.' });
  }
}
