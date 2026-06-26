import { storage } from './storage';

const SESSION_KEY = 'style_feed_session_id';
const SESSION_STARTED_KEY = 'style_feed_session_started';

function createSessionId(): string {
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}

export async function getOrCreateSessionId(): Promise<string> {
  const existing = await storage.getItem(SESSION_KEY);
  const startedAt = await storage.getItem(SESSION_STARTED_KEY);
  const now = Date.now();

  if (existing && startedAt) {
    const ageMs = now - Number(startedAt);
    // Rotate session after 30 minutes of inactivity
    if (ageMs < 30 * 60 * 1000) {
      await storage.setItem(SESSION_STARTED_KEY, String(now));
      return existing;
    }
  }

  const sessionId = createSessionId();
  await storage.setItem(SESSION_KEY, sessionId);
  await storage.setItem(SESSION_STARTED_KEY, String(now));
  return sessionId;
}

export async function touchSession(): Promise<void> {
  await storage.setItem(SESSION_STARTED_KEY, String(Date.now()));
}

export async function rotateSessionId(): Promise<string> {
  const sessionId = createSessionId();
  await storage.setItem(SESSION_KEY, sessionId);
  await storage.setItem(SESSION_STARTED_KEY, String(Date.now()));
  return sessionId;
}
