import { supabase } from './supabase';
import { isSupabaseConfigured } from './supabase';
import { getOrCreateSessionId, touchSession } from './session';
import { EventType, UserEventPayload } from '../types/recommendations';

const FLUSH_INTERVAL_MS = 5000;
const MAX_BATCH_SIZE = 15;

let queue: UserEventPayload[] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let currentUserId: string | null = null;
let sessionIdPromise: Promise<string> | null = null;

export function setEventsUserId(userId: string | null): void {
  currentUserId = userId;
}

async function resolveSessionId(): Promise<string> {
  if (!sessionIdPromise) {
    sessionIdPromise = getOrCreateSessionId();
  }
  return sessionIdPromise;
}

export function resetEventsSession(): void {
  sessionIdPromise = null;
}

async function flushEvents(): Promise<void> {
  if (!queue.length || !isSupabaseConfigured) return;

  const batch = queue.splice(0, MAX_BATCH_SIZE);
  const payload = batch.map((event) => ({
    user_id: event.user_id ?? currentUserId,
    product_id: event.product_id,
    session_id: event.session_id,
    event_type: event.event_type,
    dwell_ms: event.dwell_ms ?? null,
    metadata: event.metadata ?? {},
  }));

  try {
    await supabase.rpc('record_user_events', { p_events: payload });
  } catch {
    queue.unshift(...batch);
  }
}

function scheduleFlush(): void {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flushEvents();
  }, FLUSH_INTERVAL_MS);
}

export async function trackEvent(
  eventType: EventType,
  productId: string,
  options?: {
    dwellMs?: number;
    metadata?: Record<string, unknown>;
  },
): Promise<void> {
  if (!isSupabaseConfigured || !productId) return;

  const sessionId = await resolveSessionId();
  await touchSession();

  queue.push({
    event_type: eventType,
    product_id: productId,
    session_id: sessionId,
    user_id: currentUserId,
    dwell_ms: options?.dwellMs,
    metadata: options?.metadata,
  });

  if (queue.length >= MAX_BATCH_SIZE) {
    await flushEvents();
    return;
  }

  scheduleFlush();
}

export async function flushPendingEvents(): Promise<void> {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  await flushEvents();
}
