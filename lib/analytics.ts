import { supabase } from './supabase';
import { isSupabaseConfigured } from './supabase';
import { compareExperimentMetrics } from './experiments';
import { FeedExperimentBucket } from '../types/recommendations';

interface BucketMetrics {
  impressions: number;
  shopClicks: number;
  ctr: number;
}

export async function fetchExperimentMetrics(): Promise<
  Record<FeedExperimentBucket, BucketMetrics> & { recommendation: string }
> {
  const empty: BucketMetrics = { impressions: 0, shopClicks: 0, ctr: 0 };
  const result: Record<FeedExperimentBucket, BucketMetrics> = {
    control: { ...empty },
    personalized: { ...empty },
  };

  if (!isSupabaseConfigured) {
    return {
      ...result,
      recommendation: 'Supabase not configured.',
    };
  }

  const { data, error } = await supabase
    .from('user_events')
    .select('event_type, metadata')
    .in('event_type', ['impression', 'shop_click'])
    .contains('metadata', { experiment: 'feed_personalization_v1' });

  if (error || !data) {
    return {
      ...result,
      recommendation: error?.message ?? 'No experiment data yet.',
    };
  }

  for (const row of data) {
    const bucket = (row.metadata as { feed_bucket?: FeedExperimentBucket })?.feed_bucket;
    if (bucket !== 'control' && bucket !== 'personalized') continue;

    if (row.event_type === 'impression') {
      result[bucket].impressions += 1;
    }
    if (row.event_type === 'shop_click') {
      result[bucket].shopClicks += 1;
    }
  }

  for (const bucket of ['control', 'personalized'] as FeedExperimentBucket[]) {
    const metrics = result[bucket];
    metrics.ctr = metrics.shopClicks / Math.max(metrics.impressions, 1);
  }

  const { lift, winner } = compareExperimentMetrics(
    result.control.ctr,
    result.personalized.ctr,
  );

  const recommendation =
    result.control.impressions < 100 || result.personalized.impressions < 100
      ? 'Collect at least 100 impressions per bucket before deciding a winner.'
      : winner === 'tie'
        ? 'Buckets are tied so far. Continue the experiment.'
        : `${winner} is ahead with ${(lift * 100).toFixed(1)}% CTR lift.`;

  return { ...result, recommendation };
}
