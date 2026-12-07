/* Checks the name and email typed in the Edit profile form. Plain TypeScript, so it can be unit tested. */
export type ProfileCheck = { ok: true; name: string; email: string } | { ok: false; error: string };

const MAX_NAME = 40;
const MAX_EMAIL = 80;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/; // something@something.something, no spaces

export function validateProfile(rawName: string, rawEmail: string): ProfileCheck {
  const name = rawName.trim().replace(/\s+/g, ' ');
  const email = rawEmail.trim();
  if (name.length === 0 || name.length > MAX_NAME) return { ok: false, error: `Please enter your name (up to ${MAX_NAME} characters).` };
  if (email.length > MAX_EMAIL || !EMAIL.test(email)) return { ok: false, error: 'Please enter a valid email, for example name@example.com.' };
  return { ok: true, name, email };
}
