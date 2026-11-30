import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

function parseCsvLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export async function GET() {
  const csvUrl = process.env.GOOGLE_SHEET_PLANNER_CSV_URL;
  if (!csvUrl) {
    return NextResponse.json({ rows: [], connected: false });
  }

  try {
    const res = await fetch(csvUrl, { cache: 'no-store' });
    const text = await res.text();
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      return NextResponse.json({ rows: [], connected: true });
    }

    const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9_]/g, '_'));
    const idxOf = (keys) => headers.findIndex((h) => keys.some((k) => h.includes(k)));

    const slugIdx = idxOf(['slug']);
    const themeIdx = idxOf(['umbrella', 'theme', 'campaign_theme']);
    const fmeaIdx = idxOf(['fmea']);
    const uspIdx = idxOf(['usp', 'angle']);
    const formatIdx = idxOf(['format']);
    const trendIdx = idxOf(['trend']);
    const brandIdx = idxOf(['brand']);

    const rows = lines
      .slice(1)
      .map((line) => {
        const cols = parseCsvLine(line);
        const slug = slugIdx >= 0 ? cols[slugIdx]?.toLowerCase() : '';
        if (!slug) return null;
        return {
          slug,
          brand: brandIdx >= 0 ? cols[brandIdx] : '',
          umbrella_theme: themeIdx >= 0 ? cols[themeIdx] || 'Unassigned Theme' : 'Unassigned Theme',
          fmea_id: fmeaIdx >= 0 ? cols[fmeaIdx] || '-' : '-',
          usp_angle: uspIdx >= 0 ? cols[uspIdx] || 'General' : 'General',
          format: formatIdx >= 0 ? cols[formatIdx] || 'Post' : 'Post',
          trend_status: trendIdx >= 0 ? cols[trendIdx] || 'Evergreen' : 'Evergreen',
        };
      })
      .filter(Boolean);

    return NextResponse.json({ rows, connected: true });
  } catch (err) {
    return NextResponse.json({ rows: [], connected: false, error: err.message });
  }
}
