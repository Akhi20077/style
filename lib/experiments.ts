import { trackEvent } from './events';
import { getFeedExperimentBucket } from './recommendations';
import { FeedExperimentBucket } from '../types/recommendations';

let cachedBucket: FeedExperimentBucket | null = null;
let cachedUserId: string | null = null;

export async function resolveFeedBucket(userId: string | null): Promise<FeedExperimentBucket> {
  if (!userId) return 'personalized';

  if (cachedBucket && cachedUserId === userId) {
    return cachedBucket;
  }

  const bucket = await getFeedExperimentBucket(userId);
  cachedBucket = bucket;
  cachedUserId = userId;
  return bucket;
}

export async function trackFeedExposure(
  userId: string | null,
  productIds: string[],
  bucket: FeedExperimentBucket,
): Promise<void> {
  if (!userId || !productIds.length) return;

  await trackEvent('impression', productIds[0], {
    metadata: {
      feed_bucket: bucket,
      board_product_ids: productIds,
      experiment: 'feed_personalization_v1',
    },
  });
}

export function compareExperimentMetrics(
  controlCtr: number,
  personalizedCtr: number,
): { lift: number; winner: FeedExperimentBucket | 'tie' } {
  if (controlCtr === personalizedCtr) {
    return { lift: 0, winner: 'tie' };
  }

  const lift = (personalizedCtr - controlCtr) / Math.max(controlCtr, 1e-6);
  return {
    lift,
    winner: personalizedCtr > controlCtr ? 'personalized' : 'control',
  };
}
