export type EventType =
  | 'impression'
  | 'save'
  | 'unsave'
  | 'shop_click'
  | 'dwell'
  | 'hide'
  | 'carousel_swipe';

export interface UserEventPayload {
  event_type: EventType;
  product_id: string;
  session_id: string;
  user_id?: string | null;
  dwell_ms?: number;
  metadata?: Record<string, unknown>;
}

export interface RankedProductRef {
  product_id: string;
  score: number;
  /** The product row itself, when the feed RPC includes it (migration 004+). */
  product?: Record<string, unknown> | null;
}
