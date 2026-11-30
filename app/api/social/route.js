import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function extractSlugFromText(text = '') {
  const match = text.match(/\/r\/([a-z0-9_-]+)/i);
  return match ? match[1].toLowerCase() : '';
}

async function fetchInstagramBrand(brand, userId, token) {
  if (!userId || !token) return [];
  try {
    const mediaRes = await fetch(
      `https://graph.instagram.com/v21.0/${userId}/media?fields=id,caption,media_type,permalink,timestamp,like_count,comments_count&limit=30&access_token=${token}`,
      { cache: 'no-store' }
    );
    const json = await mediaRes.json();
    if (!Array.isArray(json.data)) return [];

    const enriched = await Promise.all(
      json.data.map(async (m) => {
        let views = 0;
        let reach = 0;
        let saved = 0;
        let shares = 0;

        try {
          const insRes = await fetch(
            `https://graph.instagram.com/v21.0/${m.id}/insights?metric=views,reach,saved,shares&access_token=${token}`,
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
          // Ignore insight errors on older posts
        }

        const engagement = saved + shares + Number(m.like_count || 0) + Number(m.comments_count || 0);
        const caption = m.caption || 'Instagram Post';

        return {
          id: `ig-${brand}-${m.id}`,
          brand,
          platform: 'instagram',
          permalink: m.permalink || '',
          matchedSlug: extractSlugFromText(caption),
          postTitle: caption.split('\n')[0].slice(0, 75),
          timestamp: m.timestamp || '',
          views,
          reach: reach || views,
          savesShares: engagement,
          resonanceRate: views > 0 ? ((engagement / views) * 100).toFixed(2) : '0.00',
        };
      })
    );

    return enriched;
  } catch {
    return [];
  }
}

async function fetchThreadsBrand(brand, userId, token) {
  if (!userId || !token) return [];
  try {
    const res = await fetch(
      `https://graph.threads.net/v1.0/${userId}/threads?fields=id,text,permalink,timestamp&limit=25&access_token=${token}`,
      { cache: 'no-store' }
    );
    const json = await res.json();
    if (!Array.isArray(json.data)) return [];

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
          // Ignore insight errors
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
    return posts.filter(Boolean);
  } catch {
    return [];
  }
}

export async function GET() {
  const results = await Promise.all([
    fetchInstagramBrand('EZ Mobile', process.env.IG_MOBILE_USER_ID, process.env.IG_MOBILE_TOKEN),
    fetchInstagramBrand('EZ eSIM', process.env.IG_ESIM_USER_ID, process.env.IG_ESIM_TOKEN),
    fetchThreadsBrand('EZ eSIM', process.env.THREADS_ESIM_USER_ID, process.env.THREADS_ESIM_TOKEN),
  ]);

  const items = results.flat().sort((a, b) => new Date(b.timestamp || 0) - new Date(a.timestamp || 0));

  return NextResponse.json({
    items,
    connectedPlatforms: {
      igMobile: Boolean(process.env.IG_MOBILE_USER_ID && process.env.IG_MOBILE_TOKEN),
      igEsim: Boolean(process.env.IG_ESIM_USER_ID && process.env.IG_ESIM_TOKEN),
      threadsEsim: Boolean(process.env.THREADS_ESIM_USER_ID && process.env.THREADS_ESIM_TOKEN),
    },
  });
}
