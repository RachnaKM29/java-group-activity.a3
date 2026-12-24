import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Layers,
  Inbox,
  TrendingUp,
  Wallet,
  BarChart3,
  MessageSquareWarning,
  Bell,
  FileDown,
  UserCircle,
  Plus,
  X,
} from 'lucide-react';
import { apiRequest, formatCompactNumber, formatCurrency } from '../api.ts';
import type {
  AdSpace,
  AnalyticsSummary,
  AuthUser,
  Booking,
  Campaign,
  Category,
  ComplaintItem,
  NotificationItem,
  PaymentRecord,
} from '../types.ts';
import { DashboardShell } from './DashboardShell.tsx';
import { AnalyticsView } from './AnalyticsView.tsx';
import { ComplaintsPanel, NotificationsPanel, ProfilePanel, ReportsPanel } from './SharedPanels.tsx';
import { MediaThumb } from './MediaThumb.tsx';
import { StatusText } from './StatusText.tsx';

interface PublisherDashboardProps {
  user: AuthUser;
  onGoHome: () => void;
  onLogout: () => void;
  onNameUpdate: (name: string) => void;
}

export function PublisherDashboard({ user, onGoHome, onLogout, onNameUpdate }: PublisherDashboardProps) {
  const [tab, setTab] = useState('overview');
  const [spaces, setSpaces] = useState<AdSpace[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);
  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);

  // Create / Edit ad space modal
  const [showSpaceModal, setShowSpaceModal] = useState(false);
  const [editingSpace, setEditingSpace] = useState<AdSpace | null>(null);
  const [spTitle, setSpTitle] = useState('');
  const [spCategory, setSpCategory] = useState('');
  const [spFormat, setSpFormat] = useState<AdSpace['format']>('BANNER');
  const [spDims, setSpDims] = useState('728 × 90 px');
  const [spPlacement, setSpPlacement] = useState('Header banner, all article pages');
  const [spRate, setSpRate] = useState('250');
  const [spCpm, setSpCpm] = useState('15');
  const [spEstImp, setSpEstImp] = useState('15000');
  const [spFrom, setSpFrom] = useState('2026-12-25');
  const [spTo, setSpTo] = useState('2027-06-30');
  const [spDesc, setSpDesc] = useState('');
  const [spError, setSpError] = useState('');

  // Review booking modal
  const [reviewBooking, setReviewBooking] = useState<Booking | null>(null);
  const [publisherNote, setPublisherNote] = useState('');

  // Log metric modal
  const [metricCampaign, setMetricCampaign] = useState<Campaign | null>(null);
  const [metricDate, setMetricDate] = useState(new Date().toISOString().slice(0, 10));
  const [metricImp, setMetricImp] = useState('15000');
  const [metricClk, setMetricClk] = useState('380');
  const [metricSpend, setMetricSpend] = useState('320');
  const [metricMsg, setMetricMsg] = useState('');

  const refreshAll = useCallback(async () => {
    const [spR, catR, bkR, cmpR, payR, anR, nR, coR] = await Promise.all([
      apiRequest<{ ad_spaces: AdSpace[] }>('/api/publisher/ad-spaces').catch(() => ({ ad_spaces: [] })),
      apiRequest<{ categories: Category[] }>('/api/categories').catch(() => ({ categories: [] })),
      apiRequest<{ bookings: Booking[] }>('/api/bookings').catch(() => ({ bookings: [] })),
      apiRequest<{ campaigns: Campaign[] }>('/api/campaigns').catch(() => ({ campaigns: [] })),
      apiRequest<{ payments: PaymentRecord[] }>('/api/payments').catch(() => ({ payments: [] })),
      apiRequest<AnalyticsSummary>('/api/analytics/summary').catch(() => null),
      apiRequest<{ notifications: NotificationItem[]; unread_count: number }>('/api/notifications').catch(() => ({ notifications: [], unread_count: 0 })),
      apiRequest<{ complaints: ComplaintItem[] }>('/api/complaints').catch(() => ({ complaints: [] })),
    ]);
    setSpaces(spR.ad_spaces);
    setCategories(catR.categories);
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

  function openNewSpaceModal() {
    setEditingSpace(null);
    setSpTitle('');
    setSpCategory(categories[0] ? String(categories[0].id) : '');
    setSpFormat('BANNER');
    setSpDims('728 × 90 px');
    setSpPlacement('');
    setSpRate('250');
    setSpCpm('15');
    setSpEstImp('15000');
    setSpFrom('2026-12-25');
    setSpTo('2027-06-30');
    setSpDesc('');
    setSpError('');
    setShowSpaceModal(true);
  }

  function openEditSpaceModal(space: AdSpace) {
    setEditingSpace(space);
    setSpTitle(space.title);
    setSpCategory(String(space.category_id));
    setSpFormat(space.format);
    setSpDims(space.dimensions);
    setSpPlacement(space.placement);
    setSpRate(String(space.daily_rate));
    setSpCpm(String(space.cpm_rate));
    setSpEstImp(String(space.est_daily_impressions));
    setSpFrom(space.available_from);
    setSpTo(space.available_to);
    setSpDesc(space.description);
    setSpError('');
    setShowSpaceModal(true);
  }

  async function saveSpace(e: React.FormEvent) {
    e.preventDefault();
    setSpError('');
    const payload = {
      category_id: Number(spCategory),
      title: spTitle,
      format: spFormat,
      dimensions: spDims,
      placement: spPlacement,
      daily_rate: Number(spRate),
      cpm_rate: Number(spCpm),
      est_daily_impressions: Number(spEstImp),
      available_from: spFrom,
      available_to: spTo,
      description: spDesc,
    };
    try {
      if (editingSpace) {
        await apiRequest(`/api/ad-spaces/${editingSpace.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
      } else {
        await apiRequest('/api/ad-spaces', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
      }
      setShowSpaceModal(false);
      await refreshAll();
    } catch (err) {
      setSpError(err instanceof Error ? err.message : 'Could not save ad space.');
    }
  }

  async function toggleSpaceStatus(space: AdSpace) {
    const next = space.status === 'AVAILABLE' ? 'PAUSED' : 'AVAILABLE';
    await apiRequest(`/api/ad-spaces/${space.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: next }),
    });
    await refreshAll();
  }

  async function decideBooking(decision: 'APPROVE' | 'REJECT') {
    if (!reviewBooking) return;
    await apiRequest(`/api/bookings/${reviewBooking.id}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, publisher_note: publisherNote }),
    });
    setReviewBooking(null);
    setPublisherNote('');
    await refreshAll();
  }

  async function updateCampaignStatus(id: number, status: 'ACTIVE' | 'PAUSED' | 'COMPLETED') {
    await apiRequest(`/api/campaigns/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await refreshAll();
  }

  async function saveMetric(e: React.FormEvent) {
    e.preventDefault();
    if (!metricCampaign) return;
    setMetricMsg('');
    try {
      await apiRequest(`/api/campaigns/${metricCampaign.id}/record-metric`, {
        method: 'POST',
        body: JSON.stringify({
          metric_date: metricDate,
          impressions: Number(metricImp),
          clicks: Number(metricClk),
          spend: Number(metricSpend),
        }),
      });
      setMetricCampaign(null);
      await refreshAll();
    } catch (err) {
      setMetricMsg(err instanceof Error ? err.message : 'Failed to log metrics.');
    }
  }

  const pendingRequests = bookings.filter((b) => b.status === 'PENDING_APPROVAL').length;
  const navItems = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'spaces', label: 'Ad Spaces', icon: <Layers className="w-4 h-4" />, badge: spaces.length },
    { id: 'bookings', label: 'Booking Requests', icon: <Inbox className="w-4 h-4" />, badge: pendingRequests || undefined },
    { id: 'campaigns', label: 'Active Campaigns', icon: <TrendingUp className="w-4 h-4" /> },
    { id: 'earnings', label: 'Earnings', icon: <Wallet className="w-4 h-4" /> },
    { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'complaints', label: 'Support', icon: <MessageSquareWarning className="w-4 h-4" /> },
    { id: 'notifications', label: 'Notifications', icon: <Bell className="w-4 h-4" />, badge: unread || undefined },
    { id: 'reports', label: 'Reports & Java', icon: <FileDown className="w-4 h-4" /> },
    { id: 'profile', label: 'Profile', icon: <UserCircle className="w-4 h-4" /> },
  ];

  return (
    <DashboardShell
      user={user}
      roleTitle="Publisher"
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      unreadCount={unread}
      onGoHome={onGoHome}
      onLogout={onLogout}
      headerAction={
        <button
          type="button"
          onClick={openNewSpaceModal}
          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 inline-flex items-center gap-1 whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          New Ad Space
        </button>
      }
    >
      {tab === 'overview' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">Publisher Console</h1>
            <p className="text-sm text-slate-500 mt-0.5">Review advertiser creatives, manage slot pricing, and track net payouts.</p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="p-5">
              <div className="text-xs text-slate-500">Listed Ad Spaces</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">{spaces.length}</div>
            </div>
            <div className="p-5">
              <div className="text-xs text-slate-500">Pending Requests</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-amber-700">{pendingRequests}</div>
            </div>
            <div className="p-5">
              <div className="text-xs text-slate-500">Delivered Impressions</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
                {formatCompactNumber(analytics?.totals.impressions || 0)}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs text-slate-500">Net Earnings (90%)</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-emerald-700">
                {formatCurrency(analytics?.totals.publisher_earnings || 0)}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-slate-900">Incoming Booking Requests</h2>
              <button type="button" onClick={() => setTab('bookings')} className="text-xs font-medium text-blue-700 hover:underline">Manage All</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Advertiser</th>
                    <th className="py-2.5 px-4">Ad Space</th>
                    <th className="py-2.5 px-4 text-right">Net Payout</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {bookings.slice(0, 5).map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-medium text-slate-900">{b.advertiser_company}</td>
                      <td className="py-3 px-4 text-slate-600">{b.space_title}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">{formatCurrency(b.publisher_payout)}</td>
                      <td className="py-3 px-4"><StatusText status={b.status} /></td>
                      <td className="py-3 px-4 text-right">
                        {b.status === 'PENDING_APPROVAL' && (
                          <button
                            type="button"
                            onClick={() => { setReviewBooking(b); setPublisherNote(''); }}
                            className="px-3 py-1 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800"
                          >
                            Review
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                  {bookings.length === 0 && (
                    <tr><td colSpan={5} className="py-8 text-center text-slate-500 text-sm">No booking requests yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'spaces' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-slate-900">My Advertising Spaces</h2>
            <button type="button" onClick={openNewSpaceModal} className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800">
              Create Ad Space
            </button>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Slot Title</th>
                  <th className="py-3 px-4">Category & Format</th>
                  <th className="py-3 px-4">Dimensions</th>
                  <th className="py-3 px-4 text-right">Daily Rate</th>
                  <th className="py-3 px-4 text-right">Bookings</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {spaces.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{s.title}</div>
                      <div className="text-xs text-slate-500">{s.available_from} → {s.available_to}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">{s.category_name} · {s.format}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-700">{s.dimensions}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">{formatCurrency(s.daily_rate)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">{s.total_bookings ?? 0}</td>
                    <td className="py-3 px-4"><StatusText status={s.status} /></td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button type="button" onClick={() => openEditSpaceModal(s)} className="text-xs font-medium text-blue-700 hover:underline">Edit</button>
                      <button type="button" onClick={() => toggleSpaceStatus(s)} className="text-xs font-medium text-slate-600 hover:underline">
                        {s.status === 'AVAILABLE' ? 'Pause' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'bookings' && (
        <div className="space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900">Booking Requests & Approvals</h2>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Advertiser</th>
                  <th className="py-3 px-4">Ad Space</th>
                  <th className="py-3 px-4">Creative</th>
                  <th className="py-3 px-4">Dates</th>
                  <th className="py-3 px-4 text-right">Net Payout</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-medium text-slate-900">{b.advertiser_company}</td>
                    <td className="py-3 px-4 text-xs text-slate-700">{b.space_title}</td>
                    <td className="py-3 px-4 text-xs text-slate-700">{b.ad_title} ({b.ad_media_type})</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">{b.start_date} → {b.end_date}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">{formatCurrency(b.publisher_payout)}</td>
                    <td className="py-3 px-4"><StatusText status={b.status} /></td>
                    <td className="py-3 px-4 text-right">
                      {b.status === 'PENDING_APPROVAL' ? (
                        <button
                          type="button"
                          onClick={() => { setReviewBooking(b); setPublisherNote(''); }}
                          className="px-3 py-1 text-xs font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800"
                        >
                          Review Ad
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
                {bookings.length === 0 && (
                  <tr><td colSpan={7} className="py-8 text-center text-slate-500 text-sm">No booking requests yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'campaigns' && (
        <div className="space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900">Active Campaigns</h2>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Campaign</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Impressions</th>
                  <th className="py-3 px-4 text-right">Clicks</th>
                  <th className="py-3 px-4 text-right">CTR</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {campaigns.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{c.name}</div>
                      <div className="text-xs text-slate-500">{c.advertiser_company} · {c.start_date} → {c.end_date}</div>
                    </td>
                    <td className="py-3 px-4"><StatusText status={c.status} /></td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{c.total_impressions.toLocaleString()}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{c.total_clicks.toLocaleString()}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-800">{Number(c.ctr || 0).toFixed(2)}%</td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => { setMetricCampaign(c); setMetricMsg(''); }}
                        className="text-xs font-medium text-blue-700 hover:underline"
                      >
                        Log Metrics
                      </button>
                      {c.status === 'ACTIVE' && (
                        <button type="button" onClick={() => updateCampaignStatus(c.id, 'COMPLETED')} className="text-xs font-medium text-emerald-700 hover:underline">
                          Complete
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {campaigns.length === 0 && (
                  <tr><td colSpan={6} className="py-8 text-center text-slate-500 text-sm">No active campaigns yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'earnings' && (
        <div className="space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900">Earnings & Payouts</h2>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Transaction Ref</th>
                  <th className="py-3 px-4">Advertiser & Slot</th>
                  <th className="py-3 px-4 text-right">Gross</th>
                  <th className="py-3 px-4 text-right">Platform Fee (10%)</th>
                  <th className="py-3 px-4 text-right">Net Payout</th>
                  <th className="py-3 px-4">Paid At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs text-slate-900">{p.transaction_ref}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{p.space_title}</div>
                      <div className="text-xs text-slate-500">{p.advertiser_company}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatCurrency(p.amount)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">{formatCurrency(p.platform_fee)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">{formatCurrency(p.publisher_payout)}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600">{p.paid_at.slice(0, 16)}</td>
                  </tr>
                ))}
                {payments.length === 0 && (
                  <tr><td colSpan={6} className="py-8 text-center text-slate-500 text-sm">No payouts recorded yet.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'analytics' && <AnalyticsView data={analytics} role="PUBLISHER" />}
      {tab === 'complaints' && <ComplaintsPanel items={complaints} isAdmin={false} onRefresh={() => void refreshAll()} />}
      {tab === 'notifications' && <NotificationsPanel items={notifications} onRefresh={() => void refreshAll()} onNavigate={setTab} />}
      {tab === 'reports' && <ReportsPanel role="PUBLISHER" />}
      {tab === 'profile' && <ProfilePanel user={user} onProfileSaved={onNameUpdate} />}

      {/* CREATE / EDIT AD SPACE MODAL */}
      {showSpaceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl p-6 my-8">
            <div className="flex items-start justify-between mb-4">
              <h3 className="font-display text-lg font-semibold text-slate-900">
                {editingSpace ? 'Edit Ad Space' : 'Create New Ad Space'}
              </h3>
              <button type="button" onClick={() => setShowSpaceModal(false)} className="text-slate-400 hover:text-slate-700"><X className="w-5 h-5" /></button>
            </div>
            {spError && <div className="mb-3 px-3 py-2 text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg">{spError}</div>}
            <form onSubmit={saveSpace} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Slot Title</label>
                <input required value={spTitle} onChange={(e) => setSpTitle(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
                  <select required value={spCategory} onChange={(e) => setSpCategory(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                    {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Format</label>
                  <select value={spFormat} onChange={(e) => setSpFormat(e.target.value as AdSpace['format'])} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                    <option value="BANNER">Banner</option>
                    <option value="VIDEO">Video</option>
                    <option value="NATIVE">Native</option>
                    <option value="INTERSTITIAL">Interstitial</option>
                    <option value="SPONSORED">Sponsored</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Dimensions</label>
                  <input required value={spDims} onChange={(e) => setSpDims(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Placement</label>
                  <input required value={spPlacement} onChange={(e) => setSpPlacement(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Daily Rate ($)</label>
                  <input type="number" min={1} required value={spRate} onChange={(e) => setSpRate(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">CPM ($)</label>
                  <input type="number" min={1} step="0.5" value={spCpm} onChange={(e) => setSpCpm(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Est. Imp/day</label>
                  <input type="number" min={100} value={spEstImp} onChange={(e) => setSpEstImp(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Available From</label>
                  <input type="date" required value={spFrom} onChange={(e) => setSpFrom(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Available To</label>
                  <input type="date" required value={spTo} onChange={(e) => setSpTo(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Description</label>
                <textarea rows={2} value={spDesc} onChange={(e) => setSpDesc(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              </div>
              <button type="submit" className="w-full py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800">
                {editingSpace ? 'Save Changes' : 'Publish Ad Space'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* REVIEW BOOKING MODAL */}
      {reviewBooking && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
            <div className="h-44 bg-slate-100">
              <MediaThumb src={reviewBooking.ad_media_url} alt={reviewBooking.ad_title} mediaType={reviewBooking.ad_media_type} />
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="font-display text-lg font-semibold text-slate-900">{reviewBooking.ad_title}</h3>
                  <p className="text-xs text-slate-500">{reviewBooking.advertiser_company} · {reviewBooking.start_date} → {reviewBooking.end_date}</p>
                </div>
                <button type="button" onClick={() => setReviewBooking(null)} className="text-slate-400 hover:text-slate-700"><X className="w-5 h-5" /></button>
              </div>
              <div className="text-xs text-slate-600 space-y-1 bg-slate-50 border border-slate-200 rounded-lg p-3">
                <div><strong>Slot:</strong> {reviewBooking.space_title}</div>
                <div><strong>Destination:</strong> {reviewBooking.ad_target_url}</div>
                <div><strong>Net Publisher Payout:</strong> <span className="font-mono font-semibold text-emerald-700">{formatCurrency(reviewBooking.publisher_payout)}</span></div>
                {reviewBooking.notes && <div><strong>Advertiser Note:</strong> {reviewBooking.notes}</div>}
              </div>
              <textarea
                rows={2}
                value={publisherNote}
                onChange={(e) => setPublisherNote(e.target.value)}
                placeholder="Optional note regarding creative review or scheduling..."
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg"
              />
              <div className="grid grid-cols-2 gap-3">
                <button type="button" onClick={() => decideBooking('REJECT')} className="py-2 text-sm font-semibold text-red-700 border border-red-300 rounded-lg hover:bg-red-50">
                  Reject Request
                </button>
                <button type="button" onClick={() => decideBooking('APPROVE')} className="py-2 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800">
                  Approve Booking
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LOG CAMPAIGN METRIC MODAL */}
      {metricCampaign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="font-display text-base font-semibold text-slate-900">Record Daily Performance</h3>
                <p className="text-xs text-slate-500">{metricCampaign.name}</p>
              </div>
              <button type="button" onClick={() => setMetricCampaign(null)} className="text-slate-400 hover:text-slate-700"><X className="w-5 h-5" /></button>
            </div>
            {metricMsg && <div className="mb-3 text-xs text-red-700">{metricMsg}</div>}
            <form onSubmit={saveMetric} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Date</label>
                <input type="date" required value={metricDate} onChange={(e) => setMetricDate(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Impressions</label>
                  <input type="number" min={0} required value={metricImp} onChange={(e) => setMetricImp(e.target.value)} className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Clicks</label>
                  <input type="number" min={0} required value={metricClk} onChange={(e) => setMetricClk(e.target.value)} className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-lg font-mono" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Spend ($)</label>
                  <input type="number" min={0} step="0.01" required value={metricSpend} onChange={(e) => setMetricSpend(e.target.value)} className="w-full px-2.5 py-2 text-sm border border-slate-200 rounded-lg font-mono" />
                </div>
              </div>
              <button type="submit" className="w-full py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800">
                Save Daily Metrics
              </button>
            </form>
          </div>
        </div>
      )}
    </DashboardShell>
  );
}
