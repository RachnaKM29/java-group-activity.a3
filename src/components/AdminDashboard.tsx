import React, { useCallback, useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Layers,
  CalendarClock,
  CreditCard,
  Tags,
  MessageSquareWarning,
  BarChart3,
  Bell,
  FileDown,
  UserCircle,
} from 'lucide-react';
import { apiRequest, formatCurrency } from '../api.ts';
import type {
  AdSpace,
  AdminUserRow,
  AnalyticsSummary,
  AuthUser,
  Booking,
  Category,
  ComplaintItem,
  NotificationItem,
  PaymentRecord,
} from '../types.ts';
import { DashboardShell } from './DashboardShell.tsx';
import { AnalyticsView } from './AnalyticsView.tsx';
import { ComplaintsPanel, NotificationsPanel, ProfilePanel, ReportsPanel } from './SharedPanels.tsx';
import { StatusText } from './StatusText.tsx';

interface AdminDashboardProps {
  user: AuthUser;
  onGoHome: () => void;
  onLogout: () => void;
  onNameUpdate: (name: string) => void;
}

export function AdminDashboard({ user, onGoHome, onLogout, onNameUpdate }: AdminDashboardProps) {
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState({
    users: 0,
    pending_users: 0,
    advertisers: 0,
    publishers: 0,
    ad_spaces: 0,
    bookings: 0,
    open_complaints: 0,
    gross_volume: 0,
    platform_fees: 0,
    publisher_payouts: 0,
  });
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [spaces, setSpaces] = useState<AdSpace[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [complaints, setComplaints] = useState<ComplaintItem[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsSummary | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unread, setUnread] = useState(0);

  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catError, setCatError] = useState('');

  const refreshAll = useCallback(async () => {
    const [ovR, uR, sR, bR, pR, cR, cpR, anR, nR] = await Promise.all([
      apiRequest<typeof overview>('/api/admin/overview').catch(() => overview),
      apiRequest<{ users: AdminUserRow[] }>('/api/admin/users').catch(() => ({ users: [] })),
      apiRequest<{ ad_spaces: AdSpace[] }>('/api/ad-spaces?include_all=true').catch(() => ({ ad_spaces: [] })),
      apiRequest<{ bookings: Booking[] }>('/api/bookings').catch(() => ({ bookings: [] })),
      apiRequest<{ payments: PaymentRecord[] }>('/api/payments').catch(() => ({ payments: [] })),
      apiRequest<{ categories: Category[] }>('/api/categories').catch(() => ({ categories: [] })),
      apiRequest<{ complaints: ComplaintItem[] }>('/api/complaints').catch(() => ({ complaints: [] })),
      apiRequest<AnalyticsSummary>('/api/analytics/summary').catch(() => null),
      apiRequest<{ notifications: NotificationItem[]; unread_count: number }>('/api/notifications').catch(() => ({ notifications: [], unread_count: 0 })),
    ]);
    setOverview(ovR);
    setUsers(uR.users);
    setSpaces(sR.ad_spaces);
    setBookings(bR.bookings);
    setPayments(pR.payments);
    setCategories(cR.categories);
    setComplaints(cpR.complaints);
    setAnalytics(anR);
    setNotifications(nR.notifications);
    setUnread(nR.unread_count);
  }, []);

  useEffect(() => {
    void refreshAll();
  }, [refreshAll]);

  async function setUserStatus(id: number, status: 'ACTIVE' | 'SUSPENDED') {
    await apiRequest(`/api/admin/users/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await refreshAll();
  }

  async function toggleSpace(space: AdSpace) {
    await apiRequest(`/api/ad-spaces/${space.id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: space.status === 'AVAILABLE' ? 'PAUSED' : 'AVAILABLE' }),
    });
    await refreshAll();
  }

  async function addCategory(e: React.FormEvent) {
    e.preventDefault();
    setCatError('');
    try {
      await apiRequest('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name: catName, description: catDesc }),
      });
      setCatName('');
      setCatDesc('');
      await refreshAll();
    } catch (err) {
      setCatError(err instanceof Error ? err.message : 'Could not add category.');
    }
  }

  async function toggleCategory(c: Category) {
    await apiRequest(`/api/admin/categories/${c.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ active: !c.active }),
    });
    await refreshAll();
  }

  const navItems = [
    { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'users', label: 'Users & Approvals', icon: <Users className="w-4 h-4" />, badge: overview.pending_users || undefined },
    { id: 'spaces', label: 'Ad Spaces', icon: <Layers className="w-4 h-4" /> },
    { id: 'bookings', label: 'Bookings', icon: <CalendarClock className="w-4 h-4" /> },
    { id: 'payments', label: 'Payments', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'categories', label: 'Categories', icon: <Tags className="w-4 h-4" /> },
    { id: 'complaints', label: 'Complaints', icon: <MessageSquareWarning className="w-4 h-4" />, badge: overview.open_complaints || undefined },
    { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'notifications', label: 'Notifications', icon: <Bell className="w-4 h-4" />, badge: unread || undefined },
    { id: 'reports', label: 'Reports & Java', icon: <FileDown className="w-4 h-4" /> },
    { id: 'profile', label: 'Profile', icon: <UserCircle className="w-4 h-4" /> },
  ];

  return (
    <DashboardShell
      user={user}
      roleTitle="Admin"
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      unreadCount={unread}
      onGoHome={onGoHome}
      onLogout={onLogout}
    >
      {tab === 'overview' && (
        <div className="space-y-6">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900">Platform Administration</h1>
            <p className="text-sm text-slate-500 mt-0.5">Oversee users, marketplace inventory, gross volume, platform fees, and disputes.</p>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            <div className="p-5">
              <div className="text-xs text-slate-500">Gross Transaction Volume</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
                {formatCurrency(overview.gross_volume)}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs text-slate-500">Platform Fees (10%)</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-blue-800">
                {formatCurrency(overview.platform_fees)}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs text-slate-500">Pending Approvals</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-amber-700">
                {overview.pending_users}
              </div>
            </div>
            <div className="p-5">
              <div className="text-xs text-slate-500">Open Complaints</div>
              <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-red-700">
                {overview.open_complaints}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Total Users</div>
              <div className="font-mono tabular-nums text-lg font-semibold mt-1">{overview.users}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Advertisers</div>
              <div className="font-mono tabular-nums text-lg font-semibold mt-1">{overview.advertisers}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Publishers</div>
              <div className="font-mono tabular-nums text-lg font-semibold mt-1">{overview.publishers}</div>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <div className="text-xs text-slate-500">Listed Ad Spaces</div>
              <div className="font-mono tabular-nums text-lg font-semibold mt-1">{overview.ad_spaces}</div>
            </div>
          </div>

          <AnalyticsView data={analytics} role="ADMIN" />
        </div>
      )}

      {tab === 'users' && (
        <div className="space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900">Users & Account Approvals</h2>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-4">Organization</th>
                  <th className="py-3 px-4">Role</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{u.full_name}</div>
                      <div className="text-xs text-slate-500">{u.email}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">{u.organization_name}</td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-600">{u.role}</td>
                    <td className="py-3 px-4"><StatusText status={u.status} /></td>
                    <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                      {u.role !== 'ADMIN' && u.status !== 'ACTIVE' && (
                        <button type="button" onClick={() => setUserStatus(u.id, 'ACTIVE')} className="px-2.5 py-1 text-xs font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800">
                          Approve
                        </button>
                      )}
                      {u.role !== 'ADMIN' && u.status === 'ACTIVE' && (
                        <button type="button" onClick={() => setUserStatus(u.id, 'SUSPENDED')} className="px-2.5 py-1 text-xs font-medium text-red-700 border border-red-200 rounded-md hover:bg-red-50">
                          Suspend
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'spaces' && (
        <div className="space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900">All Marketplace Ad Spaces</h2>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Ad Space</th>
                  <th className="py-3 px-4">Publisher</th>
                  <th className="py-3 px-4">Format</th>
                  <th className="py-3 px-4 text-right">Daily Rate</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {spaces.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{s.title}</div>
                      <div className="text-xs text-slate-500">{s.category_name} · {s.dimensions}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-700">{s.platform_name}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{s.format}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatCurrency(s.daily_rate)}</td>
                    <td className="py-3 px-4"><StatusText status={s.status} /></td>
                    <td className="py-3 px-4 text-right">
                      <button type="button" onClick={() => toggleSpace(s)} className="text-xs font-medium text-blue-700 hover:underline">
                        {s.status === 'AVAILABLE' ? 'Pause' : 'Restore'}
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
          <h2 className="font-display text-xl font-bold text-slate-900">All Platform Bookings</h2>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Advertiser</th>
                  <th className="py-3 px-4">Publisher & Slot</th>
                  <th className="py-3 px-4">Schedule</th>
                  <th className="py-3 px-4 text-right">Gross</th>
                  <th className="py-3 px-4 text-right">Fee</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">#{b.id}</td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-900">{b.advertiser_company}</td>
                    <td className="py-3 px-4">
                      <div className="text-xs font-medium text-slate-900">{b.space_title}</div>
                      <div className="text-[11px] text-slate-500">{b.publisher_platform}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">{b.start_date} → {b.end_date}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{formatCurrency(b.total_amount)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-800">{formatCurrency(b.platform_fee)}</td>
                    <td className="py-3 px-4"><StatusText status={b.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'payments' && (
        <div className="space-y-4">
          <h2 className="font-display text-xl font-bold text-slate-900">Platform Payments Ledger</h2>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Txn Ref</th>
                  <th className="py-3 px-4">Advertiser</th>
                  <th className="py-3 px-4">Publisher</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-right">Fee (10%)</th>
                  <th className="py-3 px-4 text-right">Payout</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-xs">{p.transaction_ref}</td>
                    <td className="py-3 px-4 text-xs text-slate-700">{p.advertiser_company}</td>
                    <td className="py-3 px-4 text-xs text-slate-700">{p.publisher_platform}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">{formatCurrency(p.amount)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-blue-800">{formatCurrency(p.platform_fee)}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">{formatCurrency(p.publisher_payout)}</td>
                    <td className="py-3 px-4"><StatusText status={p.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'categories' && (
        <div className="space-y-5">
          <h2 className="font-display text-xl font-bold text-slate-900">Categories Management</h2>
          <form onSubmit={addCategory} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row gap-3">
            <input required value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="New category name" className="px-3 py-2 text-sm border border-slate-200 rounded-lg sm:w-56" />
            <input value={catDesc} onChange={(e) => setCatDesc(e.target.value)} placeholder="Short description" className="px-3 py-2 text-sm border border-slate-200 rounded-lg flex-1" />
            <button type="submit" className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 whitespace-nowrap">
              Add Category
            </button>
          </form>
          {catError && <div className="text-xs text-red-700">{catError}</div>}
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4 text-right">Spaces</th>
                  <th className="py-3 px-4">State</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {categories.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-medium text-slate-900">{c.name}</td>
                    <td className="py-3 px-4 text-xs text-slate-600">{c.description}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{c.space_count ?? 0}</td>
                    <td className="py-3 px-4 text-xs font-medium">{c.active ? <span className="text-emerald-700">Active</span> : <span className="text-slate-500">Disabled</span>}</td>
                    <td className="py-3 px-4 text-right">
                      <button type="button" onClick={() => toggleCategory(c)} className="text-xs font-medium text-blue-700 hover:underline">
                        {c.active ? 'Disable' : 'Enable'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'complaints' && <ComplaintsPanel items={complaints} isAdmin onRefresh={() => void refreshAll()} />}
      {tab === 'analytics' && <AnalyticsView data={analytics} role="ADMIN" />}
      {tab === 'notifications' && <NotificationsPanel items={notifications} onRefresh={() => void refreshAll()} onNavigate={setTab} />}
      {tab === 'reports' && <ReportsPanel role="ADMIN" />}
      {tab === 'profile' && <ProfilePanel user={user} onProfileSaved={onNameUpdate} />}
    </DashboardShell>
  );
}
