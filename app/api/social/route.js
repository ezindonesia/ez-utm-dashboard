import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function extractSlugFromText(text = '') {
  const match = text.match(/\/r\/([a-z0-9_-]+)/i);
  return match ? match[1].toLowerCase() : '';
}

async function fetchInstagramBrand(brand, token) {
  if (!token) return { posts: [], error: 'Missing token' };

  try {
    // 1. Resolve Instagram Business Account linked to the Facebook Page token
    const fbRes = await fetch(
      `https://graph.facebook.com/v21.0/me/accounts?fields=name,instagram_business_account{id,username}&access_token=${token}`,
      { cache: 'no-store' }
    );
    const fbJson = await fbRes.json();

    if (fbJson.error) {
      return { posts: [], error: fbJson.error.message };
    }

    const igAccount = (fbJson.data || []).find((p) => p.instagram_business_account)
      ?.instagram_business_account;

    if (!igAccount?.id) {
      return {
        posts: [],
        error: 'No instagram_business_account linked to this Facebook Page token',
      };
    }

    // 2. Fetch Instagram media list
    const mediaRes = await fetch(
      `https://graph.facebook.com/v21.0/${igAccount.id}/media?fields=id,caption,media_type,permalink,timestamp,like_count,comments_count&limit=30&access_token=${token}`,
      { cache: 'no-store' }
    );
    const mediaJson = await mediaRes.json();

    if (!Array.isArray(mediaJson.data)) {
      return { posts: [], error: mediaJson.error?.message || 'No media returned' };
    }

    // 3. Fetch insights per post safely
    const posts = await Promise.all(
      mediaJson.data.map(async (m) => {
        let views = 0;
        let reach = 0;
        let saved = 0;
        let shares = 0;

        try {
          const insRes = await fetch(
            `https://graph.facebook.com/v21.0/${m.id}/insights?metric=reach,saved,shares,views&access_token=${token}`,
            { cache: 'no-store' }
          );
          const insJson = await insRes.json();
          (insJson.data || []).forEach((i) => {
            const val = Number(i.values?.[0]?.value || 0);
            if (i.name === 'views') views = val;
            if (i.name === 'reach') reach = val;
            if (i.name === 'saved') saved = val;
            if (i.name === 'shares') shares = val;
          });
        } catch {
          // Safe fallback if insight metrics are unavailable for a specific media type
        }

        const engagement =
          saved + shares + Number(m.like_count || 0) + Number(m.comments_count || 0);
        const caption = m.caption || 'Instagram Post';
        const effectiveViews = views || reach;

        return {
          id: `ig-${brand}-${m.id}`,
          brand,
          platform: 'instagram',
          permalink: m.permalink || '',
          matchedSlug: extractSlugFromText(caption),
          postTitle: caption.split('\n')[0].slice(0, 75),
          timestamp: m.timestamp || '',
          views: effectiveViews,
          reach: reach || effectiveViews,
          savesShares: engagement,
          resonanceRate:
            effectiveViews > 0 ? ((engagement / effectiveViews) * 100).toFixed(2) : '0.00',
        };
      })
    );

    return { posts, error: null };
  } catch (err) {
    return { posts: [], error: err.message };
  }
}

async function fetchThreadsBrand(brand, token) {
  if (!token) return { posts: [], error: 'Missing token' };
  try {
    const res = await fetch(
      `https://graph.threads.net/v1.0/me/threads?fields=id,text,permalink,timestamp&limit=25&access_token=${token}`,
      { cache: 'no-store' }
    );
    const json = await res.json();
    if (!Array.isArray(json.data)) {
      return { posts: [], error: json.error?.message || 'No threads returned' };
    }

    const posts = await Promise.all(
      json.data.slice(0, 15).map(async (t) => {
        let views = 0;
        let engagement = 0;
        try {
          const insRes = await fetch(
            `https://graph.threads.net/v1.0/${t.id}/insights?metric=views,likes,replies,reposts,quotes&access_token=${token}`,
            { cache: 'no-store' }
          );
          const insJson = await insRes.json();
          (insJson.data || []).forEach((d) => {
            const val = Number(d.values?.[0]?.value || 0);
            if (d.name === 'views') views = val;
            else engagement += val;
          });
        } catch {
          // Safe fallback
        }

        const text = t.text || 'Threads Post';
        return {
          id: `th-${brand}-${t.id}`,
          brand,
          platform: 'threads',
          permalink: t.permalink || '',
          matchedSlug: extractSlugFromText(text),
          postTitle: text.slice(0, 75),
          timestamp: t.timestamp || '',
          views,
          reach: views,
          savesShares: engagement,
          resonanceRate: views > 0 ? ((engagement / views) * 100).toFixed(2) : '0.00',
        };
      })
    );
    return { posts: posts.filter(Boolean), error: null };
  } catch (err) {
    return { posts: [], error: err.message };
  }
}

export async function GET() {
  const [igMobileRes, igEsimRes, threadsEsimRes] = await Promise.all([
    fetchInstagramBrand('EZ Mobile', process.env.IG_MOBILE_TOKEN),
    fetchInstagramBrand('EZ eSIM', process.env.IG_ESIM_TOKEN),
    fetchThreadsBrand('EZ eSIM', process.env.THREADS_ESIM_TOKEN),
  ]);

  const items = [
    ...igMobileRes.posts,
    ...igEsimRes.posts,
    ...threadsEsimRes.posts,
  ].sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));

  return NextResponse.json({
    items,
    errors: {
      igMobile: igMobileRes.error,
      igEsim: igEsimRes.error,
      threadsEsim: threadsEsimRes.error,
    },
    connectedPlatforms: {
      igMobile: Boolean(process.env.IG_MOBILE_TOKEN) && !igMobileRes.error,
      igEsim: Boolean(process.env.IG_ESIM_TOKEN) && !igEsimRes.error,
      threadsEsim: Boolean(process.env.THREADS_ESIM_TOKEN) && !threadsEsimRes.error,
    },
  });
}
