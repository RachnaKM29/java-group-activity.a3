import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Download } from 'lucide-react';
import { downloadAuthenticatedFile, formatCompactNumber, formatCurrency } from '../api.ts';
import type { AnalyticsSummary, UserRole } from '../types.ts';

interface AnalyticsViewProps {
  data: AnalyticsSummary | null;
  role: UserRole;
}

export function AnalyticsView({ data, role }: AnalyticsViewProps) {
  if (!data) {
    return (
      <div className="p-10 bg-white border border-slate-200 rounded-xl text-center text-sm text-slate-500">
        Loading analytics data...
      </div>
    );
  }

  const daily = data.daily.map((d) => ({
    ...d,
    label: d.metric_date.slice(5),
  }));

  async function exportCsv(type: 'campaigns' | 'revenue' | 'bookings') {
    await downloadAuthenticatedFile(`/api/reports/csv?type=${type}`, `meridian_${type}_report.csv`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-slate-900">Performance Analytics</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Daily impressions, clicks, click-through rate (CTR), and financial pacing across campaigns.
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportCsv('campaigns')}
          className="px-3.5 py-2 text-xs font-semibold text-slate-800 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap self-start sm:self-auto"
        >
          <Download className="w-3.5 h-3.5" />
          Download Campaign CSV
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <div className="text-xs text-slate-500">Total Impressions</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {formatCompactNumber(data.totals.impressions)}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500">Total Clicks</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {data.totals.clicks.toLocaleString()}
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500">Average CTR</div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {data.totals.ctr.toFixed(2)}%
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs text-slate-500">
            {role === 'ADVERTISER'
              ? 'Total Paid Spend'
              : role === 'PUBLISHER'
              ? 'Net Publisher Earnings'
              : 'Gross Platform Volume'}
          </div>
          <div className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            {formatCurrency(
              role === 'ADVERTISER'
                ? data.totals.payment_total
                : role === 'PUBLISHER'
                ? data.totals.publisher_earnings
                : data.totals.payment_total
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-4">Daily Impressions</h3>
          <div className="h-64">
            {daily.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No impression records yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={daily} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip />
                  <Area type="monotone" dataKey="impressions" stroke="#1E40AF" fill="#DBEAFE" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-4">Daily Clicks</h3>
          <div className="h-64">
            {daily.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">
                No click records yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={daily} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip />
                  <Bar dataKey="clicks" fill="#0F172A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-4">Daily CTR (%)</h3>
          <div className="h-60">
            {daily.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">No CTR history yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={daily} margin={{ top: 6, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} unit="%" />
                  <Tooltip />
                  <Area type="monotone" dataKey="ctr" stroke="#0F766E" fill="#CCFBF1" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-4">Booked Volume by Category</h3>
          <div className="h-60">
            {data.category_breakdown.length === 0 ? (
              <div className="h-full flex items-center justify-center text-sm text-slate-400">No category data yet.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.category_breakdown} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis type="category" dataKey="category" width={120} tick={{ fontSize: 11, fill: '#334155' }} />
                  <Tooltip />
                  <Bar dataKey="volume" fill="#1E40AF" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
