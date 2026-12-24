import React, { useState } from 'react';
import { X } from 'lucide-react';
import { apiRequest, setAuthToken } from '../api.ts';
import type { AuthUser } from '../types.ts';

interface AuthModalProps {
  initialMode?: 'login' | 'register';
  defaultRole?: 'ADVERTISER' | 'PUBLISHER';
  onClose: () => void;
  onSuccess: (user: AuthUser) => void;
}

const SAMPLE_ACCOUNTS = [
  { label: 'Advertiser', name: 'Northstar Robotics', email: 'advertiser@northstar.io', pass: 'Advertiser@2026' },
  { label: 'Publisher', name: 'Tech Chronicle', email: 'publisher@techchronicle.com', pass: 'Publisher@2026' },
  { label: 'Admin', name: 'Platform Desk', email: 'admin@meridianads.com', pass: 'Admin@2026' },
];

export function AuthModal({
  initialMode = 'login',
  defaultRole = 'ADVERTISER',
  onClose,
  onSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [role, setRole] = useState<'ADVERTISER' | 'PUBLISHER'>(defaultRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [platformName, setPlatformName] = useState('');
  const [platformType, setPlatformType] = useState<'WEBSITE' | 'MOBILE_APP' | 'VIDEO_NETWORK'>('WEBSITE');
  const [website, setWebsite] = useState('');
  const [industry, setIndustry] = useState('Technology & SaaS');
  const [monthlyVisitors, setMonthlyVisitors] = useState('120000');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        setAuthToken(res.token);
        onSuccess(res.user);
      } else {
        const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify({
            email,
            password,
            full_name: fullName,
            role,
            phone,
            company_name: companyName,
            platform_name: platformName || companyName,
            platform_type: platformType,
            website,
            industry,
            monthly_visitors: Number(monthlyVisitors || 0),
          }),
        });
        setAuthToken(res.token);
        onSuccess(res.user);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleQuickSignIn(sampleEmail: string, samplePass: string) {
    setError('');
    setEmail(sampleEmail);
    setPassword(samplePass);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: sampleEmail, password: samplePass }),
      });
      setAuthToken(res.token);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-dialog-title"
    >
      <div className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-lg p-6 sm:p-8 my-8">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div>
            <h2 id="auth-dialog-title" className="text-xl font-semibold text-slate-900">
              {mode === 'login' ? 'Sign in to Meridian' : 'Create your account'}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              {mode === 'login'
                ? 'Access your Advertiser, Publisher, or Administrator workspace.'
                : 'Join as an Advertiser booking placements or a Publisher listing inventory.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-6">
          <button
            type="button"
            onClick={() => { setMode('login'); setError(''); }}
            className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setError(''); }}
            className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
              mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="mb-4 px-3.5 py-2.5 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1.5">Account Role</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['ADVERTISER', 'PUBLISHER'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRole(r)}
                      className={`py-2 px-3 text-sm font-medium rounded-lg border transition-colors ${
                        role === r
                          ? 'border-blue-700 bg-blue-50 text-blue-800'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {r === 'ADVERTISER' ? 'Advertiser' : 'Publisher'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Jordan Patel"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Phone</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (415) 555-0190"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    {role === 'ADVERTISER' ? 'Company Name' : 'Organization Name'}
                  </label>
                  <input
                    required
                    value={companyName}
                    onChange={(e) => setCompanyName(e.target.value)}
                    placeholder={role === 'ADVERTISER' ? 'Acme Systems' : 'Daily Chronicle Media'}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
                {role === 'ADVERTISER' ? (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Industry</label>
                    <input
                      value={industry}
                      onChange={(e) => setIndustry(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Platform Name</label>
                    <input
                      required
                      value={platformName}
                      onChange={(e) => setPlatformName(e.target.value)}
                      placeholder="Chronicle Web Portal"
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                    />
                  </div>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Website URL</label>
                  <input
                    type="url"
                    value={website}
                    onChange={(e) => setWebsite(e.target.value)}
                    placeholder="https://example.com"
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
                {role === 'PUBLISHER' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">Platform Type</label>
                    <select
                      value={platformType}
                      onChange={(e) => setPlatformType(e.target.value as 'WEBSITE' | 'MOBILE_APP' | 'VIDEO_NETWORK')}
                      className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-blue-700"
                    >
                      <option value="WEBSITE">Website</option>
                      <option value="MOBILE_APP">Mobile Application</option>
                      <option value="VIDEO_NETWORK">Video Network</option>
                    </select>
                  </div>
                )}
              </div>
              {role === 'PUBLISHER' && (
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Monthly Unique Visitors</label>
                  <input
                    type="number"
                    min={0}
                    value={monthlyVisitors}
                    onChange={(e) => setMonthlyVisitors(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-blue-700"
                  />
                </div>
              )}
            </>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Password</label>
            <input
              type="password"
              required
              minLength={mode === 'register' ? 8 : 1}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter password'}
              className="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-700"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            {submitting
              ? 'Processing...'
              : mode === 'login'
              ? 'Sign In'
              : 'Create Account'}
          </button>
        </form>

        {mode === 'login' && (
          <div className="mt-6 pt-5 border-t border-slate-200">
            <p className="text-xs font-medium text-slate-500 mb-2.5">Demo accounts (click Fill to type or Sign In directly)</p>
            <div className="space-y-2">
              {SAMPLE_ACCOUNTS.map((acct) => (
                <div
                  key={acct.email}
                  className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50/70"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-slate-900">
                      {acct.label} <span className="font-normal text-slate-500">· {acct.name}</span>
                    </div>
                    <div className="text-[11px] font-mono text-slate-600 mt-0.5 truncate">
                      {acct.email} <span className="text-slate-400">/</span> {acct.pass}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => {
                        setError('');
                        setEmail(acct.email);
                        setPassword(acct.pass);
                      }}
                      className="px-2.5 py-1.5 text-[11px] font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-100 whitespace-nowrap"
                    >
                      Fill
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleQuickSignIn(acct.email, acct.pass)}
                      className="px-2.5 py-1.5 text-[11px] font-semibold text-white bg-slate-900 rounded-md hover:bg-slate-800 whitespace-nowrap"
                    >
                      Sign In
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
