import React, { useEffect, useState } from 'react';
import { Download, CheckCheck, FileArchive } from 'lucide-react';
import { apiRequest, downloadAuthenticatedFile } from '../api.ts';
import type { AuthUser, ComplaintItem, NotificationItem } from '../types.ts';
import { StatusText } from './StatusText.tsx';

export function NotificationsPanel({
  items,
  onRefresh,
  onNavigate,
}: {
  items: NotificationItem[];
  onRefresh: () => void;
  onNavigate: (section: string) => void;
}) {
  async function markAllRead() {
    await apiRequest('/api/notifications/read-all', { method: 'POST' });
    onRefresh();
  }
  async function markOne(item: NotificationItem) {
    if (!item.is_read) {
      await apiRequest(`/api/notifications/${item.id}/read`, { method: 'PATCH' });
      onRefresh();
    }
    if (item.link_section) onNavigate(item.link_section);
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Notifications</h2>
          <p className="text-sm text-slate-500 mt-0.5">Booking approvals, payment confirmations, campaign updates, and admin alerts.</p>
        </div>
        <button
          type="button"
          onClick={markAllRead}
          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5"
        >
          <CheckCheck className="w-3.5 h-3.5" />
          Mark All Read
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No notifications yet.</div>
        ) : (
          items.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => markOne(n)}
              className={`w-full text-left p-4 hover:bg-slate-50 transition-colors flex items-start justify-between gap-4 ${
                n.is_read ? 'opacity-75' : ''
              }`}
            >
              <div>
                <div className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <span>{n.title}</span>
                  {!n.is_read && <span className="text-[11px] font-medium text-blue-700">New</span>}
                </div>
                <p className="text-xs text-slate-600 mt-1">{n.message}</p>
              </div>
              <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap shrink-0">
                {n.created_at.slice(0, 16).replace('T', ' ')}
              </span>
            </button>
          ))
        )}
      </div>
    </div>
  );
}

export function ComplaintsPanel({
  items,
  isAdmin,
  onRefresh,
}: {
  items: ComplaintItem[];
  isAdmin: boolean;
  onRefresh: () => void;
}) {
  const [subject, setSubject] = useState('');
  const [category, setCategory] = useState('REPORTING');
  const [description, setDescription] = useState('');
  const [bookingId, setBookingId] = useState('');
  const [msg, setMsg] = useState('');
  const [resolutionDraft, setResolutionDraft] = useState<Record<number, string>>({});

  async function submitComplaint(e: React.FormEvent) {
    e.preventDefault();
    setMsg('');
    try {
      await apiRequest('/api/complaints', {
        method: 'POST',
        body: JSON.stringify({
          subject,
          category,
          description,
          booking_id: bookingId ? Number(bookingId) : null,
        }),
      });
      setSubject('');
      setDescription('');
      setBookingId('');
      setMsg('Complaint submitted to platform administrators.');
      onRefresh();
    } catch (err) {
      setMsg(err instanceof Error ? err.message : 'Could not submit complaint.');
    }
  }

  async function updateStatus(id: number, status: 'IN_REVIEW' | 'RESOLVED' | 'DISMISSED') {
    await apiRequest(`/api/admin/complaints/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        status,
        admin_resolution: resolutionDraft[id] || '',
      }),
    });
    onRefresh();
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900">
          {isAdmin ? 'Complaints & Disputes Queue' : 'Support & Disputes'}
        </h2>
        <p className="text-sm text-slate-500 mt-0.5">
          {isAdmin
            ? 'Review reported issues and issue formal resolution updates.'
            : 'Submit reporting, billing, or creative quality disputes to the platform team.'}
        </p>
      </div>

      {!isAdmin && (
        <form onSubmit={submitComplaint} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Issue subject"
              className="md:col-span-2 px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white"
            >
              <option value="REPORTING">Reporting Discrepancy</option>
              <option value="BILLING">Billing & Payments</option>
              <option value="CREATIVE">Creative Quality</option>
              <option value="CONDUCT">Account Conduct</option>
              <option value="GENERAL">General</option>
            </select>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <textarea
              required
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what happened (at least 10 characters)..."
              className="md:col-span-3 px-3 py-2 text-sm border border-slate-200 rounded-lg"
            />
            <input
              type="number"
              min={1}
              value={bookingId}
              onChange={(e) => setBookingId(e.target.value)}
              placeholder="Booking # (optional)"
              className="px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono h-fit"
            />
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-slate-600">{msg}</span>
            <button
              type="submit"
              className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800"
            >
              Submit Complaint
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
        {items.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No complaints recorded.</div>
        ) : (
          items.map((c) => (
            <div key={c.id} className="p-5 space-y-2.5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-xs text-slate-500">
                    {c.category}
                    {c.booking_id ? ` · Booking #${c.booking_id}` : ''}
                    {isAdmin ? ` · ${c.reporter_name} (${c.reporter_role})` : ''}
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 mt-0.5">{c.subject}</h3>
                </div>
                <StatusText status={c.status} />
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{c.description}</p>
              {c.admin_resolution && (
                <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  Resolution: {c.admin_resolution}
                </div>
              )}
              {isAdmin && c.status !== 'RESOLVED' && c.status !== 'DISMISSED' && (
                <div className="pt-2 flex flex-col sm:flex-row gap-2">
                  <input
                    value={resolutionDraft[c.id] || ''}
                    onChange={(e) => setResolutionDraft((p) => ({ ...p, [c.id]: e.target.value }))}
                    placeholder="Add admin resolution note..."
                    className="flex-1 px-3 py-1.5 text-xs border border-slate-200 rounded-lg"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => updateStatus(c.id, 'IN_REVIEW')}
                      className="px-3 py-1.5 text-xs font-medium text-amber-800 border border-amber-300 rounded-lg hover:bg-amber-50"
                    >
                      In Review
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStatus(c.id, 'RESOLVED')}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => updateStatus(c.id, 'DISMISSED')}
                      className="px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function ProfilePanel({ user, onProfileSaved }: { user: AuthUser; onProfileSaved: (name: string) => void }) {
  const [fullName, setFullName] = useState(user.full_name);
  const [phone, setPhone] = useState(user.phone || '');
  const [companyName, setCompanyName] = useState('');
  const [industry, setIndustry] = useState('');
  const [website, setWebsite] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [description, setDescription] = useState('');
  const [taxId, setTaxId] = useState('');
  const [orgName, setOrgName] = useState('');
  const [platformName, setPlatformName] = useState('');
  const [platformUrl, setPlatformUrl] = useState('');
  const [platformType, setPlatformType] = useState<'WEBSITE' | 'MOBILE_APP' | 'VIDEO_NETWORK'>('WEBSITE');
  const [monthlyVisitors, setMonthlyVisitors] = useState('0');
  const [audienceSummary, setAudienceSummary] = useState('');
  const [payoutAccount, setPayoutAccount] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    apiRequest<{ user: Record<string, unknown>; profile: Record<string, unknown> | null }>('/api/profile')
      .then((res) => {
        setFullName(String(res.user.full_name || ''));
        setPhone(String(res.user.phone || ''));
        if (user.role === 'ADVERTISER' && res.profile) {
          setCompanyName(String(res.profile.company_name || ''));
          setIndustry(String(res.profile.industry || ''));
          setWebsite(String(res.profile.website || ''));
          setBillingAddress(String(res.profile.billing_address || ''));
          setDescription(String(res.profile.description || ''));
          setTaxId(String(res.profile.tax_id || ''));
        } else if (user.role === 'PUBLISHER' && res.profile) {
          setOrgName(String(res.profile.organization_name || ''));
          setPlatformName(String(res.profile.platform_name || ''));
          setPlatformUrl(String(res.profile.platform_url || ''));
          setPlatformType((res.profile.platform_type as 'WEBSITE' | 'MOBILE_APP' | 'VIDEO_NETWORK') || 'WEBSITE');
          setMonthlyVisitors(String(res.profile.monthly_visitors || 0));
          setAudienceSummary(String(res.profile.audience_summary || ''));
          setPayoutAccount(String(res.profile.payout_account || ''));
        }
      })
      .catch(() => {});
  }, [user.role]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setNotice('');
    try {
      await apiRequest('/api/profile', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: fullName,
          phone,
          ...(user.role === 'ADVERTISER'
            ? { company_name: companyName, industry, website, billing_address: billingAddress, description, tax_id: taxId }
            : {}),
          ...(user.role === 'PUBLISHER'
            ? {
                organization_name: orgName,
                platform_name: platformName,
                platform_url: platformUrl,
                platform_type: platformType,
                monthly_visitors: Number(monthlyVisitors || 0),
                audience_summary: audienceSummary,
                payout_account: payoutAccount,
              }
            : {}),
        }),
      });
      setNotice('Profile saved.');
      onProfileSaved(fullName);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Save failed.');
    }
  }

  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900">Profile Settings</h2>
        <p className="text-sm text-slate-500 mt-0.5">Manage your contact, company, and platform details.</p>
      </div>
      <form onSubmit={save} className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Full Name</label>
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
          </div>
        </div>

        {user.role === 'ADVERTISER' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Company Name</label>
                <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Industry</label>
                <input value={industry} onChange={(e) => setIndustry(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Website</label>
                <input type="url" value={website} onChange={(e) => setWebsite(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Tax ID</label>
                <input value={taxId} onChange={(e) => setTaxId(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Billing Address</label>
              <input value={billingAddress} onChange={(e) => setBillingAddress(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Company Description</label>
              <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
            </div>
          </>
        )}

        {user.role === 'PUBLISHER' && (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Organization Name</label>
                <input value={orgName} onChange={(e) => setOrgName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Platform Name</label>
                <input value={platformName} onChange={(e) => setPlatformName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Platform Type</label>
                <select value={platformType} onChange={(e) => setPlatformType(e.target.value as 'WEBSITE' | 'MOBILE_APP' | 'VIDEO_NETWORK')} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white">
                  <option value="WEBSITE">Website</option>
                  <option value="MOBILE_APP">Mobile App</option>
                  <option value="VIDEO_NETWORK">Video Network</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Monthly Visitors</label>
                <input type="number" min={0} value={monthlyVisitors} onChange={(e) => setMonthlyVisitors(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums" />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Payout Account</label>
                <input value={payoutAccount} onChange={(e) => setPayoutAccount(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Platform URL</label>
              <input type="url" value={platformUrl} onChange={(e) => setPlatformUrl(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Audience Summary</label>
              <textarea rows={3} value={audienceSummary} onChange={(e) => setAudienceSummary(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg" />
            </div>
          </>
        )}

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-emerald-700 font-medium">{notice}</span>
          <button type="submit" className="px-4 py-2 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800">
            Save Changes
          </button>
        </div>
      </form>
    </div>
  );
}

export function ReportsPanel({ role }: { role: AuthUser['role'] }) {
  const [status, setStatus] = useState('');

  async function runDownload(url: string, filename: string) {
    setStatus('');
    try {
      await downloadAuthenticatedFile(url, filename);
      setStatus(`Downloaded ${filename}`);
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Download failed.');
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-bold text-slate-900">Reports & Project Export</h2>
        <p className="text-sm text-slate-500 mt-0.5">Export live CSV reports or download the companion Java Spring Boot Maven codebase.</p>
      </div>
      {status && <div className="text-xs font-medium text-emerald-700">{status}</div>}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">Bookings Report</h3>
            <p className="text-xs text-slate-500 mt-1">All booking requests, campaign dates, pricing breakdowns, and approval statuses.</p>
          </div>
          <button
            type="button"
            onClick={() => runDownload('/api/reports/csv?type=bookings', 'meridian_bookings_report.csv')}
            className="px-3.5 py-2 text-xs font-semibold text-slate-900 border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 self-start"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-900">Campaign Performance</h3>
            <p className="text-xs text-slate-500 mt-1">Impressions, clicks, click-through rate (CTR), and spend by active and completed campaign.</p>
          </div>
          <button
            type="button"
            onClick={() => runDownload('/api/reports/csv?type=campaigns', 'meridian_campaigns_report.csv')}
            className="px-3.5 py-2 text-xs font-semibold text-slate-900 border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 self-start"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
        </div>

        {(role === 'ADMIN' || role === 'PUBLISHER') && (
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
            <div>
              <h3 className="font-display text-base font-semibold text-slate-900">Revenue & Payouts</h3>
              <p className="text-xs text-slate-500 mt-1">Transaction references, gross booking totals, 10% platform fees, and net publisher payouts.</p>
            </div>
            <button
              type="button"
              onClick={() => runDownload('/api/reports/csv?type=revenue', 'meridian_revenue_report.csv')}
              className="px-3.5 py-2 text-xs font-semibold text-slate-900 border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 self-start"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        )}

        <div className="bg-slate-900 text-white rounded-xl p-5 flex flex-col justify-between gap-4 md:col-span-2 lg:col-span-3">
          <div>
            <h3 className="font-display text-base font-semibold">Java 17 / Spring Boot 3 Maven Project</h3>
            <p className="text-xs text-slate-300 mt-1 max-w-2xl">
              Download the complete MVC architecture starter package including pom.xml, MySQL 8 schema.sql (all 13 related tables), Spring Security BCrypt config, JPA entities, repositories, transactional BookingService, Thymeleaf + Bootstrap 5 views, and JUnit tests ready for IntelliJ IDEA or Eclipse.
            </p>
          </div>
          <button
            type="button"
            onClick={() => runDownload('/api/export/java-project', 'meridian-admarket-springboot.zip')}
            className="px-4 py-2 text-xs font-semibold text-slate-900 bg-white rounded-lg hover:bg-slate-100 inline-flex items-center gap-1.5 self-start"
          >
            <FileArchive className="w-4 h-4" />
            Download Spring Boot ZIP
          </button>
        </div>
      </div>
    </div>
  );
}
