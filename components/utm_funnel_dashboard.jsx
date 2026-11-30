'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Link2,
  Copy,
  Check,
  BarChart3,
  Ticket,
  Upload,
  Globe,
  Sparkles,
  RefreshCw,
  Calendar,
  Layers,
  Repeat,
  Users,
} from 'lucide-react';

function formatDateISO(date) {
  return date.toISOString().split('T')[0];
}

function getPresetDates(preset) {
  const end = new Date();
  const start = new Date();
  if (preset === '7d') start.setDate(end.getDate() - 7);
  else if (preset === '90d') start.setDate(end.getDate() - 90);
  else start.setDate(end.getDate() - 30);
  return { startDate: formatDateISO(start), endDate: formatDateISO(end) };
}

export default function UTMFunnelDashboard() {
  const [activeTab, setActiveTab] = useState('pulse');
  const [brandFilter, setBrandFilter] = useState('All');
  const [pillarFilter, setPillarFilter] = useState('all');

  const [datePreset, setDatePreset] = useState('30d');
  const [startDate, setStartDate] = useState(() => getPresetDates('30d').startDate);
  const [endDate, setEndDate] = useState(() => getPresetDates('30d').endDate);

  const [links, setLinks] = useState([]);
  const [plannerRows, setPlannerRows] = useState([]);
  const [journeyPaths, setJourneyPaths] = useState([]);
  const [audienceSegments, setAudienceSegments] = useState([]);
  const [vouchers, setVouchers] = useState([]);
  const [retentionRows, setRetentionRows] = useState([]);
  const [liveSocialPosts, setLiveSocialPosts] = useState([]);
  const [csvSocialPosts, setCsvSocialPosts] = useState([]);
  const [connectedSocial, setConnectedSocial] = useState({});

  const [loadingLive, setLoadingLive] = useState(true);
  const [copiedId, setCopiedId] = useState(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const [saving, setSaving] = useState(false);

  const [formBrand, setFormBrand] = useState('EZ eSIM');
  const [formPlacement, setFormPlacement] = useState('caption');
  const [formSource, setFormSource] = useState('instagram');
  const [formMedium, setFormMedium] = useState('organic_social');
  const [formCampaign, setFormCampaign] = useState('esim_jp_b01');
  const [formSlug, setFormSlug] = useState('esim-jp-b01-01');
  const [formDestination, setFormDestination] = useState('https://global-ez.com');

  const originHost =
    typeof window !== 'undefined' ? window.location.origin : 'https://ez-dash.netlify.app';

  const detectBrand = (text = '') => {
    const t = text.toLowerCase();
    if (t.includes('esim')) return 'EZ eSIM';
    if (t.includes('mobile')) return 'EZ Mobile';
    return 'All / General';
  };

  const classifyPillar = (channelGroup = '', medium = '', source = '', content = '') => {
    const ch = channelGroup.toLowerCase();
    const med = medium.toLowerCase();
    const src = source.toLowerCase();
    const cnt = content.toLowerCase();

    if (med === 'qr' || med === 'offline' || cnt.includes('qr') || src.includes('booth')) {
      return 'offline';
    }
    if (ch.includes('paid') || med === 'cpc' || med === 'paid_social' || cnt.startsWith('ad_')) {
      return 'paid';
    }
    if (
      ch.includes('organic social') ||
      ch.includes('email') ||
      med === 'organic_social' ||
      med === 'email' ||
      cnt.includes('bio') ||
      cnt.includes('caption') ||
      src.includes('instagram') ||
      src.includes('tiktok') ||
      src.includes('threads')
    ) {
      return 'organic_social';
    }
    return 'baseline';
  };

  const handlePresetChange = (preset) => {
    setDatePreset(preset);
    if (preset !== 'custom') {
      const range = getPresetDates(preset);
      setStartDate(range.startDate);
      setEndDate(range.endDate);
    }
  };

  const loadLiveData = useCallback(async () => {
    setLoadingLive(true);
    try {
      const [linksRes, ga4Res, socialRes, plannerRes] = await Promise.all([
        fetch('/api/links', { cache: 'no-store' }),
        fetch(`/api/ga4?startDate=${startDate}&endDate=${endDate}`, { cache: 'no-store' }),
        fetch('/api/social', { cache: 'no-store' }),
        fetch('/api/planner', { cache: 'no-store' }),
      ]);

      const [linksData, ga4Data, socialData, plannerData] = await Promise.all([
        linksRes.json(),
        ga4Res.json(),
        socialRes.json(),
        plannerRes.json(),
      ]);

      setLinks(Array.isArray(linksData.links) ? linksData.links : []);
      setPlannerRows(Array.isArray(plannerData.rows) ? plannerData.rows : []);
      setLiveSocialPosts(Array.isArray(socialData.items) ? socialData.items : []);
      setConnectedSocial(socialData.connectedPlatforms || {});

      const parsedJourneys = (ga4Data.trafficRows || []).map((r, idx) => {
        const channelGroup = r.dimensionValues?.[0]?.value || 'Direct';
        const source = r.dimensionValues?.[1]?.value || '(direct)';
        const medium = r.dimensionValues?.[2]?.value || '(none)';
        const campaign = r.dimensionValues?.[3]?.value || '(not set)';
        const content = r.dimensionValues?.[4]?.value || '(not set)';
        const landingPage = r.dimensionValues?.[5]?.value || '/';

        return {
          id: `ga4-${idx}`,
          pillar: classifyPillar(channelGroup, medium, source, content),
          channelGroup,
          brand: detectBrand(`${campaign} ${content} ${landingPage}`),
          utm_source: source,
          utm_medium: medium,
          utm_campaign: campaign,
          utm_content: content,
          landing_page: landingPage,
          sessions: Number(r.metricValues?.[0]?.value || 0),
          engaged: Number(r.metricValues?.[1]?.value || 0),
          checkouts: Number(r.metricValues?.[2]?.value || 0),
          purchases: Number(r.metricValues?.[3]?.value || 0),
          revenue: Number(r.metricValues?.[4]?.value || 0),
        };
      });
      setJourneyPaths(parsedJourneys);

      const parsedAudience = (ga4Data.audienceRows || []).map((r, idx) => ({
        id: `aud-${idx}`,
        pillar: classifyPillar(r.dimensionValues?.[0]?.value || '', '', '', ''),
        country: r.dimensionValues?.[1]?.value || '(not set)',
        device: r.dimensionValues?.[2]?.value || 'mobile',
        userType: r.dimensionValues?.[3]?.value || 'new',
        sessions: Number(r.metricValues?.[0]?.value || 0),
        engaged: Number(r.metricValues?.[1]?.value || 0),
        checkouts: Number(r.metricValues?.[2]?.value || 0),
        purchases: Number(r.metricValues?.[3]?.value || 0),
        revenue: Number(r.metricValues?.[4]?.value || 0),
      }));
      setAudienceSegments(parsedAudience);

      const parsedVouchers = (ga4Data.voucherRows || [])
        .filter((r) => r.dimensionValues?.[3]?.value && r.dimensionValues?.[3].value !== '(not set)')
        .map((r) => ({
          source: r.dimensionValues[0].value,
          campaign: r.dimensionValues[1].value,
          content: r.dimensionValues[2].value,
          code: r.dimensionValues[3].value,
          brand: detectBrand(`${r.dimensionValues[1].value} ${r.dimensionValues[3].value}`),
          uses: Number(r.metricValues?.[0]?.value || 0),
          revenue: Number(r.metricValues?.[1]?.value || 0),
        }));
      setVouchers(parsedVouchers);

      const parsedRetention = (ga4Data.retentionRows || []).map((r, idx) => ({
        id: `ret-${idx}`,
        userType: r.dimensionValues?.[0]?.value || 'new',
        medium: r.dimensionValues?.[1]?.value || '(none)',
        campaign: r.dimensionValues?.[2]?.value || '(not set)',
        landingPage: r.dimensionValues?.[3]?.value || '/',
        sessions: Number(r.metricValues?.[0]?.value || 0),
        purchases: Number(r.metricValues?.[1]?.value || 0),
        revenue: Number(r.metricValues?.[2]?.value || 0),
      }));
      setRetentionRows(parsedRetention);
    } finally {
      setLoadingLive(false);
    }
  }, [startDate, endDate]);

  useEffect(() => {
    loadLiveData();
  }, [loadLiveData]);

  const allSocialPosts = useMemo(() => {
    return [...liveSocialPosts, ...csvSocialPosts].filter(
      (p) => brandFilter === 'All' || p.brand === brandFilter
    );
  }, [liveSocialPosts, csvSocialPosts, brandFilter]);

  const socialTotals = useMemo(() => {
    return allSocialPosts.reduce(
      (acc, p) => ({
        views: acc.views + (p.views || 0),
        reach: acc.reach + (p.reach || 0),
        engagement: acc.engagement + (p.savesShares || 0),
      }),
      { views: 0, reach: 0, engagement: 0 }
    );
  }, [allSocialPosts]);

  const joinedCampaignItems = useMemo(() => {
    const plannerMap = new Map(plannerRows.map((p) => [p.slug.toLowerCase(), p]));
    const socialBySlug = new Map();
    allSocialPosts.forEach((post) => {
      if (post.matchedSlug) {
        socialBySlug.set(post.matchedSlug.toLowerCase(), post);
      }
    });

    const allSlugs = new Set([
      ...links.map((l) => l.slug?.toLowerCase()),
      ...plannerRows.map((p) => p.slug?.toLowerCase()),
    ]);

    return Array.from(allSlugs)
      .filter(Boolean)
      .map((slug) => {
        const link = links.find((l) => l.slug?.toLowerCase() === slug);
        const sheet = plannerMap.get(slug) || {
          umbrella_theme: 'Unmapped in Sheet',
          fmea_id: '-',
          usp_angle: 'General',
          format: link?.placement || 'Link',
          trend_status: '-',
        };
        const social = socialBySlug.get(slug);

        const matchingGa4 = journeyPaths.filter(
          (j) =>
            j.utm_content.toLowerCase() === slug ||
            (link &&
              j.utm_source.toLowerCase() === (link.utm_source || '').toLowerCase() &&
              j.utm_campaign.toLowerCase() === (link.utm_campaign || '').toLowerCase())
        );

        const ga4Agg = matchingGa4.reduce(
          (acc, m) => ({
            sessions: acc.sessions + m.sessions,
            checkouts: acc.checkouts + m.checkouts,
            purchases: acc.purchases + m.purchases,
            revenue: acc.revenue + m.revenue,
          }),
          { sessions: 0, checkouts: 0, purchases: 0, revenue: 0 }
        );

        return {
          slug,
          brand: link?.brand || detectBrand(sheet.brand || slug),
          surface: link?.placement || 'caption',
          umbrella_theme: sheet.umbrella_theme,
          fmea_id: sheet.fmea_id,
          usp_angle: sheet.usp_angle,
          format: sheet.format,
          views: social?.views || 0,
          engagement: social?.savesShares || 0,
          clicks: link?.clicks || 0,
          sessions: ga4Agg.sessions,
          checkouts: ga4Agg.checkouts,
          purchases: ga4Agg.purchases,
          revenue: ga4Agg.revenue,
        };
      })
      .filter((item) => brandFilter === 'All' || item.brand === brandFilter);
  }, [links, plannerRows, journeyPaths, allSocialPosts, brandFilter]);

  const filteredJourneys = useMemo(() => {
    return journeyPaths.filter((j) => {
      const brandOk = brandFilter === 'All' || j.brand === brandFilter;
      const pillarOk = pillarFilter === 'all' || j.pillar === pillarFilter;
      return brandOk && pillarOk;
    });
  }, [journeyPaths, brandFilter, pillarFilter]);

  const pulseMetrics = useMemo(() => {
    const totals = filteredJourneys.reduce(
      (acc, j) => ({
        sessions: acc.sessions + j.sessions,
        engaged: acc.engaged + j.engaged,
        checkouts: acc.checkouts + j.checkouts,
        purchases: acc.purchases + j.purchases,
        revenue: acc.revenue + j.revenue,
      }),
      { sessions: 0, engaged: 0, checkouts: 0, purchases: 0, revenue: 0 }
    );

    const voucherOrders = vouchers
      .filter((v) => brandFilter === 'All' || v.brand === brandFilter)
      .reduce((sum, v) => sum + v.uses, 0);
    const fullPriceOrders = Math.max(0, totals.purchases - voucherOrders);
    const fullPriceRatio =
      totals.purchases > 0 ? Math.round((fullPriceOrders / totals.purchases) * 100) : 100;

    const pillars = {
      paid: { label: '1. Paid Ads', sessions: 0, orders: 0, revenue: 0 },
      organic_social: { label: '2. Organic Social & Email', sessions: 0, orders: 0, revenue: 0 },
      offline: { label: '3. Offline & QR', sessions: 0, orders: 0, revenue: 0 },
      baseline: { label: '4. "Outside" Baseline', sessions: 0, orders: 0, revenue: 0 },
    };

    journeyPaths
      .filter((j) => brandFilter === 'All' || j.brand === brandFilter)
      .forEach((j) => {
        const b = pillars[j.pillar] || pillars.baseline;
        b.sessions += j.sessions;
        b.orders += j.purchases;
        b.revenue += j.revenue;
      });

    return { ...totals, voucherOrders, fullPriceOrders, fullPriceRatio, pillars };
  }, [filteredJourneys, journeyPaths, vouchers, brandFilter]);

  const themeLeaderboard = useMemo(() => {
    const groups = {};
    joinedCampaignItems.forEach((item) => {
      const key = `${item.umbrella_theme}|||${item.usp_angle}`;
      if (!groups[key]) {
        groups[key] = {
          theme: item.umbrella_theme,
          usp: item.usp_angle,
          views: 0,
          clicks: 0,
          checkouts: 0,
          orders: 0,
          revenue: 0,
        };
      }
      groups[key].views += item.views;
      groups[key].clicks += item.clicks;
      groups[key].checkouts += item.checkouts;
      groups[key].orders += item.purchases;
      groups[key].revenue += item.revenue;
    });
    return Object.values(groups).sort((a, b) => b.revenue - a.revenue || b.clicks - a.clicks);
  }, [joinedCampaignItems]);

  const surfaceBreakdown = useMemo(() => {
    const surfaces = {
      bio: { label: 'Profile Bio / Linktree', clicks: 0, sessions: 0, orders: 0, revenue: 0 },
      caption: { label: 'Post Caption / Reel CTA', clicks: 0, sessions: 0, orders: 0, revenue: 0 },
      qr: { label: 'Offline QR / Booth / Insert', clicks: 0, sessions: 0, orders: 0, revenue: 0 },
      email: { label: 'Lifecycle Email CTA', clicks: 0, sessions: 0, orders: 0, revenue: 0 },
    };

    joinedCampaignItems.forEach((item) => {
      const s = item.surface.toLowerCase();
      const key = s.includes('bio')
        ? 'bio'
        : s.includes('qr') || s.includes('offline')
        ? 'qr'
        : s.includes('email')
        ? 'email'
        : 'caption';
      surfaces[key].clicks += item.clicks;
      surfaces[key].sessions += item.sessions;
      surfaces[key].orders += item.purchases;
      surfaces[key].revenue += item.revenue;
    });

    return Object.values(surfaces);
  }, [joinedCampaignItems]);

  const retentionStats = useMemo(() => {
    const returning = retentionRows.filter((r) => r.userType.toLowerCase() === 'returning');
    const returningTotals = returning.reduce(
      (acc, r) => ({
        sessions: acc.sessions + r.sessions,
        orders: acc.orders + r.purchases,
        revenue: acc.revenue + r.revenue,
      }),
      { sessions: 0, orders: 0, revenue: 0 }
    );

    const cohorts = {
      winback_30d: { label: '30-Day Win-Back', sessions: 0, orders: 0, revenue: 0 },
      winback_60d: { label: '60-Day Win-Back', sessions: 0, orders: 0, revenue: 0 },
      winback_90d: { label: '90-Day Win-Back', sessions: 0, orders: 0, revenue: 0 },
    };

    retentionRows.forEach((r) => {
      const c = r.campaign.toLowerCase();
      if (c.includes('30d')) {
        cohorts.winback_30d.sessions += r.sessions;
        cohorts.winback_30d.orders += r.purchases;
        cohorts.winback_30d.revenue += r.revenue;
      } else if (c.includes('60d')) {
        cohorts.winback_60d.sessions += r.sessions;
        cohorts.winback_60d.orders += r.purchases;
        cohorts.winback_60d.revenue += r.revenue;
      } else if (c.includes('90d')) {
        cohorts.winback_90d.sessions += r.sessions;
        cohorts.winback_90d.orders += r.purchases;
        cohorts.winback_90d.revenue += r.revenue;
      }
    });

    const topUps = retentionRows
      .filter((r) => r.landingPage.toLowerCase().includes('topup') || r.campaign.toLowerCase().includes('topup'))
      .reduce(
        (acc, r) => ({
          sessions: acc.sessions + r.sessions,
          orders: acc.orders + r.purchases,
          revenue: acc.revenue + r.revenue,
        }),
        { sessions: 0, orders: 0, revenue: 0 }
      );

    return { returningTotals, cohorts: Object.values(cohorts), topUps };
  }, [retentionRows]);

  const matrixData = useMemo(() => {
    const byCountry = {};
    const byDevice = {};

    audienceSegments.forEach((a) => {
      if (!byCountry[a.country]) byCountry[a.country] = { sessions: 0, orders: 0, revenue: 0 };
      byCountry[a.country].sessions += a.sessions;
      byCountry[a.country].orders += a.purchases;
      byCountry[a.country].revenue += a.revenue;

      if (!byDevice[a.device]) byDevice[a.device] = { sessions: 0, checkouts: 0, orders: 0 };
      byDevice[a.device].sessions += a.sessions;
      byDevice[a.device].checkouts += a.checkouts;
      byDevice[a.device].orders += a.purchases;
    });

    return {
      countries: Object.entries(byCountry).sort((a, b) => b[1].sessions - a[1].sessions).slice(0, 8),
      devices: Object.entries(byDevice).sort((a, b) => b[1].sessions - a[1].sessions),
    };
  }, [audienceSegments]);

  const sanitize = (str) =>
    str.trim().toLowerCase().replace(/[^a-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');

  const handleCreateLink = async (e) => {
    e.preventDefault();
    setSaving(true);
    const cleanSlug = sanitize(formSlug) || `link-${Date.now()}`;
    try {
      await fetch('/api/links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: cleanSlug,
          brand: formBrand,
          placement: formPlacement,
          destination_url: formDestination,
          utm_source: sanitize(formSource),
          utm_medium: sanitize(formMedium),
          utm_campaign: sanitize(formCampaign),
          utm_content: cleanSlug,
        }),
      });
      await loadLiveData();
    } finally {
      setSaving(false);
    }
  };

  const copyText = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  const handleImportCsv = () => {
    if (!importText.trim()) return;
    const rows = importText.trim().split('\n').slice(1);
    const imported = rows
      .map((row, idx) => {
        const [brand, platform, slug, postTitle, views, reach, savesShares] = row
          .split(',')
          .map((c) => c.trim());
        if (!platform) return null;
        const vNum = Number(views) || 0;
        const eNum = Number(savesShares) || 0;
        return {
          id: `csv-${Date.now()}-${idx}`,
          brand: brand || 'EZ eSIM',
          platform,
          matchedSlug: (slug || '').toLowerCase(),
          postTitle: postTitle || `Post #${idx + 1}`,
          views: vNum,
          reach: Number(reach) || vNum,
          savesShares: eNum,
          resonanceRate: vNum > 0 ? ((eNum / vNum) * 100).toFixed(2) : '0.00',
        };
      })
      .filter(Boolean);

    setCsvSocialPosts((prev) => [...imported, ...prev]);
    setImportText('');
    setShowImportModal(false);
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 font-sans">
      <header className="bg-slate-950 text-white border-b border-slate-800 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center font-bold text-base">
              EZ
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-bold text-base tracking-tight">Global-EZ Command Center</h1>
                <span className="text-[11px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  GA4 + Supabase Live
                </span>
                {connectedSocial.igEsim && (
                  <span className="text-[11px] px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    IG eSIM Connected
                  </span>
                )}
                {connectedSocial.igMobile && (
                  <span className="text-[11px] px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    IG Mobile Connected
                  </span>
                )}
                {connectedSocial.threadsEsim && (
                  <span className="text-[11px] px-2 py-0.5 rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    Threads Connected
                  </span>
                )}
              </div>
              <p className="text-[11px] text-slate-400">
                Unified Acquisition, Social Reach, Sheet Planner &amp; Retention &rarr; global-ez.com
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-1 text-xs">
              {['All', 'EZ eSIM', 'EZ Mobile'].map((b) => (
                <button
                  key={b}
                  onClick={() => setBrandFilter(b)}
                  className={`px-2.5 py-1 rounded-md font-medium transition ${
                    brandFilter === b ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-800 rounded-lg px-2 py-1 text-xs">
              <Calendar className="w-3.5 h-3.5 text-indigo-400" />
              {['7d', '30d', '90d'].map((p) => (
                <button
                  key={p}
                  onClick={() => handlePresetChange(p)}
                  className={`px-2 py-0.5 rounded uppercase font-medium ${
                    datePreset === p ? 'bg-slate-700 text-white' : 'text-slate-400'
                  }`}
                >
                  {p}
                </button>
              ))}
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setDatePreset('custom');
                  setStartDate(e.target.value);
                }}
                className="bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-[11px]"
              />
              <span className="text-slate-500">&rarr;</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setDatePreset('custom');
                  setEndDate(e.target.value);
                }}
                className="bg-slate-950 border border-slate-700 rounded px-1.5 py-0.5 text-[11px]"
              />
              <button
                onClick={loadLiveData}
                className="ml-1 px-2 py-1 bg-indigo-600 hover:bg-indigo-500 rounded text-white font-medium flex items-center gap-1"
              >
                <RefreshCw className={`w-3 h-3 ${loadingLive ? 'animate-spin' : ''}`} />
                Sync
              </button>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-5 text-xs font-semibold border-t border-slate-800 overflow-x-auto">
          {[
            { id: 'pulse', label: 'A. Executive Pulse', icon: BarChart3 },
            { id: 'social', label: 'B. Social Content & Reach', icon: Users },
            { id: 'campaigns', label: 'C. Sheet Themes & USPs', icon: Layers },
            { id: 'surfaces', label: 'D. Surfaces & Vouchers', icon: Ticket },
            { id: 'retention', label: 'E. Retention & Top-Ups', icon: Repeat },
            { id: 'matrix', label: 'F. Country & Device', icon: Globe },
            { id: 'builder', label: '+ Links & QR Builder', icon: Link2 },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setActiveTab(t.id)}
                className={`py-3 border-b-2 flex items-center gap-1.5 whitespace-nowrap transition ${
                  activeTab === t.id
                    ? 'border-indigo-500 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* TAB A: EXECUTIVE PULSE & 4 ACQUISITION PILLARS */}
        {activeTab === 'pulse' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500 font-medium">global-ez.com Sessions</div>
                <div className="text-2xl font-bold mt-1">{pulseMetrics.sessions.toLocaleString()}</div>
                <div className="text-[11px] text-slate-400 mt-1">{startDate} &rarr; {endDate}</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500 font-medium">Engaged Sessions</div>
                <div className="text-2xl font-bold text-indigo-700 mt-1">
                  {pulseMetrics.engaged.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  {pulseMetrics.sessions ? Math.round((pulseMetrics.engaged / pulseMetrics.sessions) * 100) : 0}% engagement rate
                </div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500 font-medium">Completed Orders</div>
                <div className="text-2xl font-bold mt-1">{pulseMetrics.purchases.toLocaleString()}</div>
                <div className="text-[11px] text-slate-400 mt-1">{pulseMetrics.fullPriceRatio}% full-price</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500 font-medium">Attributed Revenue</div>
                <div className="text-2xl font-bold text-emerald-700 mt-1">
                  ${pulseMetrics.revenue.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">GA4 ecommerce</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm col-span-2 lg:col-span-1">
                <div className="text-xs text-slate-500 font-medium">Tracked Link / QR Clicks</div>
                <div className="text-2xl font-bold mt-1">
                  {links.reduce((s, l) => s + (l.clicks || 0), 0).toLocaleString()}
                </div>
                <div className="text-[11px] text-indigo-600 mt-1">{links.length} active /r/ slugs</div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Object.entries(pulseMetrics.pillars).map(([key, p]) => (
                <div
                  key={key}
                  onClick={() => setPillarFilter(pillarFilter === key ? 'all' : key)}
                  className={`bg-white p-5 rounded-xl border cursor-pointer transition shadow-sm ${
                    pillarFilter === key ? 'border-indigo-600 ring-2 ring-indigo-600/10' : 'border-slate-200'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-700">{p.label}</div>
                  <div className="text-2xl font-bold mt-2">{p.sessions.toLocaleString()}</div>
                  <div className="text-xs text-slate-500 mt-1">
                    {p.orders} orders &bull; <strong className="text-emerald-700">${p.revenue.toLocaleString()}</strong>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex items-center justify-between">
                <div>
                  <h2 className="font-bold text-sm">GA4 Traffic &amp; Conversion Paths (Historical + Live)</h2>
                  <p className="text-xs text-slate-500">Click any pillar card above to filter</p>
                </div>
                {pillarFilter !== 'all' && (
                  <button
                    onClick={() => setPillarFilter('all')}
                    className="text-xs text-indigo-600 font-semibold"
                  >
                    Reset Filter
                  </button>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Channel</th>
                      <th className="py-3 px-4">Source / Medium</th>
                      <th className="py-3 px-4">Campaign / Content</th>
                      <th className="py-3 px-4">Landing Page</th>
                      <th className="py-3 px-4 text-right">Sessions</th>
                      <th className="py-3 px-4 text-right">Orders</th>
                      <th className="py-3 px-4 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredJourneys.slice(0, 60).map((j) => (
                      <tr key={j.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-4 font-semibold">{j.channelGroup}</td>
                        <td className="py-2.5 px-4">{j.utm_source} / {j.utm_medium}</td>
                        <td className="py-2.5 px-4 font-mono text-slate-600">
                          {j.utm_campaign} &bull; {j.utm_content}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-indigo-600">{j.landing_page}</td>
                        <td className="py-2.5 px-4 text-right font-semibold">{j.sessions}</td>
                        <td className="py-2.5 px-4 text-right font-semibold">{j.purchases}</td>
                        <td className="py-2.5 px-4 text-right font-bold text-emerald-700">
                          ${j.revenue.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB B: SOCIAL CONTENT, REACH & ENGAGEMENT (INSTAGRAM, THREADS & TIKTOK) */}
        {activeTab === 'social' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500 font-medium">Total Post Views</div>
                <div className="text-2xl font-bold mt-1">{socialTotals.views.toLocaleString()}</div>
                <div className="text-[11px] text-slate-400 mt-1">{allSocialPosts.length} posts loaded</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500 font-medium">Total Reach</div>
                <div className="text-2xl font-bold text-indigo-700 mt-1">
                  {socialTotals.reach.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">Unique accounts reached</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500 font-medium">Total Engagement</div>
                <div className="text-2xl font-bold text-emerald-700 mt-1">
                  {socialTotals.engagement.toLocaleString()}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">Saves + Shares + Likes + Comments</div>
              </div>
              <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs text-slate-500 font-medium">Avg Resonance Rate</div>
                <div className="text-2xl font-bold mt-1">
                  {socialTotals.views > 0
                    ? ((socialTotals.engagement / socialTotals.views) * 100).toFixed(2)
                    : '0.00'}
                  %
                </div>
                <div className="text-[11px] text-slate-400 mt-1">Engagement / Views</div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-bold text-sm">All Social Content (Instagram, Threads &amp; TikTok)</h2>
                  <p className="text-xs text-slate-500">
                    Historical &amp; live posts from Meta APIs + TikTok CSV uploads
                  </p>
                </div>
                <button
                  onClick={() => setShowImportModal(true)}
                  className="px-3 py-1.5 bg-indigo-600 text-white rounded-lg text-xs font-medium flex items-center gap-1.5"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Import TikTok CSV
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Brand &amp; Platform</th>
                      <th className="py-3 px-4">Post Caption / Title</th>
                      <th className="py-3 px-4">Slug</th>
                      <th className="py-3 px-4 text-right">Views</th>
                      <th className="py-3 px-4 text-right">Reach</th>
                      <th className="py-3 px-4 text-right">Engagement</th>
                      <th className="py-3 px-4 text-right">Resonance %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {allSocialPosts.length > 0 ? (
                      allSocialPosts.map((post) => (
                        <tr key={post.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-4 font-semibold capitalize">
                            {post.brand} &bull; {post.platform}
                          </td>
                          <td className="py-2.5 px-4 max-w-md truncate">{post.postTitle}</td>
                          <td className="py-2.5 px-4 font-mono text-indigo-600">
                            {post.matchedSlug || '—'}
                          </td>
                          <td className="py-2.5 px-4 text-right font-semibold">
                            {(post.views || 0).toLocaleString()}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            {(post.reach || 0).toLocaleString()}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            {(post.savesShares || 0).toLocaleString()}
                          </td>
                          <td className="py-2.5 px-4 text-right font-bold text-indigo-600">
                            {post.resonanceRate}%
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-slate-400">
                          No social posts returned from <code>/api/social</code> yet. Open{' '}
                          <a href="/api/social" target="_blank" className="text-indigo-600 underline">
                            /api/social
                          </a>{' '}
                          to inspect the raw Meta API response.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB C: UMBRELLA CAMPAIGN & USP LEADERBOARD */}
        {activeTab === 'campaigns' && (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="font-bold text-sm">Umbrella Campaign &amp; USP Angle Leaderboard</h2>
                <p className="text-xs text-slate-500">
                  Joined by <code>slug</code> across Google Sheet Planner, Meta APIs, Supabase &amp; GA4
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Umbrella Theme</th>
                    <th className="py-3 px-4">USP Angle</th>
                    <th className="py-3 px-4 text-right">Post Views</th>
                    <th className="py-3 px-4 text-right">Link Clicks</th>
                    <th className="py-3 px-4 text-right">Checkouts</th>
                    <th className="py-3 px-4 text-right">Orders</th>
                    <th className="py-3 px-4 text-right">Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {themeLeaderboard.length > 0 ? (
                    themeLeaderboard.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="py-3 px-4 font-bold">{row.theme}</td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-medium">
                            {row.usp}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">{row.views.toLocaleString()}</td>
                        <td className="py-3 px-4 text-right font-semibold">{row.clicks.toLocaleString()}</td>
                        <td className="py-3 px-4 text-right">{row.checkouts}</td>
                        <td className="py-3 px-4 text-right font-semibold">{row.orders}</td>
                        <td className="py-3 px-4 text-right font-bold text-emerald-700">
                          ${row.revenue.toLocaleString()}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400">
                        Add <code>GOOGLE_SHEET_PLANNER_CSV_URL</code> in Netlify or create your first <code>/r/[slug]</code> links to see grouped theme performance.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB D: MULTI-SURFACE ENTRY & PROMO TESTER */}
        {activeTab === 'surfaces' && (
          <div className="space-y-6">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {surfaceBreakdown.map((s) => (
                <div key={s.label} className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-bold text-slate-700">{s.label}</div>
                  <div className="text-2xl font-bold mt-2">{s.clicks.toLocaleString()} clicks</div>
                  <div className="text-xs text-slate-500 mt-1">
                    {s.orders} orders &bull; <strong className="text-emerald-700">${s.revenue.toLocaleString()}</strong>
                  </div>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-b border-slate-200">
                <h2 className="font-bold text-sm">Voucher-Assisted vs. Full-Price Orders (GA4 order_coupon)</h2>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Voucher Code</th>
                      <th className="py-3 px-4">Driving Source / Campaign</th>
                      <th className="py-3 px-4 text-right">Redemptions</th>
                      <th className="py-3 px-4 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {vouchers.length > 0 ? (
                      vouchers.map((v, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="py-2.5 px-4 font-mono font-bold text-indigo-600">{v.code}</td>
                          <td className="py-2.5 px-4">{v.source} / {v.campaign}</td>
                          <td className="py-2.5 px-4 text-right font-semibold">{v.uses}</td>
                          <td className="py-2.5 px-4 text-right font-bold text-emerald-700">
                            ${v.revenue.toLocaleString()}
                          </td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-400">
                          No promo code redemptions in this date range ({pulseMetrics.fullPriceRatio}% full-price orders).
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB E: FULL-JOURNEY RETENTION & TOP-UP TRACKER */}
        {activeTab === 'retention' && (
          <div className="space-y-6">
            <div className="grid md:grid-cols-2 gap-4">
              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs font-bold text-indigo-600 uppercase">Returning Customers (GA4)</div>
                <div className="text-2xl font-bold mt-2">
                  {retentionStats.returningTotals.orders} Repeat Orders
                </div>
                <div className="text-xs text-slate-500 mt-1">
                  {retentionStats.returningTotals.sessions.toLocaleString()} returning sessions &bull;{' '}
                  <strong className="text-emerald-700">
                    ${retentionStats.returningTotals.revenue.toLocaleString()}
                  </strong>
                </div>
              </div>

              <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                <div className="text-xs font-bold text-emerald-600 uppercase">Top-Up Funnel (/topup)</div>
                <div className="text-2xl font-bold mt-2">{retentionStats.topUps.orders} Top-Up Orders</div>
                <div className="text-xs text-slate-500 mt-1">
                  {retentionStats.topUps.sessions.toLocaleString()} top-up page sessions &bull;{' '}
                  <strong className="text-emerald-700">
                    ${retentionStats.topUps.revenue.toLocaleString()}
                  </strong>
                </div>
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h2 className="font-bold text-sm mb-4">Lifecycle Email Win-Back Cohorts (30d / 60d / 90d)</h2>
              <div className="grid sm:grid-cols-3 gap-4">
                {retentionStats.cohorts.map((c) => (
                  <div key={c.label} className="p-4 rounded-lg bg-slate-50 border border-slate-200">
                    <div className="text-xs font-bold text-slate-700">{c.label}</div>
                    <div className="text-xl font-bold mt-1">${c.revenue.toLocaleString()}</div>
                    <div className="text-xs text-slate-500 mt-1">
                      {c.sessions} sessions &bull; {c.orders} repeat orders
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB F: COUNTRY & DEVICE MATRIX */}
        {activeTab === 'matrix' && (
          <div className="grid md:grid-cols-2 gap-6">
            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h2 className="font-bold text-sm mb-3">Top Destinations / Countries (GA4)</h2>
              <div className="divide-y divide-slate-100 text-xs">
                {matrixData.countries.map(([country, stats]) => (
                  <div key={country} className="py-2.5 flex justify-between">
                    <span className="font-medium">{country}</span>
                    <span>
                      {stats.sessions} sess &bull; <strong>{stats.orders}</strong> ord &bull;{' '}
                      <span className="text-emerald-700 font-bold">${stats.revenue.toLocaleString()}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
              <h2 className="font-bold text-sm mb-3">Device Checkout Pass Rate (iOS / Android / Desktop)</h2>
              <div className="divide-y divide-slate-100 text-xs">
                {matrixData.devices.map(([device, stats]) => {
                  const passRate =
                    stats.checkouts > 0 ? Math.round((stats.orders / stats.checkouts) * 100) : 0;
                  return (
                    <div key={device} className="py-2.5 flex justify-between">
                      <span className="font-medium capitalize">{device}</span>
                      <span>
                        {stats.sessions} sess &bull; {stats.checkouts} checkouts &bull;{' '}
                        <strong className="text-indigo-600">{passRate}% checkout pass</strong>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* BUILDER: CREATE BATCH / QR / LIFECYCLE EMAIL LINKS */}
        {activeTab === 'builder' && (
          <div className="grid lg:grid-cols-5 gap-6">
            <form
              onSubmit={handleCreateLink}
              className="lg:col-span-3 bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4"
            >
              <div className="flex items-center justify-between flex-wrap gap-2">
                <h2 className="font-bold text-sm">Create Tracked /r/[slug] Link</h2>
                <div className="flex gap-1.5 flex-wrap">
                  {[
                    { label: 'Batch 01 IG', b: 'EZ eSIM', p: 'caption', s: 'instagram', m: 'organic_social', c: 'esim_jp_b01', slug: 'esim-jp-b01-01' },
                    { label: 'Offline QR', b: 'EZ eSIM', p: 'qr', s: 'booth_qr', m: 'qr', c: 'esim_offline_qr', slug: 'esim-qr-01' },
                    { label: '30d Win-Back Email', b: 'EZ eSIM', p: 'email', s: 'klaviyo', m: 'email', c: 'winback_30d', slug: 'em-winback-30d' },
                    { label: 'Top-Up Email', b: 'EZ eSIM', p: 'email', s: 'klaviyo', m: 'email', c: 'topup_flow', slug: 'em-topup-jp' },
                  ].map((pr) => (
                    <button
                      type="button"
                      key={pr.label}
                      onClick={() => {
                        setFormBrand(pr.b);
                        setFormPlacement(pr.p);
                        setFormSource(pr.s);
                        setFormMedium(pr.m);
                        setFormCampaign(pr.c);
                        setFormSlug(pr.slug);
                      }}
                      className="text-[11px] px-2 py-1 rounded bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 font-medium"
                    >
                      {pr.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Brand</label>
                  <select
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-xs"
                  >
                    <option value="EZ eSIM">EZ eSIM</option>
                    <option value="EZ Mobile">EZ Mobile</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Surface</label>
                  <select
                    value={formPlacement}
                    onChange={(e) => setFormPlacement(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-xs"
                  >
                    <option value="caption">Post Caption / Reel</option>
                    <option value="bio">Profile Bio / Linktree</option>
                    <option value="qr">Offline QR Code</option>
                    <option value="email">Lifecycle Email CTA</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Slug (Join Key)</label>
                  <input
                    type="text"
                    required
                    value={formSlug}
                    onChange={(e) => setFormSlug(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">utm_source</label>
                  <input
                    type="text"
                    value={formSource}
                    onChange={(e) => setFormSource(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">utm_medium</label>
                  <input
                    type="text"
                    value={formMedium}
                    onChange={(e) => setFormMedium(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">utm_campaign</label>
                  <input
                    type="text"
                    value={formCampaign}
                    onChange={(e) => setFormCampaign(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Destination URL on global-ez.com</label>
                <input
                  type="url"
                  required
                  value={formDestination}
                  onChange={(e) => setFormDestination(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-2 text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg text-xs flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                {saving ? 'Saving...' : 'Save Trackable Link'}
              </button>
            </form>

            <div className="lg:col-span-2 bg-slate-950 text-white p-6 rounded-xl space-y-4">
              <h3 className="font-bold text-sm">Generated Short Link</h3>
              <div className="bg-slate-900 p-4 rounded-lg border border-slate-800 space-y-2">
                <div className="font-mono text-xs text-indigo-300 break-all">
                  {originHost}/r/{sanitize(formSlug)}
                </div>
                <button
                  type="button"
                  onClick={() => copyText(`${originHost}/r/${sanitize(formSlug)}`, 'new-link')}
                  className="px-3 py-1.5 bg-indigo-600 rounded text-xs font-medium inline-flex items-center gap-1.5"
                >
                  {copiedId === 'new-link' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedId === 'new-link' ? 'Copied' : 'Copy Link'}
                </button>
              </div>
              <p className="text-xs text-slate-400">
                Use this exact slug (<code>{sanitize(formSlug)}</code>) in your Google Sheet <code>slug</code> column and in your post caption so all 4 data streams join automatically.
              </p>
            </div>
          </div>
        )}
      </main>

      {showImportModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-4">
            <h3 className="font-bold text-sm">Import TikTok / Social CSV (Joined by Slug)</h3>
            <p className="text-xs text-slate-500">
              Columns: <code>brand,platform,slug,postTitle,views,reach,savesShares</code>
            </p>
            <textarea
              rows={5}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={`brand,platform,slug,postTitle,views,reach,savesShares\nEZ eSIM,tiktok,esim-jp-b01-01,Japan Airport Landing Reel,42000,38000,1850`}
              className="w-full border border-slate-300 rounded-lg p-3 text-xs font-mono"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowImportModal(false)}
                className="px-3 py-1.5 text-xs text-slate-600"
              >
                Cancel
              </button>
              <button
                onClick={handleImportCsv}
                className="px-4 py-1.5 text-xs bg-indigo-600 text-white rounded-lg font-semibold"
              >
                Import
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
