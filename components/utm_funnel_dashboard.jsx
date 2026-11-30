'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Link2,
  Copy,
  Check,
  Sparkles,
  RefreshCw,
  Calendar,
  Layers,
  Repeat,
  Globe,
  Compass,
  Heart,
  Upload,
  Search,
  ArrowUpRight,
  Smartphone,
  Wifi,
  PanelLeftClose,
  PanelLeftOpen,
  Download,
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
  const [activeView, setActiveView] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [brandFilter, setBrandFilter] = useState('All');
  const [pillarFilter, setPillarFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [datePreset, setDatePreset] = useState('30d');
  const [startDate, setStartDate] = useState(() => getPresetDates('30d').startDate);
  const [endDate, setEndDate] = useState(() => getPresetDates('30d').endDate);

  const [links, setLinks] = useState([]);
  const [plannerRows, setPlannerRows] = useState([]);
  const [journeyPaths, setJourneyPaths] = useState([]);
  const [audienceSegments, setAudienceSegments] = useState([]);
  const [retentionRows, setRetentionRows] = useState([]);
  const [liveSocialPosts, setLiveSocialPosts] = useState([]);
  const [csvSocialPosts, setCsvSocialPosts] = useState([]);
  const [connectedSocial, setConnectedSocial] = useState({});
  const [plannerConnected, setPlannerConnected] = useState(false);

  const [loadingLive, setLoadingLive] = useState(true);
  const [copiedId, setCopiedId] = useState(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importText, setImportText] = useState('');
  const [saving, setSaving] = useState(false);

  // Link & QR Builder State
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

  const isGatewayIntentPage = (path = '') => {
    const p = path.toLowerCase();
    return (
      p.includes('checkout') ||
      p.includes('order') ||
      p.includes('buy') ||
      p.includes('payment') ||
      p.includes('cart') ||
      p.includes('topup')
    );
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
      setPlannerConnected(Boolean(plannerData.connected));
      setLiveSocialPosts(Array.isArray(socialData.items) ? socialData.items : []);
      setConnectedSocial(socialData.connectedPlatforms || {});

      const parsedJourneys = (ga4Data.trafficRows || []).map((r, idx) => {
        const channelGroup = r.dimensionValues?.[0]?.value || 'Direct';
        const source = r.dimensionValues?.[1]?.value || '(direct)';
        const medium = r.dimensionValues?.[2]?.value || '(none)';
        const campaign = r.dimensionValues?.[3]?.value || '(not set)';
        const content = r.dimensionValues?.[4]?.value || '(not set)';
        const landingPage = r.dimensionValues?.[5]?.value || '/';

        const sessions = Number(r.metricValues?.[0]?.value || 0);
        const engaged = Number(r.metricValues?.[1]?.value || 0);
        const rawCheckouts = Number(r.metricValues?.[2]?.value || 0);
        const gatewayHandoffs =
          rawCheckouts > 0 ? rawCheckouts : isGatewayIntentPage(landingPage) ? sessions : 0;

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
          sessions,
          engaged,
          gatewayHandoffs,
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
      }));
      setAudienceSegments(parsedAudience);

      const parsedRetention = (ga4Data.retentionRows || []).map((r, idx) => ({
        id: `ret-${idx}`,
        userType: r.dimensionValues?.[0]?.value || 'new',
        medium: r.dimensionValues?.[1]?.value || '(none)',
        campaign: r.dimensionValues?.[2]?.value || '(not set)',
        landingPage: r.dimensionValues?.[3]?.value || '/',
        sessions: Number(r.metricValues?.[0]?.value || 0),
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
    return [...liveSocialPosts, ...csvSocialPosts].filter((p) => {
      const brandOk = brandFilter === 'All' || p.brand === brandFilter;
      const q = searchQuery.toLowerCase();
      const searchOk =
        !q ||
        (p.postTitle || '').toLowerCase().includes(q) ||
        (p.matchedSlug || '').toLowerCase().includes(q) ||
        (p.platform || '').toLowerCase().includes(q);
      return brandOk && searchOk;
    });
  }, [liveSocialPosts, csvSocialPosts, brandFilter, searchQuery]);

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

  // JOIN ENGINE: Google Sheet Planner + Supabase Links + Meta Posts + GA4 by `slug`
  const joinedCampaignItems = useMemo(() => {
    const plannerMap = new Map(plannerRows.map((p) => [p.slug.toLowerCase(), p]));
    const socialBySlug = new Map();
    [...liveSocialPosts, ...csvSocialPosts].forEach((post) => {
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
          umbrella_theme: 'Always-On / Direct',
          fmea_id: '-',
          usp_angle: 'Brand & Product',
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
            engaged: acc.engaged + m.engaged,
            gatewayHandoffs: acc.gatewayHandoffs + m.gatewayHandoffs,
          }),
          { sessions: 0, engaged: 0, gatewayHandoffs: 0 }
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
          engaged: ga4Agg.engaged,
          gatewayHandoffs: ga4Agg.gatewayHandoffs,
        };
      })
      .filter((item) => brandFilter === 'All' || item.brand === brandFilter);
  }, [links, plannerRows, journeyPaths, liveSocialPosts, csvSocialPosts, brandFilter]);

  const filteredJourneys = useMemo(() => {
    return journeyPaths.filter((j) => {
      const brandOk = brandFilter === 'All' || j.brand === brandFilter;
      const pillarOk = pillarFilter === 'all' || j.pillar === pillarFilter;
      const q = searchQuery.toLowerCase();
      const searchOk =
        !q ||
        j.utm_campaign.toLowerCase().includes(q) ||
        j.utm_source.toLowerCase().includes(q) ||
        j.landing_page.toLowerCase().includes(q);
      return brandOk && pillarOk && searchOk;
    });
  }, [journeyPaths, brandFilter, pillarFilter, searchQuery]);

  const pulseMetrics = useMemo(() => {
    const totals = filteredJourneys.reduce(
      (acc, j) => ({
        sessions: acc.sessions + j.sessions,
        engaged: acc.engaged + j.engaged,
        gatewayHandoffs: acc.gatewayHandoffs + j.gatewayHandoffs,
      }),
      { sessions: 0, engaged: 0, gatewayHandoffs: 0 }
    );

    const engagementRate =
      totals.sessions > 0 ? Math.round((totals.engaged / totals.sessions) * 100) : 0;

    const pillars = {
      paid: { label: 'Paid Ads', color: 'bg-violet-500', badge: 'bg-violet-50 text-violet-700', sessions: 0, engaged: 0, handoffs: 0 },
      organic_social: { label: 'Organic Social & Email', color: 'bg-rose-500', badge: 'bg-rose-50 text-rose-700', sessions: 0, engaged: 0, handoffs: 0 },
      offline: { label: 'Offline & QR', color: 'bg-amber-500', badge: 'bg-amber-50 text-amber-700', sessions: 0, engaged: 0, handoffs: 0 },
      baseline: { label: '"Outside" Baseline', color: 'bg-slate-400', badge: 'bg-slate-100 text-slate-700', sessions: 0, engaged: 0, handoffs: 0 },
    };

    journeyPaths
      .filter((j) => brandFilter === 'All' || j.brand === brandFilter)
      .forEach((j) => {
        const b = pillars[j.pillar] || pillars.baseline;
        b.sessions += j.sessions;
        b.engaged += j.engaged;
        b.handoffs += j.gatewayHandoffs;
      });

    const totalPillarSessions = Object.values(pillars).reduce((s, p) => s + p.sessions, 0) || 1;

    return {
      ...totals,
      engagementRate,
      pillars,
      totalPillarSessions,
      totalClicks: links.reduce((s, l) => s + (l.clicks || 0), 0),
    };
  }, [filteredJourneys, journeyPaths, brandFilter, links]);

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
          engaged: 0,
          handoffs: 0,
        };
      }
      groups[key].views += item.views;
      groups[key].clicks += item.clicks;
      groups[key].engaged += item.engaged;
      groups[key].handoffs += item.gatewayHandoffs;
    });
    return Object.values(groups).sort((a, b) => b.clicks - a.clicks || b.views - a.views);
  }, [joinedCampaignItems]);

  const surfaceBreakdown = useMemo(() => {
    const surfaces = {
      bio: { label: 'Profile Bio & Linktree', desc: 'Always-on profile traffic', clicks: 0, engaged: 0 },
      caption: { label: 'Post Caption & Reel CTA', desc: 'Campaign story & video links', clicks: 0, engaged: 0 },
      qr: { label: 'Offline QR & Booths', desc: 'Physical flyers & airport stands', clicks: 0, engaged: 0 },
      email: { label: 'Lifecycle Email Flows', desc: 'Setup, top-up & win-back CTAs', clicks: 0, engaged: 0 },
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
      surfaces[key].engaged += item.engaged;
    });

    return Object.values(surfaces);
  }, [joinedCampaignItems]);

  const retentionStats = useMemo(() => {
    const returning = retentionRows.filter((r) => r.userType.toLowerCase() === 'returning');
    const returningSessions = returning.reduce((sum, r) => sum + r.sessions, 0);

    const cohorts = {
      winback_30d: { label: '30-Day Win-Back', tag: 'Early Repeaters', sessions: 0 },
      winback_60d: { label: '60-Day Win-Back', tag: 'Seasonal Travelers', sessions: 0 },
      winback_90d: { label: '90-Day Win-Back', tag: 'Quarterly Returners', sessions: 0 },
    };

    retentionRows.forEach((r) => {
      const c = r.campaign.toLowerCase();
      if (c.includes('30d')) cohorts.winback_30d.sessions += r.sessions;
      else if (c.includes('60d')) cohorts.winback_60d.sessions += r.sessions;
      else if (c.includes('90d')) cohorts.winback_90d.sessions += r.sessions;
    });

    const topUpSessions = retentionRows
      .filter((r) => r.landingPage.toLowerCase().includes('topup') || r.campaign.toLowerCase().includes('topup'))
      .reduce((sum, r) => sum + r.sessions, 0);

    return { returningSessions, cohorts: Object.values(cohorts), topUpSessions };
  }, [retentionRows]);

  const matrixData = useMemo(() => {
    const byCountry = {};
    const byDevice = {};

    audienceSegments.forEach((a) => {
      if (!byCountry[a.country]) byCountry[a.country] = { sessions: 0, engaged: 0 };
      byCountry[a.country].sessions += a.sessions;
      byCountry[a.country].engaged += a.engaged;

      if (!byDevice[a.device]) byDevice[a.device] = { sessions: 0, engaged: 0 };
      byDevice[a.device].sessions += a.sessions;
      byDevice[a.device].engaged += a.engaged;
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

  const cleanPreviewSlug = sanitize(formSlug) || 'esim-jp-b01-01';
  const generatedShortUrl = `${originHost}/r/${cleanPreviewSlug}`;
  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(
    generatedShortUrl
  )}`;

  const funnelSteps = [
    { label: 'Social Reach & Post Views', value: socialTotals.views, color: 'bg-rose-500' },
    { label: 'Tracked Link & QR Clicks', value: pulseMetrics.totalClicks, color: 'bg-violet-500' },
    { label: 'global-ez.com Website Sessions', value: pulseMetrics.sessions, color: 'bg-indigo-500' },
    { label: 'Engaged Plan Views', value: pulseMetrics.engaged, color: 'bg-sky-500' },
    { label: 'Checkout / Payment Gateway Handoffs', value: pulseMetrics.gatewayHandoffs, color: 'bg-emerald-500' },
  ];
  const maxFunnel = Math.max(...funnelSteps.map((f) => f.value), 1);

  return (
    <div className="h-screen overflow-hidden bg-[#FAF9F6] text-slate-800 flex flex-col lg:flex-row font-sans">
      {/* COLLAPSIBLE LEFT STUDIO SIDEBAR */}
      {sidebarOpen && (
        <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-slate-200/80 flex flex-col justify-between shrink-0 overflow-y-auto">
          <div className="p-5 space-y-6">
            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-indigo-600 via-violet-600 to-rose-500 text-white flex items-center justify-center font-bold text-sm shadow-sm">
                  EZ
                </div>
                <div>
                  <div className="font-bold text-sm tracking-tight text-slate-900">Global-EZ Studio</div>
                  <div className="text-[11px] text-slate-400">Growth &amp; Brand Hub</div>
                </div>
              </div>
              <button
                onClick={() => setSidebarOpen(false)}
                title="Hide sidebar"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>

            <nav className="space-y-1">
              {[
                { id: 'overview', label: 'Command Pulse', sub: 'Intent funnel & 4 pillars', icon: Compass },
                { id: 'content', label: 'Content & Campaigns', sub: 'Social reach & sheet', icon: Heart },
                { id: 'audience', label: 'Audience & Retention', sub: 'Win-backs, QR & devices', icon: Repeat },
                { id: 'links', label: 'Links & QR Studio', sub: 'Create & manage slugs', icon: Link2 },
              ].map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveView(item.id)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-xl flex items-center gap-3 transition ${
                      active
                        ? 'bg-indigo-50/90 text-indigo-700 font-semibold'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-indigo-600' : 'text-slate-400'}`} />
                    <div>
                      <div className="text-xs leading-tight">{item.label}</div>
                      <div className="text-[10px] text-slate-400 font-normal mt-0.5">{item.sub}</div>
                    </div>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="p-5 border-t border-slate-100 hidden lg:block space-y-2.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Connected Pipes
            </div>
            <div className="space-y-1.5 text-xs">
              {[
                { label: 'GA4 Traffic & Intent', ok: journeyPaths.length > 0 },
                { label: 'Supabase Links', ok: true },
                { label: 'IG eSIM', ok: connectedSocial.igEsim },
                { label: 'IG Mobile', ok: connectedSocial.igMobile },
                { label: 'Threads eSIM', ok: connectedSocial.threadsEsim },
                { label: 'Planner Sheet', ok: plannerConnected },
              ].map((pipe) => (
                <div key={pipe.label} className="flex items-center justify-between text-slate-600">
                  <span>{pipe.label}</span>
                  <span
                    className={`w-2 h-2 rounded-full ${
                      pipe.ok ? 'bg-emerald-500' : 'bg-slate-300'
                    }`}
                  />
                </div>
              ))}
            </div>
          </div>
        </aside>
      )}

      {/* INDEPENDENTLY SCROLLABLE MAIN WORKSPACE */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <header className="bg-white/95 backdrop-blur-md border-b border-slate-200/70 shrink-0 z-20 px-4 sm:px-8 py-3.5">
          <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {!sidebarOpen && (
                <button
                  onClick={() => setSidebarOpen(true)}
                  title="Show sidebar"
                  className="p-2 rounded-full bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-700 transition"
                >
                  <PanelLeftOpen className="w-4 h-4" />
                </button>
              )}

              <div className="flex items-center gap-1.5 bg-slate-100/90 p-1 rounded-full">
                {[
                  { id: 'All', label: 'All Brands', icon: Globe },
                  { id: 'EZ eSIM', label: 'EZ eSIM', icon: Wifi },
                  { id: 'EZ Mobile', label: 'EZ Mobile', icon: Smartphone },
                ].map((b) => {
                  const Icon = b.icon;
                  const active = brandFilter === b.id;
                  return (
                    <button
                      key={b.id}
                      onClick={() => setBrandFilter(b.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 transition ${
                        active
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 text-indigo-500" />
                      {b.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center bg-slate-100/90 p-1 rounded-full text-xs">
                {['7d', '30d', '90d'].map((p) => (
                  <button
                    key={p}
                    onClick={() => handlePresetChange(p)}
                    className={`px-2.5 py-1 rounded-full uppercase font-semibold transition ${
                      datePreset === p ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded-full px-3 py-1 text-xs">
                <Calendar className="w-3.5 h-3.5 text-rose-400" />
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setDatePreset('custom');
                    setStartDate(e.target.value);
                  }}
                  className="bg-transparent text-slate-700 outline-none text-[11px]"
                />
                <span className="text-slate-300">&rarr;</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setDatePreset('custom');
                    setEndDate(e.target.value);
                  }}
                  className="bg-transparent text-slate-700 outline-none text-[11px]"
                />
              </div>

              <button
                onClick={loadLiveData}
                className="px-3.5 py-1.5 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingLive ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-7">
          <div className="max-w-6xl w-full mx-auto space-y-7 pb-14">
            {/* ================================================================= */}
            {/* VIEW 1: COMMAND PULSE (INTENT & ENGAGEMENT OVERVIEW)              */}
            {/* ================================================================= */}
            {activeView === 'overview' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 tracking-tight">Command Pulse</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Measuring social reach, link clicks, engaged plan views &amp; payment gateway handoffs on global-ez.com
                  </p>
                </div>

                {/* 4 High-Intent KPI Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                    <div className="text-xs font-medium text-slate-400">Social Views &amp; Reach</div>
                    <div className="text-2xl font-bold text-slate-900 mt-1.5">
                      {socialTotals.views.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-rose-500 font-medium mt-1">
                      {socialTotals.engagement.toLocaleString()} saves, shares &amp; interactions
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                    <div className="text-xs font-medium text-slate-400">Website Sessions</div>
                    <div className="text-2xl font-bold text-slate-900 mt-1.5">
                      {pulseMetrics.sessions.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-indigo-600 font-medium mt-1">
                      {pulseMetrics.totalClicks.toLocaleString()} tracked link / QR clicks
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                    <div className="text-xs font-medium text-slate-400">Engaged Plan Views</div>
                    <div className="text-2xl font-bold text-slate-900 mt-1.5">
                      {pulseMetrics.engaged.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-sky-600 font-medium mt-1">
                      {pulseMetrics.engagementRate}% site intent rate
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                    <div className="text-xs font-medium text-slate-400">Gateway / Checkout Handoffs</div>
                    <div className="text-2xl font-bold text-slate-900 mt-1.5">
                      {pulseMetrics.gatewayHandoffs.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-emerald-600 font-medium mt-1">
                      High-intent buyers entering payment flow
                    </div>
                  </div>
                </div>

                {/* 4-Pillar Acquisition Split Bar */}
                <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-sm text-slate-900">
                        Marketing Lift vs. &ldquo;Outside&rdquo; Baseline
                      </h3>
                      <p className="text-xs text-slate-400">
                        Click any pillar below to filter the attribution breakdown
                      </p>
                    </div>
                    {pillarFilter !== 'all' && (
                      <button
                        onClick={() => setPillarFilter('all')}
                        className="text-xs font-semibold text-indigo-600 hover:underline"
                      >
                        Show all pillars
                      </button>
                    )}
                  </div>

                  <div className="w-full h-3.5 rounded-full bg-slate-100 overflow-hidden flex">
                    {Object.entries(pulseMetrics.pillars).map(([key, p]) => {
                      const widthPct = Math.round((p.sessions / pulseMetrics.totalPillarSessions) * 100);
                      if (widthPct <= 0) return null;
                      return (
                        <div
                          key={key}
                          style={{ width: `${widthPct}%` }}
                          className={`${p.color} h-full transition-all duration-500`}
                          title={`${p.label}: ${widthPct}%`}
                        />
                      );
                    })}
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                    {Object.entries(pulseMetrics.pillars).map(([key, p]) => {
                      const share = Math.round((p.sessions / pulseMetrics.totalPillarSessions) * 100);
                      const selected = pillarFilter === key;
                      return (
                        <div
                          key={key}
                          onClick={() => setPillarFilter(selected ? 'all' : key)}
                          className={`p-3.5 rounded-xl border cursor-pointer transition ${
                            selected
                              ? 'border-indigo-500 bg-indigo-50/40'
                              : 'border-slate-100 bg-slate-50/60 hover:border-slate-200'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${p.badge}`}>
                              {p.label}
                            </span>
                            <span className="text-xs font-bold text-slate-400">{share}%</span>
                          </div>
                          <div className="text-lg font-bold text-slate-900 mt-2">
                            {p.sessions.toLocaleString()} <span className="text-xs font-normal text-slate-400">sess</span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {p.engaged.toLocaleString()} engaged &bull; <strong className="text-emerald-700">{p.handoffs} gateway</strong>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 5-Stage Customer Journey Funnel + Top Traffic Paths */}
                <div className="grid lg:grid-cols-5 gap-6">
                  <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
                    <div>
                      <h3 className="font-bold text-sm text-slate-900">5-Stage Intent Funnel</h3>
                      <p className="text-xs text-slate-400">From social discovery to payment gateway</p>
                    </div>
                    <div className="space-y-3.5">
                      {funnelSteps.map((step) => {
                        const pct = step.value > 0 ? Math.max(6, Math.round((step.value / maxFunnel) * 100)) : 0;
                        return (
                          <div key={step.label}>
                            <div className="flex justify-between text-xs mb-1">
                              <span className="font-medium text-slate-600">{step.label}</span>
                              <span className="font-bold text-slate-900">{step.value.toLocaleString()}</span>
                            </div>
                            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className={`${step.color} h-full rounded-full transition-all duration-500`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                    <div className="p-5 border-b border-slate-100">
                      <h3 className="font-bold text-sm text-slate-900">Top Website Traffic &amp; Intent Paths</h3>
                      <p className="text-xs text-slate-400">Live &amp; historical GA4 sessions and engaged plan views</p>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50/70 text-slate-400 uppercase text-[10px]">
                          <tr>
                            <th className="py-3 px-4">Source / Medium</th>
                            <th className="py-3 px-4">Campaign / Page</th>
                            <th className="py-3 px-4 text-right">Sessions</th>
                            <th className="py-3 px-4 text-right">Engaged</th>
                            <th className="py-3 px-4 text-right">Gateway</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredJourneys.slice(0, 12).map((j) => (
                            <tr key={j.id} className="hover:bg-slate-50/70">
                              <td className="py-3 px-4 font-semibold text-slate-800">
                                {j.utm_source} <span className="text-slate-400 font-normal">/ {j.utm_medium}</span>
                              </td>
                              <td className="py-3 px-4 text-slate-600 truncate max-w-[180px]">
                                {j.utm_campaign !== '(not set)' ? j.utm_campaign : j.landing_page}
                              </td>
                              <td className="py-3 px-4 text-right font-semibold">{j.sessions.toLocaleString()}</td>
                              <td className="py-3 px-4 text-right text-indigo-600 font-medium">{j.engaged.toLocaleString()}</td>
                              <td className="py-3 px-4 text-right font-bold text-emerald-700">
                                {j.gatewayHandoffs}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ================================================================= */}
            {/* VIEW 2: CONTENT & CAMPAIGNS (SOCIAL FEED + GOOGLE SHEET JOIN)     */}
            {/* ================================================================= */}
            {activeView === 'content' && (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 tracking-tight">Content &amp; Campaign Studio</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Post views, reach &amp; resonance paired with your Google Sheet creative angles
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search caption or slug..."
                        className="pl-8 pr-3 py-1.5 rounded-full bg-white border border-slate-200 text-xs outline-none focus:border-indigo-400"
                      />
                    </div>
                    <button
                      onClick={() => setShowImportModal(true)}
                      className="px-3.5 py-1.5 rounded-full bg-white border border-slate-200 hover:border-indigo-300 text-slate-700 text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                    >
                      <Upload className="w-3.5 h-3.5 text-rose-500" />
                      Import TikTok CSV
                    </button>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                  <div className="p-5 border-b border-slate-100 flex items-center justify-between">
                    <div>
                      <h3 className="font-bold text-sm text-slate-900 flex items-center gap-2">
                        <Layers className="w-4 h-4 text-indigo-500" />
                        Umbrella Campaign &amp; USP Angle Performance
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {plannerConnected
                          ? `Connected to Google Sheet (${plannerRows.length} planned slugs loaded)`
                          : 'Add GOOGLE_SHEET_PLANNER_CSV_URL in Netlify to group by your Sheet themes'}
                      </p>
                    </div>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50/70 text-slate-400 uppercase text-[10px]">
                        <tr>
                          <th className="py-3 px-4">Umbrella Campaign</th>
                          <th className="py-3 px-4">USP Angle</th>
                          <th className="py-3 px-4 text-right">Post Views</th>
                          <th className="py-3 px-4 text-right">Link Clicks</th>
                          <th className="py-3 px-4 text-right">Engaged Plans</th>
                          <th className="py-3 px-4 text-right">Gateway Handoffs</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {themeLeaderboard.length > 0 ? (
                          themeLeaderboard.map((row, i) => (
                            <tr key={i} className="hover:bg-slate-50/70">
                              <td className="py-3 px-4 font-bold text-slate-800">{row.theme}</td>
                              <td className="py-3 px-4">
                                <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-medium">
                                  {row.usp}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right">{row.views.toLocaleString()}</td>
                              <td className="py-3 px-4 text-right font-semibold">{row.clicks.toLocaleString()}</td>
                              <td className="py-3 px-4 text-right">{row.engaged.toLocaleString()}</td>
                              <td className="py-3 px-4 text-right font-bold text-emerald-700">
                                {row.handoffs}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-slate-400">
                              Publish Tab 2 of your Google Sheet (<code>2_Social_Batch_Planner</code>) as CSV and add <code>GOOGLE_SHEET_PLANNER_CSV_URL</code> in Netlify to populate themes.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                  <div className="p-5 border-b border-slate-100">
                    <h3 className="font-bold text-sm text-slate-900">
                      Social Content Library ({allSocialPosts.length} Posts)
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Include <code>/r/your-slug</code> in a caption to link views directly to link clicks and website intent
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50/70 text-slate-400 uppercase text-[10px]">
                        <tr>
                          <th className="py-3 px-4">Brand &amp; Channel</th>
                          <th className="py-3 px-4">Post Hook / Caption</th>
                          <th className="py-3 px-4">Linked Slug</th>
                          <th className="py-3 px-4 text-right">Views</th>
                          <th className="py-3 px-4 text-right">Engagement</th>
                          <th className="py-3 px-4 text-right">Resonance</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {allSocialPosts.length > 0 ? (
                          allSocialPosts.map((post) => (
                            <tr key={post.id} className="hover:bg-slate-50/70">
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      post.brand === 'EZ eSIM'
                                        ? 'bg-indigo-50 text-indigo-700'
                                        : 'bg-rose-50 text-rose-700'
                                    }`}
                                  >
                                    {post.brand}
                                  </span>
                                  <span className="capitalize text-slate-500 font-medium">
                                    {post.platform}
                                  </span>
                                </div>
                              </td>
                              <td className="py-3 px-4 max-w-md">
                                <div className="truncate text-slate-800 font-medium">
                                  {post.postTitle}
                                </div>
                              </td>
                              <td className="py-3 px-4 font-mono text-[11px] text-indigo-600">
                                {post.matchedSlug || '—'}
                              </td>
                              <td className="py-3 px-4 text-right font-semibold">
                                {(post.views || 0).toLocaleString()}
                              </td>
                              <td className="py-3 px-4 text-right text-slate-600">
                                {(post.savesShares || 0).toLocaleString()}
                              </td>
                              <td className="py-3 px-4 text-right">
                                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold">
                                  {post.resonanceRate}%
                                </span>
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={6} className="py-8 text-center text-slate-400">
                              No social posts loaded yet. Click <strong>Refresh</strong> or import a TikTok CSV.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* ================================================================= */}
            {/* VIEW 3: AUDIENCE, RETENTION & ENTRY SURFACES                      */}
            {/* ================================================================= */}
            {activeView === 'audience' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                    Audience, Retention &amp; Entry Surfaces
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Where visitors enter, how win-back emails perform, and which destinations engage most
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {surfaceBreakdown.map((s) => (
                    <div
                      key={s.label}
                      className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm"
                    >
                      <div className="text-xs font-bold text-slate-800">{s.label}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">{s.desc}</div>
                      <div className="text-2xl font-bold text-slate-900 mt-3">
                        {s.clicks.toLocaleString()} <span className="text-xs font-normal text-slate-400">clicks</span>
                      </div>
                      <div className="text-xs text-indigo-600 font-semibold mt-1">
                        {s.engaged.toLocaleString()} engaged plan views
                      </div>
                    </div>
                  ))}
                </div>

                <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-bold text-sm text-slate-900">
                        Customer Retention &amp; Email Win-Back Cohorts
                      </h3>
                      <p className="text-xs text-slate-400">
                        Returning visitors, /topup sessions, and 30d / 60d / 90d lifecycle win-backs
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-xs">
                      <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 font-semibold">
                        Returning Visitors: {retentionStats.returningSessions.toLocaleString()}
                      </span>
                      <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 font-semibold">
                        Top-Up Page Views: {retentionStats.topUpSessions.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-3 gap-4">
                    {retentionStats.cohorts.map((c) => (
                      <div
                        key={c.label}
                        className="p-4 rounded-xl bg-[#FAF9F6] border border-slate-200/70"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-800">{c.label}</span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white text-slate-500 border border-slate-200">
                            {c.tag}
                          </span>
                        </div>
                        <div className="text-xl font-bold text-slate-900 mt-2">
                          {c.sessions.toLocaleString()} <span className="text-xs font-normal text-slate-400">return sessions</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="grid lg:grid-cols-2 gap-6">
                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                    <h3 className="font-bold text-sm text-slate-900 mb-3">Top Destinations / Countries</h3>
                    <div className="divide-y divide-slate-100 text-xs">
                      {matrixData.countries.map(([country, stats]) => (
                        <div key={country} className="py-2.5 flex justify-between">
                          <span className="font-medium text-slate-700">{country}</span>
                          <span>
                            <strong>{stats.sessions}</strong> sess &bull;{' '}
                            <span className="text-indigo-600 font-bold">{stats.engaged} engaged</span>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
                    <h3 className="font-bold text-sm text-slate-900 mb-3">Device Engagement Rate</h3>
                    <div className="divide-y divide-slate-100 text-xs">
                      {matrixData.devices.map(([device, stats]) => {
                        const engRate =
                          stats.sessions > 0 ? Math.round((stats.engaged / stats.sessions) * 100) : 0;
                        return (
                          <div key={device} className="py-2.5 flex justify-between">
                            <span className="font-medium capitalize text-slate-700">{device}</span>
                            <span>
                              {stats.sessions} sess &bull;{' '}
                              <strong className="text-indigo-600">{engRate}% engaged</strong>
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ================================================================= */}
            {/* VIEW 4: LINKS & QR STUDIO (WITH SCANNABLE QR PREVIEW)             */}
            {/* ================================================================= */}
            {activeView === 'links' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 tracking-tight">Links &amp; QR Studio</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Create smart short links &amp; downloadable QR codes joined to your Google Sheet and GA4 traffic
                  </p>
                </div>

                <div className="grid lg:grid-cols-5 gap-6">
                  <form
                    onSubmit={handleCreateLink}
                    className="lg:col-span-3 bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4"
                  >
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <span className="text-xs font-bold text-slate-800">Quick Presets</span>
                      <div className="flex gap-1.5 flex-wrap">
                        {[
                          { label: 'IG Reel', b: 'EZ eSIM', p: 'caption', s: 'instagram', m: 'organic_social', c: 'esim_jp_b01', slug: 'esim-jp-b01-01' },
                          { label: 'Bio Link', b: 'EZ Mobile', p: 'bio', s: 'instagram', m: 'organic_social', c: 'ezm_always_on', slug: 'ezm-ig-bio' },
                          { label: 'Booth QR', b: 'EZ eSIM', p: 'qr', s: 'booth_qr', m: 'qr', c: 'esim_offline_qr', slug: 'esim-qr-01' },
                          { label: '30d Win-Back', b: 'EZ eSIM', p: 'email', s: 'email_flow', m: 'email', c: 'winback_30d', slug: 'em-winback-30d' },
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
                            className="text-[11px] px-3 py-1 rounded-full bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 font-semibold transition"
                          >
                            {pr.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">Brand</label>
                        <select
                          value={formBrand}
                          onChange={(e) => setFormBrand(e.target.value)}
                          className="w-full bg-[#FAF9F6] border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium"
                        >
                          <option value="EZ eSIM">EZ eSIM</option>
                          <option value="EZ Mobile">EZ Mobile</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">Placement</label>
                        <select
                          value={formPlacement}
                          onChange={(e) => setFormPlacement(e.target.value)}
                          className="w-full bg-[#FAF9F6] border border-slate-200 rounded-xl px-3 py-2 text-xs font-medium"
                        >
                          <option value="caption">Post Caption / Reel</option>
                          <option value="bio">Profile Bio / Linktree</option>
                          <option value="qr">Offline QR / Flyer</option>
                          <option value="email">Lifecycle Email CTA</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">Slug (Join Key)</label>
                        <input
                          type="text"
                          required
                          value={formSlug}
                          onChange={(e) => setFormSlug(e.target.value)}
                          className="w-full bg-[#FAF9F6] border border-slate-200 rounded-xl px-3 py-2 text-xs font-mono"
                        />
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">Channel Source</label>
                        <input
                          type="text"
                          value={formSource}
                          onChange={(e) => setFormSource(e.target.value)}
                          className="w-full bg-[#FAF9F6] border border-slate-200 rounded-xl px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">Medium</label>
                        <input
                          type="text"
                          value={formMedium}
                          onChange={(e) => setFormMedium(e.target.value)}
                          className="w-full bg-[#FAF9F6] border border-slate-200 rounded-xl px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-500 mb-1">Campaign</label>
                        <input
                          type="text"
                          value={formCampaign}
                          onChange={(e) => setFormCampaign(e.target.value)}
                          className="w-full bg-[#FAF9F6] border border-slate-200 rounded-xl px-3 py-2 text-xs"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                        Landing Page on global-ez.com
                      </label>
                      <input
                        type="url"
                        required
                        value={formDestination}
                        onChange={(e) => setFormDestination(e.target.value)}
                        className="w-full bg-[#FAF9F6] border border-slate-200 rounded-xl px-3 py-2 text-xs"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={saving}
                      className="w-full py-2.5 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-sm transition"
                    >
                      <Sparkles className="w-4 h-4" />
                      {saving ? 'Creating Link...' : 'Generate Trackable Link & QR'}
                    </button>
                  </form>

                  {/* Live Link & Scannable QR Card */}
                  <div className="lg:col-span-2 bg-gradient-to-br from-indigo-50 via-white to-rose-50 p-6 rounded-2xl border border-indigo-100 flex flex-col justify-between space-y-4">
                    <div className="space-y-3">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                        Ready to Share or Print
                      </span>
                      <div className="bg-white p-3 rounded-xl border border-indigo-100 font-mono text-xs text-indigo-700 break-all shadow-sm">
                        {generatedShortUrl}
                      </div>

                      <div className="flex items-center gap-4 pt-1">
                        <img
                          src={qrImageUrl}
                          alt={`QR code for ${cleanPreviewSlug}`}
                          className="w-24 h-24 rounded-xl bg-white p-1.5 border border-indigo-100 shadow-sm shrink-0"
                        />
                        <div className="space-y-2">
                          <button
                            type="button"
                            onClick={() => copyText(generatedShortUrl, 'preview')}
                            className="w-full px-3.5 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
                          >
                            {copiedId === 'preview' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                            {copiedId === 'preview' ? 'Copied' : 'Copy Link'}
                          </button>
                          <a
                            href={qrImageUrl}
                            target="_blank"
                            rel="noreferrer"
                            download={`${cleanPreviewSlug}-qr.png`}
                            className="w-full px-3.5 py-2 rounded-full bg-white hover:bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
                          >
                            <Download className="w-3.5 h-3.5" />
                            Open QR PNG
                          </a>
                        </div>
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      Match <strong>{cleanPreviewSlug}</strong> in your Google Sheet <code>slug</code> column to join views, clicks &amp; site intent automatically.
                    </p>
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
                  <div className="p-5 border-b border-slate-100">
                    <h3 className="font-bold text-sm text-slate-900">Active Links &amp; QR Directory ({links.length})</h3>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50/70 text-slate-400 uppercase text-[10px]">
                        <tr>
                          <th className="py-3 px-4">Brand</th>
                          <th className="py-3 px-4">Short URL</th>
                          <th className="py-3 px-4">Campaign &amp; Surface</th>
                          <th className="py-3 px-4 text-right">Clicks / Scans</th>
                          <th className="py-3 px-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {links.length > 0 ? (
                          links.map((l) => {
                            const full = `${originHost}/r/${l.slug}`;
                            return (
                              <tr key={l.id} className="hover:bg-slate-50/70">
                                <td className="py-3 px-4">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                      l.brand === 'EZ eSIM'
                                        ? 'bg-indigo-50 text-indigo-700'
                                        : 'bg-rose-50 text-rose-700'
                                    }`}
                                  >
                                    {l.brand}
                                  </span>
                                </td>
                                <td className="py-3 px-4 font-mono text-indigo-600 font-medium">
                                  /r/{l.slug}
                                </td>
                                <td className="py-3 px-4 text-slate-600">
                                  {l.utm_campaign} &bull; <span className="capitalize">{l.placement}</span>
                                </td>
                                <td className="py-3 px-4 text-right font-bold text-slate-900">
                                  {(l.clicks || 0).toLocaleString()}
                                </td>
                                <td className="py-3 px-4 text-right">
                                  <button
                                    onClick={() => copyText(full, l.id)}
                                    className="px-2.5 py-1 rounded-full bg-slate-100 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-[11px] font-semibold inline-flex items-center gap-1"
                                  >
                                    {copiedId === l.id ? <Check className="w-3 h-3 text-emerald-600" /> : <ArrowUpRight className="w-3 h-3" />}
                                    {copiedId === l.id ? 'Copied' : 'Copy'}
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan={5} className="py-8 text-center text-slate-400">
                              No short links created yet. Use the form above to generate your first link!
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {showImportModal && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-xl border border-slate-100">
            <h3 className="font-bold text-base text-slate-900">Import TikTok or Social CSV</h3>
            <p className="text-xs text-slate-500">
              Paste rows using columns: <code>brand,platform,slug,postTitle,views,reach,savesShares</code>
            </p>
            <textarea
              rows={5}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={`brand,platform,slug,postTitle,views,reach,savesShares\nEZ eSIM,tiktok,esim-jp-b01-01,Japan Airport Landing Reel,42000,38000,1850`}
              className="w-full bg-[#FAF9F6] border border-slate-200 rounded-xl p-3 text-xs font-mono outline-none focus:border-indigo-400"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 rounded-full text-xs font-semibold text-slate-500 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                onClick={handleImportCsv}
                className="px-5 py-2 rounded-full text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-semibold"
              >
                Import Posts
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
