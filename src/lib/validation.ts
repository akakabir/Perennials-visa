export interface ValidationResult {
  valid: boolean;
  normalized: string;
  reason?: string;
}

const EMAIL_REGEX =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;

const ASC_DIGITS = '01234567890123456789';
const DESC_DIGITS = '98765432109876543210';

export function validateEmail(raw: string | null | undefined): ValidationResult {
  const normalized = (raw || '').trim().toLowerCase();
  if (!normalized) {
    return { valid: false, normalized: '', reason: 'Please enter an email address.' };
  }
  if (normalized.length > 254 || /\s/.test(normalized) || normalized.includes('..')) {
    return {
      valid: false,
      normalized,
      reason: 'Please enter a valid email address (for example, name@example.com).',
    };
  }
  if (!EMAIL_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      reason: 'That email address does not appear to be valid. Please use a valid format like name@example.com.',
    };
  }
  const parts = normalized.split('@');
  const domainParts = parts[1].split('.');
  const tld = domainParts[domainParts.length - 1];
  if (!/^[a-z]{2,}$/i.test(tld)) {
    return {
      valid: false,
      normalized,
      reason: 'The email domain extension looks invalid. Please check your email address.',
    };
  }
  return { valid: true, normalized };
}

function hasLongSequentialRun(digits: string, minRun = 8): boolean {
  if (digits.length < minRun) return false;
  for (let i = 0; i <= digits.length - minRun; i++) {
    const slice = digits.slice(i, i + minRun);
    if (ASC_DIGITS.includes(slice) || DESC_DIGITS.includes(slice)) {
      return true;
    }
  }
  return false;
}

export function validatePhone(raw: string | null | undefined): ValidationResult {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return { valid: false, normalized: '', reason: 'Please enter a phone or WhatsApp number.' };
  }

  if (!/^[+\d\s().-]+$/.test(trimmed)) {
    return {
      valid: false,
      normalized: trimmed,
      reason: 'Phone number can only contain digits, spaces, hyphens, parentheses, and an optional leading +.',
    };
  }

  const plusIndex = trimmed.indexOf('+');
  if (plusIndex > 0 || (plusIndex === 0 && trimmed.indexOf('+', 1) !== -1)) {
    return {
      valid: false,
      normalized: trimmed,
      reason: 'The + country code symbol can only appear at the start of the phone number.',
    };
  }

  const digits = trimmed.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) {
    return {
      valid: false,
      normalized: trimmed,
      reason: 'Please enter a valid phone or WhatsApp number with 8 to 15 digits (including country code, e.g. +971 50 482 9103).',
    };
  }

  // Reject all identical digits or 8+ identical consecutive digits
  if (/^(\d)\1+$/.test(digits) || /(\d)\1{7,}/.test(digits)) {
    return {
      valid: false,
      normalized: trimmed,
      reason: 'That does not look like a real phone number. Please provide a valid phone or WhatsApp number.',
    };
  }

  // Reject repeating short digit blocks like 12121212 or 123123123
  if (/^(\d{1,3})\1{2,}$/.test(digits)) {
    return {
      valid: false,
      normalized: trimmed,
      reason: 'That does not look like a real phone number. Please provide a valid phone or WhatsApp number.',
    };
  }

  // Reject purely sequential numbers (e.g. 12345678, 1234567890, 9876543210)
  if (ASC_DIGITS.includes(digits) || DESC_DIGITS.includes(digits) || hasLongSequentialRun(digits, 8)) {
    return {
      valid: false,
      normalized: trimmed,
      reason: 'Sequential numbers like 1234567890 are not valid. Please enter your real phone or WhatsApp number with country code.',
    };
  }

  return { valid: true, normalized: trimmed };
}

