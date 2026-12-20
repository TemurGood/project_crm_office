import "server-only";

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 5;

type Attempt = { count: number; resetAt: number };

const attempts = new Map<string, Attempt>();

function prune(now: number) {
  for (const [key, attempt] of attempts) {
    if (attempt.resetAt <= now) attempts.delete(key);
  }
}

export function loginBlocked(key: string) {
  const now = Date.now();
  prune(now);
  const attempt = attempts.get(key);
  return Boolean(attempt && attempt.count >= MAX_FAILURES && attempt.resetAt > now);
}

export function noteLoginFailure(key: string) {
  const now = Date.now();
  prune(now);
  const current = attempts.get(key);
  if (!current || current.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return;
  }
  current.count += 1;
}

export function clearLoginFailures(key: string) {
  attempts.delete(key);
}
