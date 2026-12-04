'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bell, ChevronDown, CircleUserRound, LogOut, ShieldCheck, Store, Truck } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { getSupabaseAuthHeaders } from '../../lib/supabase/authHeaders';
import { supabaseBrowserClient } from '../../lib/supabase/client';
import { MarketplaceRole } from '../../types/database';

interface PendingSellerNotification {
  id: string;
  storeName: string;
  phone: string;
  address: string;
  createdAt: string;
}

interface AccountNavigation {
  email: string;
  roles: MarketplaceRole[];
  isAdmin?: boolean;
  pendingSellerCount?: number;
  pendingSellerNotifications?: PendingSellerNotification[];
  seller: {
    id: string;
    slug: string;
    name_en: string;
    verification_status: string;
    is_active: boolean;
  } | null;
  supplierAvailable: boolean;
  supplier: {
    id: string;
    business_name: string;
    verification_status: string;
    is_active: boolean;
  } | null;
}

type AccountState =
  | { status: 'loading' }
  | { status: 'guest' }
  | { status: 'error'; message: string; email?: string }
  | { status: 'authenticated'; account: AccountNavigation };

export function AccountMenu() {
  const router = useRouter();
  const { language, dir } = useLanguage();
  const locale = language === 'ckb' ? 'ku' : language;
  const isKu = locale === 'ku';
  const isAr = locale === 'ar';
  const [isOpen, setIsOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [state, setState] = useState<AccountState>({ status: 'loading' });
  const rootRef = useRef<HTMLDivElement>(null);

  const copy = {
    account: isKu ? 'هەژمار' : isAr ? 'الحساب' : 'Account',
    adminPanel: isKu ? 'پانێلی ئەدمین' : isAr ? 'لوحة الإدارة' : 'Admin Panel',
    notifications: isKu ? 'ئاگادارکردنەوەکان' : isAr ? 'الإشعارات' : 'Notifications',
    noPendingNotifs: isKu ? 'هیچ داواکارییەکی نوێی فرۆشگا نییە.' : isAr ? 'لا توجد طلبات متاجر جديدة.' : 'No new store applications.',
    pendingStoreTitle: isKu ? 'داواکاری نوێی فرۆشگا' : isAr ? 'طلب متجر جديد' : 'New store application',
    openAdminReview: isKu ? 'پێداچوونەوە لە پانێلی ئەدمین' : isAr ? 'مراجعة في لوحة الإدارة' : 'Review in Admin Panel',
    signIn: isKu ? 'چوونەژوورەوە' : isAr ? 'تسجيل الدخول' : 'Sign in',
    createAccount: isKu ? 'دروستکردنی هەژمار' : isAr ? 'إنشاء حساب' : 'Create account',
    becomeSeller: isKu ? 'بوون بە فرۆشیار' : isAr ? 'انضم كبائع' : 'Become a seller',
    becomeSupplier: isKu ? 'تۆمارکردنی بازرگانی' : isAr ? 'سجّل نشاطك التجاري' : 'Register a business',
    sellerDashboard: isKu ? 'داشبۆردی فرۆشیار' : isAr ? 'لوحة تحكم البائع' : 'Seller dashboard',
    supplierDashboard: isKu ? 'داشبۆردی دابینکەر' : isAr ? 'لوحة تحكم المورد' : 'Supplier dashboard',
    myStore: isKu ? 'فرۆشگاکەم' : isAr ? 'متجري' : 'My store',
    myProducts: isKu ? 'بەرهەمەکانم' : isAr ? 'منتجاتي' : 'My products',
    myOrders: isKu ? 'داواکارییەکانم' : isAr ? 'طلباتي' : 'My orders',
    sellerPlans: isKu ? 'پلانەکان' : isAr ? 'الخطط' : 'Seller plans',
    signOut: isKu ? 'چوونەدەرەوە' : isAr ? 'تسجيل الخروج' : 'Sign out',
    loading: isKu ? 'بارکردنی هەژمار...' : isAr ? 'جارٍ تحميل الحساب...' : 'Loading account...',
    permissionError: isKu
      ? 'زانیاری مۆڵەتەکان نەخوێندرایەوە.'
      : isAr
        ? 'تعذر تحميل صلاحيات الحساب.'
        : 'Could not load account permissions.',
    pending: isKu ? 'چاوەڕێی پێداچوونەوە' : isAr ? 'قيد المراجعة' : 'Pending review',
    rejected: isKu ? 'ڕەتکرایەوە' : isAr ? 'مرفوض' : 'Rejected',
    suspended: isKu ? 'وەستاندراوە' : isAr ? 'موقوف' : 'Suspended',
    approved: isKu ? 'پەسەندکراو' : isAr ? 'تمت الموافقة' : 'Approved',
    customer: isKu ? 'کڕیار' : isAr ? 'عميل' : 'Customer',
    seller: isKu ? 'فرۆشیار' : isAr ? 'بائع' : 'Seller',
    supplier: isKu ? 'دابینکەر' : isAr ? 'مورد' : 'Supplier',
    supplierUnavailable: isKu
      ? 'خزمەتگوزاری دابینکەر پێویستی بە ڕێکخستنی بنکەدراوە هەیە.'
      : isAr
        ? 'خدمات الموردين غير متاحة حتى إعداد قاعدة البيانات.'
        : 'Supplier services are unavailable until the database is configured.',
    retailer: isKu ? 'کڕیاری بازرگانی' : isAr ? 'مشتري تجاري' : 'Business buyer',
  };

  const localize = (path: string) => `/${locale}${path}`;
  const roleLabel = (role: MarketplaceRole) =>
    ({
      buyer: copy.customer,
      seller: copy.seller,
      supplier: copy.supplier,
      retailer: copy.retailer,
      admin: copy.adminPanel,
      super_admin: copy.adminPanel,
    })[role];

  function applicationStatus(status: string, isActive: boolean) {
    if (status === 'rejected') return copy.rejected;
    if (status === 'suspended') return copy.suspended;
    if (status === 'verified' && isActive) return copy.approved;
    return copy.pending;
  }

  useEffect(() => {
    if (!isOpen && !notifOpen) return;

    const closeOnOutsideClick = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
        setNotifOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
        setNotifOpen(false);
      }
    };

    document.addEventListener('mousedown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isOpen, notifOpen]);

  useEffect(() => {
    let mounted = true;

    async function loadAccount() {
      if (!supabaseBrowserClient) {
        if (mounted) setState({ status: 'guest' });
        return;
      }

      let email: string | undefined;
      try {
        const { data: sessionData, error: sessionError } =
          await supabaseBrowserClient.auth.getSession();
        if (sessionError) throw sessionError;
        if (!sessionData.session) {
          if (mounted) setState({ status: 'guest' });
          return;
        }
        email = sessionData.session.user.email;

        const response = await fetch('/api/account/navigation', {
          headers: await getSupabaseAuthHeaders(),
          cache: 'no-store',
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || copy.permissionError);
        if (mounted) setState({ status: 'authenticated', account: data as AccountNavigation });
      } catch (error) {
        if (mounted) {
          setState({
            status: 'error',
            message: error instanceof Error ? error.message : copy.permissionError,
            email,
          });
        }
      }
    }

    void loadAccount();
    const handleRefresh = () => void loadAccount();
    window.addEventListener('bazary-account-refresh', handleRefresh);
    const { data: authListener } = supabaseBrowserClient?.auth.onAuthStateChange(() => {
      window.setTimeout(() => void loadAccount(), 0);
    }) || { data: { subscription: null } };

    return () => {
      mounted = false;
      window.removeEventListener('bazary-account-refresh', handleRefresh);
      authListener.subscription?.unsubscribe();
    };
  }, [locale, copy.permissionError]);

  async function handleSignOut() {
    if (!supabaseBrowserClient) {
      setState({ status: 'error', message: copy.permissionError });
      return;
    }

    setIsSigningOut(true);
    const { error } = await supabaseBrowserClient.auth.signOut();
    setIsSigningOut(false);
    if (error) {
      setState({ status: 'error', message: error.message });
      return;
    }

    setIsOpen(false);
    setState({ status: 'guest' });
    router.replace(localize('/'));
  }

  const linkClass =
    'flex min-h-10 items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-neutral-700 transition hover:bg-[#FAF9F6] hover:text-neutral-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C5E00]';
  const isApprovedSeller =
    state.status === 'authenticated' &&
    state.account.seller?.verification_status === 'verified' &&
    state.account.seller.is_active;
  const isAdmin = state.status === 'authenticated' && Boolean(state.account.isAdmin);
  const pendingSellerCount =
    state.status === 'authenticated' ? state.account.pendingSellerCount || 0 : 0;
  const pendingSellerNotifications =
    state.status === 'authenticated' ? state.account.pendingSellerNotifications || [] : [];

  return (
    <div className="relative flex shrink-0 items-center gap-1.5" ref={rootRef} dir={dir}>
      {isAdmin && (
        <button
          type="button"
          aria-expanded={notifOpen}
          aria-label={copy.notifications}
          onClick={() => {
            setNotifOpen((open) => !open);
            setIsOpen(false);
          }}
          className="relative inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#EAE7DF] bg-white text-neutral-800 shadow-xs transition hover:border-[#D8D4C8] hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C5E00]"
        >
          <Bell className="h-4 w-4 text-[#8C5E00]" aria-hidden="true" />
          {pendingSellerCount > 0 && (
            <span className="absolute -end-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-black text-white">
              {pendingSellerCount}
            </span>
          )}
        </button>
      )}

      <button
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="true"
        aria-controls="account-menu-panel"
        onClick={() => {
          setIsOpen((open) => !open);
          setNotifOpen(false);
        }}
        className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-[#EAE7DF] bg-white px-3 text-sm font-semibold text-neutral-800 shadow-xs transition hover:border-[#D8D4C8] hover:bg-neutral-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C5E00]"
      >
        <CircleUserRound className="h-4 w-4 text-[#657A52]" aria-hidden="true" />
        <span className="hidden sm:inline">{copy.account}</span>
        <ChevronDown className={`h-3.5 w-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
      </button>

      {isAdmin && notifOpen && (
        <div
          className="absolute end-0 top-full z-50 mt-2 max-h-[min(75vh,28rem)] w-[min(22rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border border-[#EAE7DF] bg-white p-3 shadow-xl"
        >
          <div className="mb-2 flex items-center justify-between border-b border-[#EAE7DF] pb-2">
            <span className="text-sm font-bold text-neutral-900">{copy.notifications}</span>
            {pendingSellerCount > 0 && (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                {pendingSellerCount}
              </span>
            )}
          </div>
          {pendingSellerNotifications.length === 0 ? (
            <p className="py-4 text-center text-xs text-neutral-500">{copy.noPendingNotifs}</p>
          ) : (
            <div className="space-y-2">
              {pendingSellerNotifications.map((item) => (
                <Link
                  key={item.id}
                  href={localize('/admin')}
                  onClick={() => setNotifOpen(false)}
                  className="block rounded-xl border border-[#EAE7DF] bg-[#FAF9F6] p-2.5 transition hover:border-[#F4B942] hover:bg-[#FFF8E8]"
                >
                  <p className="text-xs font-bold text-[#8C5E00]">{copy.pendingStoreTitle}</p>
                  <p className="mt-0.5 text-sm font-bold text-neutral-900">{item.storeName}</p>
                  <p className="mt-0.5 text-[11px] text-neutral-500">
                    {[item.phone, item.address].filter(Boolean).join(' · ')}
                  </p>
                </Link>
              ))}
            </div>
          )}
          <Link
            href={localize('/admin')}
            onClick={() => setNotifOpen(false)}
            className="mt-3 flex min-h-9 items-center justify-center rounded-xl bg-[#F4B942] px-3 text-xs font-bold text-neutral-950 transition hover:bg-[#E2A732]"
          >
            {copy.openAdminReview}
          </Link>
        </div>
      )}

      {isOpen && (
        <div
          id="account-menu-panel"
          className="absolute end-0 top-full z-50 mt-2 max-h-[min(75vh,34rem)] w-[min(20rem,calc(100vw-1.5rem))] overflow-y-auto rounded-2xl border border-[#EAE7DF] bg-white p-2 shadow-xl"
        >
          {state.status === 'loading' ? (
            <p className="px-3 py-4 text-sm text-neutral-500" aria-live="polite">{copy.loading}</p>
          ) : state.status === 'error' ? (
            <div className="space-y-2 px-3 py-3">
              {state.email && <p className="truncate text-sm font-bold text-neutral-900">{state.email}</p>}
              <p className="text-sm text-red-700" role="alert">{state.message}</p>
              {state.email && (
                <button type="button" onClick={handleSignOut} className={`${linkClass} w-full`}>
                  <LogOut className="h-4 w-4" aria-hidden="true" />{copy.signOut}
                </button>
              )}
            </div>
          ) : state.status === 'guest' ? (
            <nav aria-label={copy.account} className="space-y-1">
              <Link href={localize('/login')} onClick={() => setIsOpen(false)} className={linkClass}>
                {copy.signIn}
              </Link>
              <Link
                href={localize('/register')}
                onClick={() => setIsOpen(false)}
                className="flex min-h-10 items-center justify-center rounded-lg bg-[#F4B942] px-3 py-2 text-sm font-bold text-neutral-950 transition hover:bg-[#E2A732] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8C5E00]"
              >
                {copy.createAccount}
              </Link>
              <div className="my-2 border-t border-[#EAE7DF]" />
              <Link href={localize('/register')} onClick={() => setIsOpen(false)} className={linkClass}>
                <Store className="h-4 w-4" aria-hidden="true" />{copy.becomeSeller}
              </Link>
              <Link href={localize('/register')} onClick={() => setIsOpen(false)} className={linkClass}>
                <Truck className="h-4 w-4" aria-hidden="true" />{copy.becomeSupplier}
              </Link>
            </nav>
          ) : (
            <nav aria-label={copy.account} className="space-y-1">
              <div className="px-3 py-2">
                <p className="truncate text-sm font-bold text-neutral-900">{state.account.email}</p>
                <p className="mt-1 text-xs text-neutral-500">
                  {state.account.roles.map(roleLabel).join(' · ')}
                </p>
              </div>
              <div className="border-t border-[#EAE7DF]" />

              {isAdmin && (
                <Link href={localize('/admin')} onClick={() => setIsOpen(false)} className={linkClass}>
                  <ShieldCheck className="h-4 w-4 text-[#8C5E00]" aria-hidden="true" />
                  {copy.adminPanel}
                  {pendingSellerCount > 0 && (
                    <span className="ms-auto rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-black text-white">
                      {pendingSellerCount}
                    </span>
                  )}
                </Link>
              )}

              {state.account.seller && (
                <>
                  <Link href={localize('/seller/dashboard')} onClick={() => setIsOpen(false)} className={linkClass}>
                    <Store className="h-4 w-4" aria-hidden="true" />
                    {copy.sellerDashboard}
                    <span className="ms-auto text-[11px] text-neutral-500">
                      {applicationStatus(state.account.seller.verification_status, state.account.seller.is_active)}
                    </span>
                  </Link>
                  {isApprovedSeller && (
                    <>
                      <Link href={localize(`/sellers/${encodeURIComponent(state.account.seller.slug)}`)} onClick={() => setIsOpen(false)} className={linkClass}>
                        {copy.myStore}
                      </Link>
                      <Link href={localize('/seller/dashboard?tab=products')} onClick={() => setIsOpen(false)} className={linkClass}>
                        {copy.myProducts}
                      </Link>
                      <Link href={localize('/seller/dashboard?tab=orders')} onClick={() => setIsOpen(false)} className={linkClass}>
                        {copy.myOrders}
                      </Link>
                      <Link href={localize('/seller/plans')} onClick={() => setIsOpen(false)} className={linkClass}>
                        {copy.sellerPlans}
                      </Link>
                    </>
                  )}
                </>
              )}

              {state.account.supplier && (
                <Link href={localize('/supplier/dashboard')} onClick={() => setIsOpen(false)} className={linkClass}>
                  <Truck className="h-4 w-4" aria-hidden="true" />
                  {copy.supplierDashboard}
                  <span className="ms-auto text-[11px] text-neutral-500">
                    {applicationStatus(state.account.supplier.verification_status, state.account.supplier.is_active)}
                  </span>
                </Link>
              )}
              {!state.account.supplierAvailable && (
                <p className="px-3 py-2 text-xs leading-5 text-amber-800" role="status">
                  {copy.supplierUnavailable}
                </p>
              )}

              {state.account.roles.includes('retailer') && (
                <Link href={localize('/b2b')} onClick={() => setIsOpen(false)} className={linkClass}>
                  {isKu ? 'بازاڕی بازرگانی' : isAr ? 'سوق الأعمال' : 'B2B Marketplace'}
                </Link>
              )}

              {!state.account.seller && (
                <Link href={localize('/seller/register')} onClick={() => setIsOpen(false)} className={linkClass}>
                  <Store className="h-4 w-4" aria-hidden="true" />{copy.becomeSeller}
                </Link>
              )}
              {!state.account.supplier && state.account.supplierAvailable && (
                <Link href={localize('/supplier/dashboard')} onClick={() => setIsOpen(false)} className={linkClass}>
                  <Truck className="h-4 w-4" aria-hidden="true" />{copy.becomeSupplier}
                </Link>
              )}

              <div className="my-1 border-t border-[#EAE7DF]" />
              <button
                type="button"
                disabled={isSigningOut}
                onClick={handleSignOut}
                className={`${linkClass} w-full disabled:cursor-wait disabled:opacity-60`}
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {isSigningOut ? copy.loading : copy.signOut}
              </button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
