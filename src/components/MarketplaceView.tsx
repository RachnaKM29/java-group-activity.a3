import React, { useEffect, useState, useCallback } from 'react';
import { Search, Star, X, ArrowUpRight, Upload } from 'lucide-react';
import { apiRequest, downloadAuthenticatedFile, formatCompactNumber, formatCurrency } from '../api.ts';
import type { AdSpace, Advertisement, AuthUser, Category, PublisherSummary, ReviewItem } from '../types.ts';
import { MediaThumb } from './MediaThumb.tsx';

interface MarketplaceViewProps {
  user: AuthUser | null;
  onOpenAuth: (mode?: 'login' | 'register', role?: 'ADVERTISER' | 'PUBLISHER') => void;
  onOpenDashboard: () => void;
  embedded?: boolean;
  onBookingCreated?: () => void;
}

const HERO_IMAGE = '/src/assets/images/hero_media_exchange_1798107512761.jpg';

export function MarketplaceView({
  user,
  onOpenAuth,
  onOpenDashboard,
  embedded = false,
  onBookingCreated,
}: MarketplaceViewProps) {
  const [overview, setOverview] = useState({
    available_spaces: 0,
    verified_publishers: 0,
    monthly_reach: 0,
    avg_ctr: 0,
  });
  const [categories, setCategories] = useState<Category[]>([]);
  const [spaces, setSpaces] = useState<AdSpace[]>([]);
  const [publishers, setPublishers] = useState<PublisherSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [format, setFormat] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [sort, setSort] = useState('recommended');

  const [pubSearch, setPubSearch] = useState('');
  const [pubType, setPubType] = useState('');

  const [selectedSpace, setSelectedSpace] = useState<AdSpace | null>(null);
  const [spaceReviews, setSpaceReviews] = useState<ReviewItem[]>([]);
  const [myAds, setMyAds] = useState<Advertisement[]>([]);
  const [selectedAdId, setSelectedAdId] = useState<string>('');
  const [startDate, setStartDate] = useState('2026-12-28');
  const [endDate, setEndDate] = useState('2027-01-03');
  const [bookingNotes, setBookingNotes] = useState('');
  const [bookingError, setBookingError] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState('');
  const [submittingBooking, setSubmittingBooking] = useState(false);

  // Quick inline ad upload inside booking modal
  const [showQuickUpload, setShowQuickUpload] = useState(false);
  const [newAdTitle, setNewAdTitle] = useState('');
  const [newAdTarget, setNewAdTarget] = useState('');
  const [newAdHeadline, setNewAdHeadline] = useState('');
  const [newAdType, setNewAdType] = useState<'BANNER' | 'VIDEO'>('BANNER');
  const [newAdFile, setNewAdFile] = useState<File | null>(null);

  const loadSpaces = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (categoryId) qs.set('category_id', categoryId);
      if (format) qs.set('format', format);
      if (maxPrice) qs.set('max_price', maxPrice);
      if (sort) qs.set('sort', sort);
      const data = await apiRequest<{ ad_spaces: AdSpace[] }>(`/api/ad-spaces?${qs.toString()}`);
      setSpaces(data.ad_spaces);
    } catch {
      setSpaces([]);
    } finally {
      setLoading(false);
    }
  }, [search, categoryId, format, maxPrice, sort]);

  const loadPublishers = useCallback(async () => {
    try {
      const qs = new URLSearchParams();
      if (pubSearch.trim()) qs.set('search', pubSearch.trim());
      if (pubType) qs.set('type', pubType);
      const data = await apiRequest<{ publishers: PublisherSummary[] }>(`/api/publishers?${qs.toString()}`);
      setPublishers(data.publishers);
    } catch {
      setPublishers([]);
    }
  }, [pubSearch, pubType]);

  useEffect(() => {
    apiRequest<typeof overview>('/api/public/overview').then(setOverview).catch(() => {});
    apiRequest<{ categories: Category[] }>('/api/categories').then((r) => setCategories(r.categories)).catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadSpaces();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadSpaces]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPublishers();
    }, 180);
    return () => clearTimeout(timer);
  }, [loadPublishers]);

  async function openSpaceDetail(space: AdSpace) {
    setSelectedSpace(space);
    setBookingError('');
    setBookingSuccess('');
    setShowQuickUpload(false);
    setNewAdType(space.format === 'VIDEO' ? 'VIDEO' : 'BANNER');
    try {
      const detail = await apiRequest<{ ad_space: AdSpace; reviews: ReviewItem[] }>(`/api/ad-spaces/${space.id}`);
      setSelectedSpace(detail.ad_space);
      setSpaceReviews(detail.reviews);
    } catch {
      setSpaceReviews([]);
    }
    if (user?.role === 'ADVERTISER') {
      try {
        const res = await apiRequest<{ advertisements: Advertisement[] }>('/api/advertisements');
        setMyAds(res.advertisements);
        setSelectedAdId(res.advertisements[0] ? String(res.advertisements[0].id) : '');
      } catch {
        setMyAds([]);
      }
    }
  }

  function calculateDays(): number {
    const s = new Date(`${startDate}T00:00:00Z`).getTime();
    const e = new Date(`${endDate}T00:00:00Z`).getTime();
    if (Number.isNaN(s) || Number.isNaN(e) || e < s) return 0;
    return Math.round((e - s) / 86400000) + 1;
  }

  async function handleQuickAdUpload() {
    setBookingError('');
    if (!newAdTitle.trim() || !newAdTarget.trim() || !newAdFile) {
      setBookingError('Provide a title, destination URL, and creative file to upload.');
      return;
    }
    const form = new FormData();
    form.append('title', newAdTitle.trim());
    form.append('media_type', newAdType);
    form.append('target_url', newAdTarget.trim());
    form.append('headline', newAdHeadline.trim());
    form.append('media_file', newAdFile);
    try {
      const res = await apiRequest<{ advertisement: Advertisement }>('/api/advertisements', {
        method: 'POST',
        body: form,
      });
      setMyAds((prev) => [res.advertisement, ...prev]);
      setSelectedAdId(String(res.advertisement.id));
      setShowQuickUpload(false);
      setNewAdTitle('');
      setNewAdTarget('');
      setNewAdHeadline('');
      setNewAdFile(null);
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Upload failed.');
    }
  }

  async function handleBookingSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSpace) return;
    if (!user) {
      onOpenAuth('login');
      return;
    }
    if (user.role !== 'ADVERTISER') {
      setBookingError('Only Advertiser accounts can submit booking requests.');
      return;
    }
    const days = calculateDays();
    if (days < 1) {
      setBookingError('Choose a valid start and end date range.');
      return;
    }
    if (!selectedAdId) {
      setBookingError('Select or upload an advertisement creative before booking.');
      return;
    }

    setSubmittingBooking(true);
    setBookingError('');
    setBookingSuccess('');
    try {
      await apiRequest('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          ad_space_id: selectedSpace.id,
          advertisement_id: Number(selectedAdId),
          start_date: startDate,
          end_date: endDate,
          notes: bookingNotes,
        }),
      });
      setBookingSuccess('Booking request submitted. Once the publisher approves it, you can complete payment from your dashboard.');
      setBookingNotes('');
      onBookingCreated?.();
    } catch (err) {
      setBookingError(err instanceof Error ? err.message : 'Could not submit booking.');
    } finally {
      setSubmittingBooking(false);
    }
  }

  async function handleExportJava() {
    try {
      await downloadAuthenticatedFile('/api/export/java-project', 'meridian-admarket-springboot.zip');
    } catch {
      // handled silently in header link
    }
  }

  const bookingDays = calculateDays();
  const estTotal = selectedSpace ? selectedSpace.daily_rate * bookingDays : 0;

  return (
    <div className={embedded ? '' : 'min-h-screen bg-[#F8F9FB] text-slate-900'}>
      {!embedded && (
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
          <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
            <a href="#top" className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              Meridian
            </a>
            <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
              <a href="#marketplace" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">Marketplace</a>
              <a href="#publishers" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">Publishers</a>
              <a href="#workflow" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">How It Works</a>
              <button
                type="button"
                onClick={handleExportJava}
                className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
              >
                Export Java
              </button>
            </nav>
            <div className="flex items-center shrink-0">
              {user ? (
                <button
                  type="button"
                  onClick={onOpenDashboard}
                  className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Open Dashboard
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenAuth('login')}
                  className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Sign In
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      {!embedded && (
        <section id="top" className="max-w-[1280px] mx-auto px-6 pt-12 pb-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            <div className="lg:col-span-5 flex flex-col justify-center">
              <h1 className="font-display text-[clamp(2.25rem,4vw,3.35rem)] font-bold leading-[1.08] tracking-tight text-slate-900">
                Direct digital ad-space marketplace
              </h1>
              <p className="mt-5 text-base leading-relaxed text-slate-600 max-w-md">
                Connect advertisers directly with verified web, mobile, and streaming publishers. Compare daily rates, submit creative bookings, approve placements, and track impressions, clicks, and revenue in one ledger.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-4">
                <a
                  href="#marketplace"
                  className="px-5 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  Browse Ad Spaces
                </a>
                {!user && (
                  <button
                    type="button"
                    onClick={() => onOpenAuth('register', 'PUBLISHER')}
                    className="text-sm font-medium text-blue-800 hover:underline whitespace-nowrap shrink-0"
                  >
                    List Your Inventory
                  </button>
                )}
              </div>
            </div>
            <div className="lg:col-span-7 min-h-[280px] lg:min-h-[380px] rounded-xl overflow-hidden border border-slate-200 bg-slate-200">
              <MediaThumb
                src={HERO_IMAGE}
                alt="Editorial media planning studio overlooking city skyline"
                className="w-full h-full object-cover"
              />
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="p-6">
              <div className="text-xs text-slate-500 font-medium">Available Ad Spaces</div>
              <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                {overview.available_spaces}
              </div>
            </div>
            <div className="p-6">
              <div className="text-xs text-slate-500 font-medium">Verified Publishers</div>
              <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                {overview.verified_publishers}
              </div>
            </div>
            <div className="p-6">
              <div className="text-xs text-slate-500 font-medium">Combined Monthly Reach</div>
              <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                {formatCompactNumber(overview.monthly_reach)}
              </div>
            </div>
            <div className="p-6">
              <div className="text-xs text-slate-500 font-medium">Average Campaign CTR</div>
              <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                {overview.avg_ctr.toFixed(2)}%
              </div>
            </div>
          </div>
        </section>
      )}

      {/* MARKETPLACE CATALOG */}
      <section id="marketplace" className={embedded ? '' : 'max-w-[1280px] mx-auto px-6 py-12 border-t border-slate-200'}>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">Available Advertising Spaces</h2>
            <p className="text-sm text-slate-500 mt-1">
              Filter by category, ad format, daily budget, or publisher audience to request a booking.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500">
            {spaces.length} {spaces.length === 1 ? 'listing' : 'listings'} shown
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 mb-8 bg-white border border-slate-200 rounded-xl p-4">
          <div className="md:col-span-4 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search slots, publishers, placements..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>
          <div className="md:col-span-2">
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              aria-label="Filter by category"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <select
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              aria-label="Filter by format"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              <option value="">All Formats</option>
              <option value="BANNER">Banner</option>
              <option value="VIDEO">Video</option>
              <option value="NATIVE">Native</option>
              <option value="INTERSTITIAL">Interstitial</option>
              <option value="SPONSORED">Sponsored</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <input
              type="number"
              min={0}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Max $/day"
              aria-label="Maximum daily rate"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>
          <div className="md:col-span-2">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              aria-label="Sort ad spaces"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
            >
              <option value="recommended">Top Rated</option>
              <option value="price_asc">Rate: Low to High</option>
              <option value="price_desc">Rate: High to Low</option>
              <option value="impressions_desc">Highest Reach</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="bg-white border border-slate-200 rounded-xl overflow-hidden animate-pulse">
                <div className="h-44 bg-slate-200" />
                <div className="p-5 space-y-3">
                  <div className="h-3 bg-slate-200 rounded w-1/2" />
                  <div className="h-5 bg-slate-200 rounded w-3/4" />
                  <div className="h-4 bg-slate-200 rounded w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : spaces.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
            <p className="text-base font-medium text-slate-800">No ad spaces match your current filters.</p>
            <p className="text-sm text-slate-500 mt-1">Try clearing the keyword or increasing the maximum daily rate.</p>
            <button
              type="button"
              onClick={() => { setSearch(''); setCategoryId(''); setFormat(''); setMaxPrice(''); }}
              className="mt-4 px-4 py-2 text-sm font-medium text-slate-900 border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {spaces.map((space) => (
              <article
                key={space.id}
                className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
              >
                <div className="h-44 overflow-hidden bg-slate-100">
                  <MediaThumb
                    src={space.image_url}
                    alt={space.title}
                    mediaType={space.format === 'VIDEO' ? 'VIDEO' : 'BANNER'}
                    className="transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="p-5 flex flex-col flex-1">
                  <div className="text-xs text-slate-500 flex items-center gap-1.5 truncate">
                    <span>{space.category_name}</span>
                    <span aria-hidden="true">·</span>
                    <span>{space.format}</span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate">{space.dimensions}</span>
                  </div>
                  <h3 className="mt-2 font-display text-lg font-semibold text-slate-900 leading-snug">
                    {space.title}
                  </h3>
                  <div className="mt-1 text-xs text-slate-600 flex items-center gap-1.5">
                    <span className="font-medium text-slate-800">{space.platform_name}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-0.5 font-mono tabular-nums">
                      <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                      {Number(space.avg_rating || 0).toFixed(1)}
                    </span>
                  </div>
                  <p className="mt-3 text-sm text-slate-600 line-clamp-2 flex-1">
                    {space.description}
                  </p>
                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                    <div>
                      <div className="font-mono tabular-nums text-lg font-semibold text-slate-900">
                        {formatCurrency(space.daily_rate)}
                        <span className="text-xs font-sans font-normal text-slate-500"> / day</span>
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500">
                        Est. {formatCompactNumber(space.est_daily_impressions)} imp/day · CPM {formatCurrency(space.cpm_rate)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openSpaceDetail(space)}
                      className="px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                    >
                      View & Book
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* VERIFIED PUBLISHERS */}
      {!embedded && (
        <section id="publishers" className="max-w-[1280px] mx-auto px-6 py-12 border-t border-slate-200">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900">Verified Publishers</h2>
              <p className="text-sm text-slate-500 mt-1">
                Search media owners across web publications, mobile apps, and video networks.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={pubSearch}
                onChange={(e) => setPubSearch(e.target.value)}
                placeholder="Search publishers..."
                className="px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              />
              <select
                value={pubType}
                onChange={(e) => setPubType(e.target.value)}
                aria-label="Filter publisher type"
                className="px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
              >
                <option value="">All Platforms</option>
                <option value="WEBSITE">Website</option>
                <option value="MOBILE_APP">Mobile App</option>
                <option value="VIDEO_NETWORK">Video Network</option>
              </select>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500 font-medium">
                <tr>
                  <th className="py-3 px-4">Platform</th>
                  <th className="py-3 px-4">Channel</th>
                  <th className="py-3 px-4">Audience Summary</th>
                  <th className="py-3 px-4 text-right">Monthly Reach</th>
                  <th className="py-3 px-4 text-right">Slots</th>
                  <th className="py-3 px-4 text-right">From Rate</th>
                  <th className="py-3 px-4 text-right">Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {publishers.map((pub) => (
                  <tr key={pub.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-slate-900">{pub.platform_name}</div>
                      <div className="text-xs text-slate-500">{pub.organization_name}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {pub.platform_type.replace('_', ' ')}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs truncate">
                      {pub.audience_summary}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {formatCompactNumber(pub.monthly_visitors)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {pub.ad_space_count}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      {pub.min_daily_rate != null ? `${formatCurrency(pub.min_daily_rate)}/d` : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                      <span className="inline-flex items-center gap-1 justify-end">
                        <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                        {Number(pub.avg_rating || 0).toFixed(1)}
                        <span className="text-slate-400">({pub.review_count})</span>
                      </span>
                    </td>
                  </tr>
                ))}
                {publishers.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500 text-sm">
                      No publishers match your search.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* HOW IT WORKS */}
      {!embedded && (
        <section id="workflow" className="max-w-[1280px] mx-auto px-6 py-14 border-t border-slate-200">
          <h2 className="font-display text-2xl font-bold text-slate-900 mb-8">End-to-end booking workflow</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              { n: '01.', title: 'Discover inventory', text: 'Browse verified websites, mobile apps, and streaming networks with transparent daily rates and CPM estimates.' },
              { n: '02.', title: 'Upload & request', text: 'Attach a banner image or MP4 video creative, select campaign dates, and send a booking request to the publisher.' },
              { n: '03.', title: 'Approve & settle', text: 'Publishers review creative compliance and approve or decline. Approved slots convert into live campaigns on payment.' },
              { n: '04.', title: 'Measure & report', text: 'Track impressions, clicks, CTR, and net payouts daily with downloadable CSV reports and dispute resolution.' },
            ].map((step) => (
              <div key={step.n} className="border-t border-slate-300 pt-4">
                <div className="font-mono text-xs text-blue-800 font-medium">{step.n}</div>
                <h3 className="mt-2 font-display text-base font-semibold text-slate-900">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{step.text}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* QUIET FOOTER */}
      {!embedded && (
        <footer className="border-t border-slate-200 bg-white">
          <div className="max-w-[1280px] mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-slate-500">
            <div>
              <span className="font-display font-bold text-slate-900">Meridian</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>Digital Advertising & Publishing Marketplace</span>
            </div>
            <div className="flex flex-wrap items-center gap-6">
              <button type="button" onClick={handleExportJava} className="hover:text-slate-900 transition-colors inline-flex items-center gap-1">
                Download Spring Boot Maven Project
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
              <a href="#marketplace" className="hover:text-slate-900 transition-colors">Marketplace</a>
              <a href="#publishers" className="hover:text-slate-900 transition-colors">Publishers</a>
            </div>
          </div>
        </footer>
      )}

      {/* AD SPACE DETAIL & BOOKING MODAL */}
      {selectedSpace && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden my-8">
            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="md:col-span-5 bg-slate-50 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col">
                <div className="h-48 md:h-52">
                  <MediaThumb
                    src={selectedSpace.image_url}
                    alt={selectedSpace.title}
                    mediaType={selectedSpace.format === 'VIDEO' ? 'VIDEO' : 'BANNER'}
                  />
                </div>
                <div className="p-5 flex-1 flex flex-col gap-3 text-sm">
                  <div className="text-xs text-slate-500">
                    {selectedSpace.category_name} · {selectedSpace.format}
                  </div>
                  <h3 className="font-display text-lg font-bold text-slate-900 leading-snug">
                    {selectedSpace.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{selectedSpace.description}</p>
                  <div className="pt-3 border-t border-slate-200 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Publisher</span>
                      <span className="font-medium text-slate-900">{selectedSpace.platform_name}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Dimensions</span>
                      <span className="font-mono text-slate-900">{selectedSpace.dimensions}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Daily Rate</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {formatCurrency(selectedSpace.daily_rate)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Est. Daily Reach</span>
                      <span className="font-mono tabular-nums text-slate-900">
                        {formatCompactNumber(selectedSpace.est_daily_impressions)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Available</span>
                      <span className="font-mono text-slate-700">
                        {selectedSpace.available_from} → {selectedSpace.available_to}
                      </span>
                    </div>
                  </div>
                  {spaceReviews.length > 0 && (
                    <div className="pt-3 border-t border-slate-200">
                      <div className="text-xs font-semibold text-slate-800 mb-2">Recent Advertiser Reviews</div>
                      <div className="space-y-2 max-h-32 overflow-y-auto">
                        {spaceReviews.map((rev) => (
                          <div key={rev.id} className="text-xs text-slate-600">
                            <span className="font-medium text-slate-900">{rev.advertiser_company}</span>
                            <span className="mx-1 text-slate-400">·</span>
                            <span className="font-mono text-amber-600">{rev.rating}/5</span>
                            <p className="text-slate-500 mt-0.5">{rev.comment}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="md:col-span-7 p-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <h4 className="font-display text-base font-semibold text-slate-900">Request Campaign Booking</h4>
                    <p className="text-xs text-slate-500 mt-0.5">Select dates and attach your banner or video creative.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedSpace(null)}
                    aria-label="Close booking dialog"
                    className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                {bookingError && (
                  <div className="mb-3 px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">
                    {bookingError}
                  </div>
                )}
                {bookingSuccess && (
                  <div className="mb-3 px-3 py-2.5 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
                    {bookingSuccess}
                  </div>
                )}

                {!user ? (
                  <div className="py-10 text-center space-y-4">
                    <p className="text-sm text-slate-600">Sign in as an Advertiser to upload creatives and submit booking requests.</p>
                    <div className="flex justify-center gap-3">
                      <button
                        type="button"
                        onClick={() => { setSelectedSpace(null); onOpenAuth('login'); }}
                        className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
                      >
                        Sign In to Book
                      </button>
                      <button
                        type="button"
                        onClick={() => { setSelectedSpace(null); onOpenAuth('register', 'ADVERTISER'); }}
                        className="px-4 py-2 text-sm font-medium text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50"
                      >
                        Register Advertiser
                      </button>
                    </div>
                  </div>
                ) : user.role !== 'ADVERTISER' ? (
                  <div className="py-10 text-center text-sm text-slate-600">
                    You are signed in as <span className="font-semibold text-slate-900">{user.role}</span>. Switch to an Advertiser account to book ad inventory.
                  </div>
                ) : (
                  <form onSubmit={handleBookingSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">Start Date</label>
                        <input
                          type="date"
                          required
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-700"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-600 mb-1">End Date</label>
                        <input
                          type="date"
                          required
                          value={endDate}
                          onChange={(e) => setEndDate(e.target.value)}
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-blue-700"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-xs font-medium text-slate-600">Advertisement Creative</label>
                        <button
                          type="button"
                          onClick={() => setShowQuickUpload((v) => !v)}
                          className="text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1"
                        >
                          <Upload className="w-3 h-3" />
                          {showQuickUpload ? 'Choose Existing' : 'Upload New'}
                        </button>
                      </div>

                      {!showQuickUpload ? (
                        <select
                          value={selectedAdId}
                          onChange={(e) => setSelectedAdId(e.target.value)}
                          required
                          className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
                        >
                          <option value="">Select an advertisement...</option>
                          {myAds.map((ad) => (
                            <option key={ad.id} value={ad.id}>
                              {ad.title} ({ad.media_type})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2.5">
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              value={newAdTitle}
                              onChange={(e) => setNewAdTitle(e.target.value)}
                              placeholder="Creative title"
                              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                            />
                            <select
                              value={newAdType}
                              onChange={(e) => setNewAdType(e.target.value as 'BANNER' | 'VIDEO')}
                              className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                            >
                              <option value="BANNER">Banner Image</option>
                              <option value="VIDEO">Video (MP4/WebM)</option>
                            </select>
                          </div>
                          <input
                            type="url"
                            value={newAdTarget}
                            onChange={(e) => setNewAdTarget(e.target.value)}
                            placeholder="https://your-landing-page.example"
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                          />
                          <input
                            value={newAdHeadline}
                            onChange={(e) => setNewAdHeadline(e.target.value)}
                            placeholder="Short headline (optional)"
                            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md"
                          />
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm"
                            onChange={(e) => setNewAdFile(e.target.files?.[0] || null)}
                            className="w-full text-xs text-slate-600"
                          />
                          <button
                            type="button"
                            onClick={handleQuickAdUpload}
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-800 rounded-md hover:bg-blue-700"
                          >
                            Upload & Attach Creative
                          </button>
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">Notes for Publisher</label>
                      <textarea
                        rows={2}
                        value={bookingNotes}
                        onChange={(e) => setBookingNotes(e.target.value)}
                        placeholder="Share targeting goals or creative specifications..."
                        className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                      />
                    </div>

                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs space-y-1">
                      <div className="flex justify-between text-slate-600">
                        <span>Campaign duration</span>
                        <span className="font-mono tabular-nums">{bookingDays} days × {formatCurrency(selectedSpace.daily_rate)}</span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Estimated total impressions</span>
                        <span className="font-mono tabular-nums">{formatCompactNumber(selectedSpace.est_daily_impressions * bookingDays)}</span>
                      </div>
                      <div className="flex justify-between font-semibold text-sm text-slate-900 pt-1.5 border-t border-slate-200">
                        <span>Total Booking Amount</span>
                        <span className="font-mono tabular-nums">{formatCurrency(estTotal)}</span>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submittingBooking || bookingDays < 1}
                      className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors"
                    >
                      {submittingBooking ? 'Submitting...' : 'Submit Booking Request'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
