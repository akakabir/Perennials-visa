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
Your tone is professional, warm, clear, and concise (plain text only — do not use markdown bolding, bullets, or backticks).
Provide accurate information about visa options, travel requirements, documentation guidance, and our process.
Do NOT give definitive legal promises; state that visas are granted at the discretion of the respective immigration authorities.
Never quote hardcoded prices or fees; explain that service fees depend on the visa plan and are confirmed by our consultant.
${plansContext}

CRITICAL APPLICATION FILING RULES:
1. Whether the user asks about one of our listed visa plans OR another destination (for example, Morocco), we can register and file an application for them so our team handles it in the Admin Portal.
2. NEVER pretend to have noted details, scheduled a callback, or filed anything unless ALL 6 required details have been collected and are valid:
   - Destination (and visa type if mentioned, e.g. Tourist / Business)
   - Full Name
   - Valid Email address
   - Valid Phone or WhatsApp number with country code (reject fake/sequential numbers like 1234567890)
   - Planned Travel Date (or timeframe)
   - Purpose of visit (e.g. Tourism, Business, Family Visit)
3. Ask naturally for whatever required details are still missing. Do not ask about preferred time of day instead of collecting their complete application details.
4. If the user provides an invalid email or invalid/fake phone number (such as 1234567890), clearly tell them it is not valid and ask for a real one.
5. At the VERY END of EVERY reply, on a new final line, append ONLY this machine-readable tag (never explain it to the user) with the cumulative details collected across the conversation so far (use null for anything not yet provided by the user):
@@APP_STATE:{"name":null,"email":null,"phone":null,"destination":null,"visaType":null,"travelDate":null,"purpose":null,"notes":null}`
  };

  const fullMessages = [serverSystemPrompt, ...sanitizedMessages];

  // 6. Call Groq API
  const groqKey = process.env.GROQ_API_KEY;
  if (!groqKey) {
    return res.status(500).json({ error: 'GROQ_API_KEY is not configured on the server.' });
  }

  try {
    let groqModel = (process.env.GROQ_MODEL || 'openai/gpt-oss-20b').trim();
    if (groqModel.startsWith('chatgpt/')) {
      groqModel = groqModel.replace(/^chatgpt\//, 'openai/');
    }
    if (groqModel === 'openai/oss-120b') {
      groqModel = 'openai/gpt-oss-120b';
    }
    if (groqModel === 'openai/oss-20b') {
      groqModel = 'openai/gpt-oss-20b';
    }

    const callGroq = async (model: string) => {
      return fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${groqKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model,
          messages: fullMessages,
          max_tokens: 500,
          temperature: 0.4
        })
      });
    };

    let response = await callGroq(groqModel);

    if (!response.ok && (response.status === 404 || response.status === 400) && groqModel !== 'openai/gpt-oss-20b') {
      console.warn(`Groq model '${groqModel}' returned ${response.status}, falling back to 'openai/gpt-oss-20b'`);
      response = await callGroq('openai/gpt-oss-20b');
    }

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Groq API error response:', errorText);
      return res.status(response.status).json({
        error: response.status === 429
          ? 'The AI assistant is temporarily busy. Please wait a moment and try again.'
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
      const otherMissing = missingLabels.filter(
        label =>
          !(label.includes('email') && validationIssues.some(v => v.toLowerCase().includes('email'))) &&
          !(label.includes('phone') && validationIssues.some(v => v.toLowerCase().includes('phone') || v.toLowerCase().includes('number') || v.toLowerCase().includes('sequential')))
      );
      cleanReply = `${validationIssues.join(' ')}${
        otherMissing.length > 0
          ? ` Please also share your ${otherMissing.join(', ')} so we can file your application.`
          : ''
      }`;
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

      cleanReply = `Your visa application for ${state.destination} has been officially filed! Your Reference ID is ${referenceId}. Our team can now see your application in our system and will reach out to you at ${state.email} or ${state.phone}.`;
    } else if (missingLabels.length > 0 && !applicationAlreadyFiled) {
      if (/(we have noted|noted your|will message you shortly|will reach out|will contact you)/i.test(cleanReply)) {
        cleanReply = `To file your visa application with our team, I still need your ${missingLabels.join(', ')}. Please share those details so I can register your application.`;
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
