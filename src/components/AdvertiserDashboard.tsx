import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Compass,
  Image as ImageIcon,
  CalendarClock,
  TrendingUp,
  CreditCard,
  BarChart3,
  MessageSquareWarning,
  Bell,
  FileDown,
  UserCircle,
  Trash2,
  X,
} from 'lucide-react';
import { apiRequest, formatCompactNumber, formatCurrency } from '../api.ts';
import type {
  Advertisement,
  AnalyticsSummary,
  AuthUser,
  Booking,
  Campaign,
  ComplaintItem,
  NotificationItem,
  PaymentRecord,
} from '../types.ts';
import { DashboardShell } from './DashboardShell.tsx';
import { MarketplaceView } from './MarketplaceView.tsx';
import { AnalyticsView } from './AnalyticsView.tsx';
import { ComplaintsPanel, NotificationsPanel, ProfilePanel, ReportsPanel } from './SharedPanels.tsx';
import { MediaThumb } from './MediaThumb.tsx';
import { StatusText } from './StatusText.tsx';

interface AdvertiserDashboardProps {
  user: AuthUser;
  onGoHome: () => void;
  onLogout: () => void;
  onNameUpdate: (name: string) => void;
}

export function AdvertiserDashboard({ user, onGoHome, onLogout, onNameUpdate }: AdvertiserDashboardProps) {
  const [tab, setTab] = useState('overview');
  const [ads, setAds] = useState<Advertisement[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);
  const [bookingFilter, setBookingFilter] = useState('');

  // Upload creative form
  const [title, setTitle] = useState('');
  const [mediaType, setMediaType] = useState<'BANNER' | 'VIDEO'>('BANNER');
  const [targetUrl, setTargetUrl] = useState('');
  const [headline, setHeadline] = useState('');
  const [cta, setCta] = useState('Learn More');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [uploadNotice, setUploadNotice] = useState('');
  const [uploadError, setUploadError] = useState('');
  const [uploading, setUploading] = useState(false);

  // Payment modal
  const [payBooking, setPayBooking] = useState<Booking | null>(null);
  const [payMethod, setPayMethod] = useState<'CARD' | 'BANK_TRANSFER' | 'CORPORATE_INVOICE'>('CARD');
  const [cardLast4, setCardLast4] = useState('4242');
  const [payBusy, setPayBusy] = useState(false);
  const [payError, setPayError] = useState('');

  // Review modal
  const [reviewBooking, setReviewBooking] = useState<Booking | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewMsg, setReviewMsg] = useState('');

  const refreshAll = useCallback(async () => {
    const [adsR, bkR, cmpR, payR, anR, nR, coR] = await Promise.all([
      apiRequest<{ advertisements: Advertisement[] }>('/api/advertisements').catch(() => ({ advertisements: [] })),
      apiRequest<{ bookings: Booking[] }>('/api/bookings').catch(() => ({ bookings: [] })),
      apiRequest<{ campaigns: Campaign[] }>('/api/campaigns').catch(() => ({ campaigns: [] })),
      apiRequest<{ payments: PaymentRecord[] }>('/api/payments').catch(() => ({ payments: [] })),
      apiRequest<AnalyticsSummary>('/api/analytics/summary').catch(() => null),
      apiRequest<{ notifications: NotificationItem[]; unread_count: number }>('/api/notifications').catch(() => ({ notifications: [], unread_count: 0 })),
      apiRequest<{ complaints: ComplaintItem[] }>('/api/complaints').catch(() => ({ complaints: [] })),
    ]);
    setAds(adsR.advertisements);
    setBookings(bkR.bookings);
    setCampaigns(cmpR.campaigns);
    setPayments(payR.payments);
    setAnalytics(anR);
    setNotifications(nR.notifications);
    setUnread(nR.unread_count);
    setComplaints(coR.complaints);
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  async function handleUploadAd(e: React.FormEvent) {
    e.preventDefault();
    setUploadError('');
    setUploadNotice('');
    if (!mediaFile) {
      setUploadError('Select a PNG, JPG, WEBP, GIF, MP4, or WEBM file to upload.');
      return;
    }
    const form = new FormData();
    form.append('title', title);
    form.append('media_type', mediaType);
    form.append('target_url', targetUrl);
    form.append('headline', headline);
    form.append('call_to_action', cta);
    form.append('media_file', mediaFile);
    setUploading(true);
    try {
      await apiRequest('/api/advertisements', { method: 'POST', body: form });
      setTitle('');
      setTargetUrl('');
      setHeadline('');
      setMediaFile(null);
      setUploadNotice('Creative uploaded and added to your library.');
      await refreshAll();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDeleteAd(id: number) {
    setUploadError('');
    try {
      await apiRequest(`/api/advertisements/${id}`, { method: 'DELETE' });
      await refreshAll();
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not delete creative.');
    }
  }

  async function handlePaySubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!payBooking) return;
    setPayBusy(true);
    setPayError('');
    try {
      await apiRequest(`/api/bookings/${payBooking.id}/pay`, {
        method: 'POST',
        body: JSON.stringify({ payment_method: payMethod, card_last4: cardLast4.slice(-4) }),
      });
      setPayBooking(null);
      await refreshAll();
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Payment failed.');
    } finally {
      setPayBusy(false);
    }
  }

  async function handleReviewSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reviewBooking) return;
    setReviewMsg('');
    try {
      await apiRequest('/api/reviews', {
        method: 'POST',
        body: JSON.stringify({
          booking_id: reviewBooking.id,
          rating: reviewRating,
          comment: reviewComment,
        }),
      });
      setReviewBooking(null);
      setReviewComment('');
      setReviewRating(5);
      await refreshAll();
    } catch (err) {
      setReviewMsg(err instanceof Error ? err.message : 'Could not submit review.');
    }
  }

  const pendingPayments = bookings.filter((b) => b.status === 'APPROVED').length;
  const filteredBookings = bookingFilter ? bookings.filter((b) => b.status === bookingFilter) : bookings;

  const navItems = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'marketplace', label: 'Browse Ad Spaces', icon: <Compass className="w-4 h-4" /> },
    { id: 'ads', label: 'My Advertisements', icon: <ImageIcon className="w-4 h-4" />, badge: ads.length },
    { id: 'bookings', label: 'Bookings', icon: <CalendarClock className="w-4 h-4" />, badge: pendingPayments || undefined },
    { id: 'campaigns', label: 'Campaigns', icon: <TrendingUp className="w-4 h-4" /> },
    { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'payments', label: 'Payments', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'complaints', label: 'Support', icon: <MessageSquareWarning className="w-4 h-4" /> },
    { id: 'notifications', label: 'Notifications', icon: <Bell className="w-4 h-4" />, badge: unread || undefined },
    { id: 'reports', label: 'Reports & Java', icon: <FileDown className="w-4 h-4" /> },
    { id: 'profile', label: 'Profile', icon: <UserCircle className="w-4 h-4" /> },
  ];

  return (
    <DashboardShell
      user={user}
      roleTitle="Advertiser"
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      unreadCount={unread}
      onGoHome={onGoHome}
      onLogout={onLogout}
      headerAction={
        <button
          type="button"
          onClick={() => setTab('marketplace')}
          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap"
        >
          Book Ad Space
        </button>
      }
    >
      {tab === 'overview' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">Advertiser Workspace</h1>
            <p className="text-sm text-slate-500 mt-0.5">Manage uploaded creatives, pending payments, and live campaign pacing.</p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="p-5">
              <div className="text-xs text-slate-500">Active Campaigns</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
                {campaigns.filter((c) => c.status === 'ACTIVE').length}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs text-slate-500">Awaiting Payment</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-blue-700">
                {pendingPayments}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs text-slate-500">Total Impressions</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
                {formatCompactNumber(analytics?.totals.impressions || 0)}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs text-slate-500">Total Paid Spend</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
                {formatCurrency(analytics?.totals.payment_total || 0)}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-slate-900">Recent Bookings</h2>
              <button type="button" onClick={() => setTab('bookings')} className="text-xs font-medium text-blue-700 hover:underline">
                View All
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Ad Space</th>
                    <th className="py-2.5 px-4">Dates</th>
                    <th className="py-2.5 px-4 text-right">Amount</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bookings.slice(0, 5).map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{b.space_title}</div>
                        <div className="text-xs text-slate-500">{b.publisher_platform}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                        {b.start_date} → {b.end_date}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                        {formatCurrency(b.total_amount)}
                      </td>
                      <td className="py-3 px-4"><StatusText status={b.status} /></td>
                      <td className="py-3 px-4 text-right">
                        {b.status === 'APPROVED' && (
                          <button
                            type="button"
                            onClick={() => { setPayBooking(b); setPayError(''); }}
                            className="px-3 py-1 text-xs font-semibold text-white bg-blue-800 rounded-md hover:bg-blue-700"
                          >
                            Pay Now
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {bookings.length === 0 && (
                    <tr><td colSpan={5} className="py-8 text-center text-slate-500 text-sm">No bookings yet. Browse ad spaces to launch your first campaign.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'marketplace' && (
        <MarketplaceView
          user={user}
          onOpenAuth={() => {}}
          onOpenDashboard={() => setTab('overview')}
          embedded
          onBookingCreated={() => void refreshAll()}
        />
      )}

      {tab === 'ads' && (
        <div className="space-y-6">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-900">My Advertisements</h2>
            <p className="text-sm text-slate-500 mt-0.5">Upload banner images (PNG/JPG/WEBP/GIF) or video spots (MP4/WebM) up to 15 MB.</p>
          </div>

          <form onSubmit={handleUploadAd} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <h3 className="font-display text-sm font-semibold text-slate-900">Upload New Creative</h3>
            {uploadError && <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">{uploadError}</div>}
            {uploadNotice && <div className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">{uploadNotice}</div>}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Creative title" className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              <select value={mediaType} onChange={(e) => setMediaType(e.target.value as 'BANNER' | 'VIDEO')} className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                <option value="BANNER">Banner Image</option>
                <option value="VIDEO">Video Advertisement</option>
              </select>
              <input required type="url" value={targetUrl} onChange={(e) => setTargetUrl(e.target.value)} placeholder="https://landing-page.example" className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="Headline copy (optional)" className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              <input value={cta} onChange={(e) => setCta(e.target.value)} placeholder="Call to action" className="px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              <input
                type="file"
                required
                accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm"
                onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
                className="text-xs text-slate-600 self-center"
              />
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={uploading} className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50">
                {uploading ? 'Uploading...' : 'Upload Advertisement'}
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {ads.map((ad) => (
              <div key={ad.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                <div className="h-40 bg-slate-100">
                  <MediaThumb src={ad.media_url} alt={ad.title} mediaType={ad.media_type} />
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <div className="text-xs text-slate-500">{ad.media_type} · {ad.call_to_action}</div>
                  <h4 className="font-semibold text-sm text-slate-900 mt-1">{ad.title}</h4>
                  <p className="text-xs text-slate-500 mt-1 truncate">{ad.target_url}</p>
                  <div className="mt-auto pt-3 flex items-center justify-between text-xs text-slate-500">
                    <span className="truncate max-w-[160px]">{ad.file_name || 'creative'}</span>
                    <button
                      type="button"
                      onClick={() => handleDeleteAd(ad.id)}
                      aria-label={`Delete ${ad.title}`}
                      className="text-red-600 hover:text-red-800 inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'bookings' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-slate-900">My Bookings</h2>
              <p className="text-sm text-slate-500 mt-0.5">Track publisher approval, settle approved slots, and leave publisher reviews.</p>
            </div>
            <select
              value={bookingFilter}
              onChange={(e) => setBookingFilter(e.target.value)}
              className="px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg"
            >
              <option value="">All Statuses</option>
              <option value="PENDING_APPROVAL">Pending Approval</option>
              <option value="APPROVED">Approved · Pay Due</option>
              <option value="ACTIVE">Active</option>
              <option value="COMPLETED">Completed</option>
              <option value="REJECTED">Rejected</option>
            </select>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Ad Space & Publisher</th>
                  <th className="py-3 px-4">Creative</th>
                  <th className="py-3 px-4">Schedule</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">#{b.id}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{b.space_title}</div>
                      <div className="text-xs text-slate-500">{b.publisher_platform}</div>
                      {b.publisher_note && <div className="text-[11px] text-slate-500 mt-0.5 italic">"{b.publisher_note}"</div>}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">{b.ad_title}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                      {b.start_date} → {b.end_date} ({b.days_count}d)
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 font-medium">
                      {formatCurrency(b.total_amount)}
                    </td>
                    <td className="py-3 px-4"><StatusText status={b.status} /></td>
                    <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                      {b.status === 'APPROVED' && (
                        <button
                          type="button"
                          onClick={() => { setPayBooking(b); setPayError(''); }}
                          className="px-3 py-1 text-xs font-semibold text-white bg-blue-800 rounded-md hover:bg-blue-700"
                        >
                          Complete Payment
                        </button>
                      )}
                      {['ACTIVE', 'COMPLETED', 'PAID'].includes(b.status) && (
                        <button
                          type="button"
                          onClick={() => { setReviewBooking(b); setReviewMsg(''); }}
                          className="px-2.5 py-1 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50"
                        >
                          Leave Review
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {filteredBookings.length === 0 && (
                  <tr><td colSpan={7} className="py-8 text-center text-slate-500 text-sm">No bookings match this filter.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'campaigns' && (
        <div className="space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900">Active & Scheduled Campaigns</h2>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Campaign</th>
                  <th className="py-3 px-4">Schedule</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Impressions</th>
                  <th className="py-3 px-4 text-right">Clicks</th>
                  <th className="py-3 px-4 text-right">CTR</th>
                  <th className="py-3 px-4 text-right">Budget</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {campaigns.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{c.name}</div>
                      <div className="text-xs text-slate-500">{c.publisher_platform} · {c.space_format}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">{c.start_date} → {c.end_date}</td>
                    <td className="py-3 px-4"><StatusText status={c.status} /></td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{c.total_impressions.toLocaleString()}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{c.total_clicks.toLocaleString()}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-800">{Number(c.ctr || 0).toFixed(2)}%</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">{formatCurrency(c.budget)}</td>
                  </tr>
                ))}
                {campaigns.length === 0 && (
                  <tr><td colSpan={7} className="py-8 text-center text-slate-500 text-sm">No campaigns scheduled yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'analytics' && <AnalyticsView data={analytics} role="ADVERTISER" />}

      {tab === 'payments' && (
        <div className="space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900">Payments & Receipts</h2>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Transaction Ref</th>
                  <th className="py-3 px-4">Placement</th>
                  <th className="py-3 px-4">Method</th>
                  <th className="py-3 px-4">Paid At</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs text-slate-900">{p.transaction_ref}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{p.space_title}</div>
                      <div className="text-xs text-slate-500">{p.publisher_platform}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{p.payment_method.replace('_', ' ')}{p.card_last4 ? ` ••${p.card_last4}` : ''}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{p.paid_at.slice(0, 16)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">{formatCurrency(p.amount)}</td>
                    <td className="py-3 px-4"><StatusText status={p.status} /></td>
                  </tr>
                ))}
                {payments.length === 0 && (
                  <tr><td colSpan={6} className="py-8 text-center text-slate-500 text-sm">No payment receipts yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'complaints' && <ComplaintsPanel items={complaints} isAdmin={false} onRefresh={() => void refreshAll()} />}
      {tab === 'notifications' && <NotificationsPanel items={notifications} onRefresh={() => void refreshAll()} onNavigate={setTab} />}
      {tab === 'reports' && <ReportsPanel role="ADVERTISER" />}
      {tab === 'profile' && <ProfilePanel user={user} onProfileSaved={onNameUpdate} />}

      {/* PAYMENT MODAL */}
      {payBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900">Complete Booking Payment</h3>
                <p className="text-xs text-slate-500 mt-0.5">{payBooking.space_title} · {payBooking.days_count} days</p>
              </div>
              <button type="button" onClick={() => setPayBooking(null)} className="text-slate-400 hover:text-slate-700"><X className="w-5 h-5" /></button>
            </div>
            {payError && <div className="mb-3 px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">{payError}</div>}
            <form onSubmit={handlePaySubmit} className="space-y-4">
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-sm flex justify-between font-semibold">
                <span>Amount Due</span>
                <span className="font-mono tabular-nums">{formatCurrency(payBooking.total_amount)}</span>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Payment Method</label>
                <select value={payMethod} onChange={(e) => setPayMethod(e.target.value as 'CARD' | 'BANK_TRANSFER' | 'CORPORATE_INVOICE')} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                  <option value="CARD">Corporate Card</option>
                  <option value="BANK_TRANSFER">Bank Transfer (ACH)</option>
                  <option value="CORPORATE_INVOICE">Corporate Invoice</option>
                </select>
              </div>
              {payMethod === 'CARD' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Card Last 4 Digits (Sandbox Checkout)</label>
                  <input value={cardLast4} maxLength={4} pattern="\d{4}" onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, ''))} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono" />
                </div>
              )}
              <button type="submit" disabled={payBusy} className="w-full py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50">
                {payBusy ? 'Processing...' : `Confirm Payment (${formatCurrency(payBooking.total_amount)})`}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* REVIEW MODAL */}
      {reviewBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900">Rate Publisher</h3>
                <p className="text-xs text-slate-500 mt-0.5">{reviewBooking.publisher_platform} · {reviewBooking.space_title}</p>
              </div>
              <button type="button" onClick={() => setReviewBooking(null)} className="text-slate-400 hover:text-slate-700"><X className="w-5 h-5" /></button>
            </div>
            {reviewMsg && <div className="mb-3 text-xs text-red-700">{reviewMsg}</div>}
            <form onSubmit={handleReviewSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Rating (1 to 5)</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setReviewRating(n)}
                      className={`flex-1 py-2 text-sm font-mono font-semibold rounded-lg border ${
                        reviewRating >= n ? 'border-amber-500 bg-amber-50 text-amber-800' : 'border-slate-200 text-slate-500'
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Comment</label>
                <textarea required rows={3} value={reviewComment} onChange={(e) => setReviewComment(e.target.value)} placeholder="Share placement quality and audience engagement..." className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              </div>
              <button type="submit" className="w-full py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800">
                Submit Review
              </button>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
