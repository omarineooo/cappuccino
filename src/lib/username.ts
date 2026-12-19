/** 3–20 characters, starts with a letter: lowercase letters, digits and underscore. */
export const USERNAME_RE = /^[a-z][a-z0-9_]{2,19}$/;

export function normalizeUsername(value: string) {
  return value.trim().toLowerCase();
}

export function isValidUsername(value: string) {
  return USERNAME_RE.test(normalizeUsername(value));
}
