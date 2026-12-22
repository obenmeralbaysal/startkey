/**
 * Public application forms: a phone must be a callable number.
 * Turkish numbers are 10 national digits starting with 2-5, optionally with
 * a leading 0, 90, +90 or 0090. Other countries are accepted only when the
 * number is written in international form (+ or 00) with 8-15 digits.
 */
export const APPLICATION_PHONE_MESSAGE = "Geçerli bir telefon numarası girin (örn. 0532 123 45 67).";

export function isValidApplicationPhone(phone: string): boolean {
  const raw = phone.trim();
  if (!raw || /[^\d\s()+\-.\/]/u.test(raw)) return false;
  let international = raw.startsWith("+");
  let digits = raw.replace(/\D+/g, "");
  if (digits.startsWith("00")) {
    international = true;
    digits = digits.slice(2);
  }
  let national: string | null = null;
  if (digits.startsWith("90") && digits.length === 12) national = digits.slice(2);
  else if (digits.startsWith("0") && digits.length === 11) national = digits.slice(1);
  else if (digits.length === 10 && !international) national = digits;
  if (national !== null && /^[2-5]\d{9}$/.test(national)) return true;
  if (international && !digits.startsWith("90")) return digits.length >= 8 && digits.length <= 15;
  return false;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function isValidApplicationEmail(email: string): boolean {
  return EMAIL_PATTERN.test(email.trim());
}

/** Synchronous submit lock: the second click of a double click is dropped before React re-renders. */
export function createSubmitLock(): { acquire: () => boolean; release: () => void; locked: () => boolean } {
  let busy = false;
  return {
    acquire() {
      if (busy) return false;
      busy = true;
      return true;
    },
    release() {
      busy = false;
    },
    locked() {
      return busy;
    },
  };
}
