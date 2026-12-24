import { useState } from 'react';
import { apiRequest, setAuthToken } from './api.ts';
import type { AuthUser } from './types.ts';
import { MarketplaceView } from './components/MarketplaceView.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { AdvertiserDashboard } from './components/AdvertiserDashboard.tsx';
import { PublisherDashboard } from './components/PublisherDashboard.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [view, setView] = useState<'marketplace' | 'dashboard'>('marketplace');
  const [authModal, setAuthModal] = useState<{ open: boolean; mode: 'login' | 'register'; role: 'ADVERTISER' | 'PUBLISHER' }>({
    open: false,
    mode: 'login',
    role: 'ADVERTISER',
  });

  function openAuth(mode: 'login' | 'register' = 'login', role: 'ADVERTISER' | 'PUBLISHER' = 'ADVERTISER') {
    setAuthModal({ open: true, mode, role });
  }

  function handleAuthSuccess(loggedInUser: AuthUser) {
    setUser(loggedInUser);
    setAuthModal((prev) => ({ ...prev, open: false }));
    setView('dashboard');
  }

  async function handleLogout() {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // clear local memory session regardless
    }
    setAuthToken(null);
    setUser(null);
    setView('marketplace');
  }

  function handleNameUpdate(fullName: string) {
    setUser((prev) => (prev ? { ...prev, full_name: fullName } : prev));
  }

  return (
    <>
      {view === 'dashboard' && user ? (
        user.role === 'ADVERTISER' ? (
          <AdvertiserDashboard
            user={user}
            onGoHome={() => setView('marketplace')}
            onLogout={handleLogout}
            onNameUpdate={handleNameUpdate}
          />
        ) : user.role === 'PUBLISHER' ? (
          <PublisherDashboard
            user={user}
            onGoHome={() => setView('marketplace')}
            onLogout={handleLogout}
            onNameUpdate={handleNameUpdate}
          />
        ) : (
          <AdminDashboard
            user={user}
            onGoHome={() => setView('marketplace')}
            onLogout={handleLogout}
            onNameUpdate={handleNameUpdate}
          />
        )
      ) : (
        <MarketplaceView
          user={user}
          onOpenAuth={openAuth}
          onOpenDashboard={() => setView('dashboard')}
        />
      )}

      {authModal.open && (
        <AuthModal
          initialMode={authModal.mode}
          defaultRole={authModal.role}
          onClose={() => setAuthModal((prev) => ({ ...prev, open: false }))}
          onSuccess={handleAuthSuccess}
        />
      )}
    </>
  );
}
