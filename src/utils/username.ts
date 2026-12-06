// Mirrors validateUsername in larder (server/username.go); keep the two in sync.

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 30;

// Letters, digits and underscores anywhere, with single '.' or '-' between them.
// JS \w is ASCII-only ([A-Za-z0-9_]), matching Go's RE2.
export const USERNAME_PATTERN = /^\w(?:\w|[.-]\w)*$/;

const RESERVED = new Set([
  'admin', 'administrator', 'root', 'system', 'support', 'moderator', 'public',
  'garnish', 'themealdb', 'me', 'you', 'null', 'undefined',
]);

/** Returns an error message for an invalid username, or null if it's allowed. */
export function usernameError(raw: string): string | null {
  const u = raw.trim();
  if (u.length < USERNAME_MIN || u.length > USERNAME_MAX) return `${USERNAME_MIN}–${USERNAME_MAX} characters`;
  if (!USERNAME_PATTERN.test(u)) return 'Letters, numbers and underscores, with single . or - between them';
  // Separators are ignored so variants like "the-mealdb" or "admin_" are reserved too.
  if (RESERVED.has(u.toLowerCase().replace(/[._-]/g, ''))) return 'That username is reserved';
  return null;
}
