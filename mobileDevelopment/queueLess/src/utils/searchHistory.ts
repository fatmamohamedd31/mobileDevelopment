/* Plain helper for the recent searches (Fatma's Search screen). No React Native code, so the tests can run it in Node. */

/** Cleans what the user typed. Returns null when it is too short or too long to be worth remembering. */
export function cleanSearch(raw: string): string | null {
  const q = raw.replace(/\s+/g, ' ').trim();
  return q.length >= 3 && q.length <= 60 ? q : null;
}

/** True when the new text is just the old one with more letters typed after it ("nas" -> "nasr"). Then we replace the old one. */
export function continuesSearch(previous: string, next: string): boolean {
  return next.toLowerCase().startsWith(previous.toLowerCase());
}
