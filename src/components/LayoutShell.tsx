'use client';

import React, { useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import Navbar from './Navbar';
import Sidebar from './Sidebar';
import MobileNav from './MobileNav';
import QuickUPICollectModal from './QuickUPICollectModal';
import ToastContainer from './ToastContainer';
import Footer from './Footer';
import MaintenanceNoticeModal from './MaintenanceNoticeModal';
import MaintenanceOverlay from './MaintenanceOverlay';
import PaymentDetailsModal from './PaymentDetailsModal';
import AuthModal from './AuthModal';
import AuthGuard from './AuthGuard';
import BroadcastBanner from './BroadcastBanner';
import SupportChatWidget from './SupportChatWidget';
import AutoBackupGuardian from './AutoBackupGuardian';
import CustomerDriveUploadGuardian from './CustomerDriveUploadGuardian';
import OfflineSyncNotch from './OfflineSyncNotch';
import DarkModeSnowflakes from './DarkModeSnowflakes';
import LiquidCursorEffects from './LiquidCursorEffects';
import GlobalButtonLoader from './GlobalButtonLoader';
import { useApp } from '@/context/AppContext';

export default function LayoutShell({ children }: { children: React.ReactNode }) {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const pathname = usePathname();
  const router = useRouter();
  const { currentUser, settings, isOnline } = useApp();

  // Register Offline Service Worker so all visited/prefetched routes & JS chunks work offline
  React.useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch((err) => {
        console.warn('ServiceWorker registration skipped:', err);
      });
    }
  }, []);

  // Proactively prefetch all core sidebar routes when online so offline navigation never reloads to Dino page
  React.useEffect(() => {
    if (!currentUser?.id || !isOnline) return;
    const coreRoutes = [
      '/',
      '/khata',
      '/customers',
      '/upi-collection',
      '/invoices',
      '/notes-tasks',
      '/expenses',
      '/savings',
      '/inventory',
      '/reminders',
      '/documents',
      '/analytics',
      '/settings',
    ];
    const timer = setTimeout(() => {
      coreRoutes.forEach((route) => {
        try {
          router.prefetch(route);
        } catch {}
      });
    }, 800);
    return () => clearTimeout(timer);
  }, [currentUser?.id, isOnline, router]);

  // Dynamically update document title & favicon across entire website (including unauthenticated / landing)
  React.useEffect(() => {
    if (typeof document === 'undefined') return;

    const applyBrandMeta = (override?: any) => {
      let stored: any = null;
      try {
        const raw = localStorage.getItem('skp_global_branding');
        if (raw) stored = JSON.parse(raw);
      } catch {}

      const src = override || {};
      const siteName = (src.websiteName ?? settings.websiteName ?? stored?.websiteName ?? '').trim();
      const badge = (src.websiteBadgeText ?? settings.websiteBadgeText ?? stored?.websiteBadgeText ?? '').trim();
      const tagline = (src.websiteTagline ?? settings.websiteTagline ?? stored?.websiteTagline ?? '').trim();
      const targetFav = src.websiteFavicon || src.websiteLogo || settings.websiteFavicon || settings.websiteLogo || stored?.websiteFavicon || stored?.websiteLogo || '';

      const fullName = badge ? (siteName ? `${siteName} ${badge}` : badge) : siteName;
      if (fullName) {
        document.title = tagline ? `${fullName} - ${tagline}` : fullName;
      }

      if (targetFav) {
        let link: HTMLLinkElement | null = document.querySelector("link[rel*='icon']");
        if (!link) {
          link = document.createElement('link');
          link.rel = 'icon';
          document.head.appendChild(link);
        }
        link.href = targetFav;
      }
    };

    applyBrandMeta();
    const onBrandUpdated = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      applyBrandMeta(detail);
    };
    window.addEventListener('skp_branding_updated', onBrandUpdated);
    window.addEventListener('khatapro_branding_changed', onBrandUpdated);
    window.addEventListener('khatapro_branding_updated', onBrandUpdated);
    return () => {
      window.removeEventListener('skp_branding_updated', onBrandUpdated);
      window.removeEventListener('khatapro_branding_changed', onBrandUpdated);
      window.removeEventListener('khatapro_branding_updated', onBrandUpdated);
    };
  }, [settings.websiteName, settings.websiteBadgeText, settings.websiteTagline, settings.websiteFavicon, settings.websiteLogo]);

  const isPayRoute = pathname?.startsWith('/pay');
  const isLoginPage = pathname === '/login' || pathname === '/login/';
  const isHomeLanding = (pathname === '/' || pathname === '') && !currentUser;
  const isPublicInfoPage =
    pathname?.startsWith('/contact-us') ||
    pathname?.startsWith('/privacy-policy') ||
    pathname?.startsWith('/terms-and-conditions') ||
    pathname?.startsWith('/refund-and-cancellation');
  const isPublicRoute = isPayRoute || isLoginPage || isPublicInfoPage || isHomeLanding;

  if (isPublicRoute) {
    return (
      <div className="relative z-0 min-h-screen bg-slate-50 dark:bg-[#070B14] flex flex-col text-slate-900 dark:text-slate-100">
        <DarkModeSnowflakes />
        <main className="flex-1 min-w-0">
          {children}
        </main>
        <Footer />
        <ToastContainer />
        <MaintenanceNoticeModal />
        <MaintenanceOverlay />
        <PaymentDetailsModal />
        <AutoBackupGuardian />
        <CustomerDriveUploadGuardian />
      </div>
    );
  }

  return (
    <div className="relative z-0 min-h-screen flex flex-col bg-slate-50 dark:bg-[#0B0F19] print:bg-white print:min-h-0 print:block">
      <DarkModeSnowflakes />
      <LiquidCursorEffects />
      <GlobalButtonLoader />
      <AuthGuard>
        {currentUser && (
          <div className="sticky top-0 z-40 w-full print:hidden">
            <OfflineSyncNotch />
            <Navbar onToggleSidebar={() => setMobileSidebarOpen(prev => !prev)} />
          </div>
        )}

        <div className="flex-1 flex w-full print:block">
          {currentUser && (
            <div className="print:hidden shrink-0">
              <Sidebar
                isOpenMobile={mobileSidebarOpen}
                onCloseMobile={() => setMobileSidebarOpen(false)}
              />
            </div>
          )}

          <main className="flex-1 min-w-0 px-3 sm:px-6 lg:px-8 2xl:px-10 py-4 sm:py-6 pb-24 md:pb-12 overflow-x-hidden print:p-0 print:m-0 print:overflow-visible">
            <div className="print:hidden">
              <BroadcastBanner />
            </div>
            {children}
          </main>
        </div>

        <div className="print:hidden">
          {/* Footer is hidden for authenticated/logged-in users */}
          {currentUser && <MobileNav />}
          <QuickUPICollectModal />
          <PaymentDetailsModal />
          <MaintenanceNoticeModal />
          <MaintenanceOverlay />
          <AuthModal />
          <SupportChatWidget />
          <AutoBackupGuardian />
          <CustomerDriveUploadGuardian />
        </div>
      </AuthGuard>
      <div className="print:hidden">
        <ToastContainer />
      </div>
    </div>
  );
}
