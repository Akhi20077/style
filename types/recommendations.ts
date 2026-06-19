export type EventType =
  | 'impression'
  | 'save'
  | 'unsave'
  | 'shop_click'
  | 'dwell'
  | 'hide'
  | 'carousel_swipe';

export type FeedExperimentBucket = 'control' | 'personalized';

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
  feed_bucket: FeedExperimentBucket;
}
