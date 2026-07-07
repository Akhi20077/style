import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const HF_ENDPOINT = Deno.env.get('HF_INFERENCE_ENDPOINT') ?? '';
const HF_TOKEN = Deno.env.get('HF_TOKEN') ?? '';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function flattenEmbedding(payload: unknown): number[] | null {
  if (!Array.isArray(payload)) return null;

  if (payload.length === 512 && typeof payload[0] === 'number') {
    return payload as number[];
  }

  if (Array.isArray(payload[0])) {
    const nested = payload[0];
    if (Array.isArray(nested[0])) {
      return (nested[0] as number[]).slice(0, 512);
    }
    return (nested as number[]).slice(0, 512);
  }

  return null;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (!HF_ENDPOINT || !HF_TOKEN) {
    return json(
      {
        error:
          'Set HF_INFERENCE_ENDPOINT and HF_TOKEN secrets in Supabase (Edge Functions → embed-search → Secrets).',
      },
      500,
    );
  }

  try {
    const { query } = await req.json();
    const text = typeof query === 'string' ? query.trim() : '';
    if (!text) return json({ error: 'Missing query' }, 400);

    const response = await fetch(HF_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${HF_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ inputs: text }),
    });

    if (response.status === 503) {
      return json({ error: 'AI model is warming up. Try again in a few seconds.' }, 503);
    }

    if (!response.ok) {
      const detail = await response.text();
      console.error('HF inference error:', response.status, detail);
      return json({ error: 'AI search is temporarily unavailable.' }, 502);
    }

    const payload = await response.json();
    const embedding = flattenEmbedding(payload);

    if (!embedding || embedding.length !== 512) {
      return json({ error: 'AI search returned an unexpected result.' }, 500);
    }

    return json({ embedding });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Embedding failed';
    console.error('embed-search error:', message);
    return json({ error: message }, 500);
  }
});
