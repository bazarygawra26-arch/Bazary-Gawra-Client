'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { getSupabaseAuthHeaders } from '../../../lib/supabase/authHeaders';
import { useLanguage } from '../../../context/LanguageContext';

type Lang = 'en' | 'ku' | 'ckb' | 'ar';
type Tab = 'applications' | 'products' | 'ai_stats';

interface SellerApplication {
  id: string;
  userId: string;
  applicantName?: string;
  applicantEmail?: string;
  storeName: string;
  storeAddress: string;
  storeDescription: string;
  phone: string;
  governorate: string;
  city: string;
  approvalStatus: 'pending' | 'approved' | 'rejected' | 'suspended';
  submittedAt: string;
}

interface PendingProduct {
  id: string;
  slug: string;
  name: string;
  sellerName: string;
  price: number;
  category: string;
  submittedAt: string;
}

interface AIStats {
  totalPrompts: number;
  successCount: number;
  errorCount: number;
  blockedCount: number;
  featureBreakdown: { feature: string; count: number }[];
  langBreakdown: { language: string; count: number }[];
}

export default function SuperAdminPanel({ lang }: { lang?: Lang }) {
  const { language } = useLanguage();
  const activeLang: Lang = lang || (language === 'ckb' ? 'ku' : language) || 'ku';
  const locale = activeLang === 'ckb' ? 'ku' : activeLang;
  const isKu = locale === 'ku';
  const isAr = locale === 'ar';
  const isRtl = isKu || isAr;

  const [tab, setTab] = useState<Tab>('applications');
  const [showAllStores, setShowAllStores] = useState(false);
  const [applications, setApplications] = useState<SellerApplication[]>([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [pendingProducts, setPendingProducts] = useState<PendingProduct[]>([]);
  const [aiStats, setAiStats] = useState<AIStats | null>(null);
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [rejectingId, setRejectingId] = useState<string | null>(null);

  const t = {
    title: isKu ? 'پانێلی ئەدمین' : isAr ? 'لوحة الإدارة' : 'Admin Panel',
    subtitle: isKu
      ? 'پێداچوونەوە و پەسەندکردنی داواکارییەکانی فرۆشگا و بەرهەمەکان'
      : isAr
        ? 'مراجعة واعتماد طلبات المتاجر والمنتجات'
        : 'Review and approve store applications and product listings',
    applications: isKu ? 'داواکاری فرۆشگاکان' : isAr ? 'طلبات المتاجر' : 'Store Applications',
    products: isKu ? 'پێداچوونەوەی بەرهەم' : isAr ? 'مراجعة المنتجات' : 'Product Moderation',
    aiStats: isKu ? 'ئامارەکانی AI' : isAr ? 'إحصائيات الذكاء الاصطناعي' : 'AI Stats',
    pendingOnly: isKu ? 'چاوەڕوانەکان' : isAr ? 'قيد الانتظار' : 'Pending',
    allStores: isKu ? 'هەموو فرۆشگاکان' : isAr ? 'جميع المتاجر' : 'All Stores',
    approve: isKu ? 'پەسەندکردن' : isAr ? 'موافقة' : 'Approve',
    reject: isKu ? 'ڕەتکردنەوە' : isAr ? 'رفض' : 'Reject',
    suspend: isKu ? 'ڕاگرتن' : isAr ? 'إيقاف' : 'Suspend',
    noItems: isKu ? 'هیچ داواکارییەکی چاوەڕوانکراو نییە.' : isAr ? 'لا توجد طلبات قيد الانتظار.' : 'No items found.',
    loading: isKu ? 'بارکردن…' : isAr ? 'جارٍ التحميل…' : 'Loading…',
    reason: isKu ? 'هۆکاری ڕەتکردنەوە' : isAr ? 'سبب الرفض' : 'Rejection reason',
    confirm: isKu ? 'پشتڕاستکردنەوەی ڕەتکردنەوە' : isAr ? 'تأكيد الرفض' : 'Confirm Rejection',
    cancel: isKu ? 'پاشگەزبوونەوە' : isAr ? 'إلغاء' : 'Cancel',
    applicant: isKu ? 'داواکار' : isAr ? 'مقدم الطلب' : 'Applicant',
    email: isKu ? 'ئیمەیڵ' : isAr ? 'البريد الإلكتروني' : 'Email',
    phone: isKu ? 'ژمارە' : isAr ? 'الهاتف' : 'Phone',
    location: isKu ? 'ناونیشان' : isAr ? 'العنوان' : 'Address',
    submitted: isKu ? 'بەروار' : isAr ? 'تاريخ التقديم' : 'Submitted',
    price: isKu ? 'نرخ' : isAr ? 'السعر' : 'Price',
    category: isKu ? 'بەش' : isAr ? 'الفئة' : 'Category',
    seller: isKu ? 'فرۆشیار' : isAr ? 'البائع' : 'Seller',
    totalPrompts: isKu ? 'کۆی داواکاری' : isAr ? 'إجمالي الطلبات' : 'Total Prompts',
    success: isKu ? 'سەرکەوتوو' : isAr ? 'ناجح' : 'Successful',
    errors: isKu ? 'هەڵەکان' : isAr ? 'الأخطاء' : 'Errors',
    blocked: isKu ? 'سنووری بەکارهێنان' : isAr ? 'تجاوز الحد' : 'Quota Exceeded',
    signInLink: isKu ? 'چوونەژوورەوە وەک ئەدمین' : isAr ? 'تسجيل الدخول كمسؤول' : 'Sign in as Admin',
    statusLabels: {
      pending: isKu ? 'چاوەڕوان' : isAr ? 'قيد المراجعة' : 'Pending',
      approved: isKu ? 'پەسەندکراو' : isAr ? 'معتمد' : 'Approved',
      rejected: isKu ? 'ڕەتکراوە' : isAr ? 'مرفوض' : 'Rejected',
      suspended: isKu ? 'ڕاگیراو' : isAr ? 'موقوف' : 'Suspended',
    },
  };

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    setAuthError('');
    try {
      const res = await fetch(
        `/api/admin/applications?type=seller&all=${showAllStores ? 'true' : 'false'}`,
        {
          headers: await getSupabaseAuthHeaders(),
          cache: 'no-store',
        }
      );
      const json = await res.json();
      if (res.status === 401 || res.status === 403) {
        setAuthError(json.error || 'Admin authorization required.');
        setApplications([]);
        return;
      }
      if (!res.ok) throw new Error(json.error || 'Failed to load applications.');
      setApplications(json.applications || []);
      setPendingCount(json.pendingCount ?? (json.applications || []).filter((a: SellerApplication) => a.approvalStatus === 'pending').length);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load applications.');
    } finally {
      setLoading(false);
    }
  }, [showAllStores]);

  const fetchPendingProducts = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    setAuthError('');
    try {
      const res = await fetch('/api/admin/products/moderation', {
        headers: await getSupabaseAuthHeaders(),
        cache: 'no-store',
      });
      const json = await res.json();
      if (res.status === 401 || res.status === 403) {
        setAuthError(json.error || 'Admin authorization required.');
        setPendingProducts([]);
        return;
      }
      if (!res.ok) throw new Error(json.error || 'Failed to load pending products.');
      setPendingProducts(json.products || []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load pending products.');
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchAiStats = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    setAuthError('');
    try {
      const res = await fetch('/api/admin/ai/stats', {
        headers: await getSupabaseAuthHeaders(),
        cache: 'no-store',
      });
      const json = await res.json();
      if (res.status === 401 || res.status === 403) {
        setAuthError(json.error || 'Admin authorization required.');
        setAiStats(null);
        return;
      }
      if (!res.ok) throw new Error(json.error || 'Failed to load AI stats.');
      setAiStats(json.stats || null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load AI stats.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (tab === 'applications') void fetchApplications();
    if (tab === 'products') void fetchPendingProducts();
    if (tab === 'ai_stats') void fetchAiStats();
  }, [tab, fetchApplications, fetchPendingProducts, fetchAiStats]);

  async function handleSellerAction(id: string, action: 'approve' | 'reject' | 'suspend', reason?: string) {
    setActionLoading(id + action);
    setSuccessMsg('');
    setErrorMsg('');
    try {
      const res = await fetch('/api/admin/applications', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(await getSupabaseAuthHeaders()),
        },
        body: JSON.stringify({ type: 'seller', targetId: id, action, reason, locale }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Action failed.');
      setSuccessMsg(json.message || 'Done.');
      setRejectingId(null);
      setRejectionReason('');
      window.dispatchEvent(new Event('bazary-account-refresh'));
      await fetchApplications();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Action failed.');
    } finally {
      setActionLoading(null);
    }
  }

  async function handleProductAction(id: string, action: 'approve' | 'reject' | 'suspend', reason?: string) {
    setActionLoading(id + action);
    setSuccessMsg('');
    setErrorMsg('');
    try {
      const res = await fetch('/api/admin/products/moderation', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...(await getSupabaseAuthHeaders()),
        },
        body: JSON.stringify({ productId: id, action, reason }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Action failed.');
      setSuccessMsg(json.message || 'Done.');
      setRejectingId(null);
      setRejectionReason('');
      await fetchPendingProducts();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Action failed.');
    } finally {
      setActionLoading(null);
    }
  }

  return (
    <div className="min-h-[70vh] bg-[#FAF9F6]" dir={isRtl ? 'rtl' : 'ltr'}>
      <div className="mx-auto max-w-6xl px-4 py-8">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#657A52] text-lg font-black text-white">
              BG
            </div>
            <div>
              <h1 className="text-2xl font-black text-neutral-950">{t.title}</h1>
              <p className="text-sm text-neutral-600">{t.subtitle}</p>
            </div>
          </div>
          {pendingCount > 0 && (
            <span className="inline-flex items-center gap-2 rounded-full border border-[#F4B942] bg-[#FFF8E8] px-4 py-1.5 text-xs font-bold text-[#8C5E00]">
              {pendingCount} {t.pendingOnly}
            </span>
          )}
        </div>

        {authError ? (
          <div className="rounded-2xl border border-amber-200 bg-white p-8 text-center shadow-xs">
            <p className="text-sm font-semibold text-amber-900">{authError}</p>
            <Link
              href={`/${locale}/login`}
              className="mt-4 inline-flex min-h-10 items-center rounded-xl bg-[#F4B942] px-5 text-sm font-bold text-neutral-950 hover:bg-[#E2A732]"
            >
              {t.signInLink}
            </Link>
          </div>
        ) : (
          <>
            {successMsg && (
              <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                {successMsg}
              </div>
            )}
            {errorMsg && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {errorMsg}
              </div>
            )}

            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[#EAE7DF]">
              <div className="flex gap-2">
                {(['applications', 'products', 'ai_stats'] as Tab[]).map((t_) => (
                  <button
                    key={t_}
                    type="button"
                    onClick={() => setTab(t_)}
                    className={`inline-flex items-center gap-2 rounded-t-xl px-4 py-2.5 text-sm font-bold transition-colors ${
                      tab === t_
                        ? 'bg-[#657A52] text-white'
                        : 'text-neutral-600 hover:bg-white hover:text-neutral-950'
                    }`}
                  >
                    <span>
                      {t_ === 'applications' ? t.applications : t_ === 'products' ? t.products : t.aiStats}
                    </span>
                    {t_ === 'applications' && pendingCount > 0 && (
                      <span className="rounded-full bg-red-600 px-2 py-0.5 text-[10px] font-black text-white">
                        {pendingCount}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {tab === 'applications' && (
                <div className="mb-2 flex gap-1 rounded-xl border border-[#EAE7DF] bg-white p-1">
                  <button
                    type="button"
                    onClick={() => setShowAllStores(false)}
                    className={`rounded-lg px-3 py-1 text-xs font-bold ${
                      !showAllStores ? 'bg-[#FFF5DD] text-[#8C5E00]' : 'text-neutral-600'
                    }`}
                  >
                    {t.pendingOnly}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAllStores(true)}
                    className={`rounded-lg px-3 py-1 text-xs font-bold ${
                      showAllStores ? 'bg-[#FFF5DD] text-[#8C5E00]' : 'text-neutral-600'
                    }`}
                  >
                    {t.allStores}
                  </button>
                </div>
              )}
            </div>

            {loading && (
              <div className="flex items-center gap-2 py-8 text-neutral-500">
                <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#657A52] border-t-transparent" />
                <span className="text-sm">{t.loading}</span>
              </div>
            )}

            {!loading && tab === 'applications' && (
              <div className="space-y-4">
                {applications.length === 0 && (
                  <div className="rounded-2xl border border-[#EAE7DF] bg-white py-12 text-center text-sm text-neutral-500">
                    {t.noItems}
                  </div>
                )}
                {applications.map((app) => (
                  <div key={app.id} className="rounded-2xl border border-[#EAE7DF] bg-white p-5 shadow-xs">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-lg font-black text-neutral-950">{app.storeName}</p>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                              app.approvalStatus === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : app.approvalStatus === 'rejected'
                                  ? 'bg-red-100 text-red-700'
                                  : app.approvalStatus === 'suspended'
                                    ? 'bg-amber-100 text-amber-800'
                                    : 'bg-[#FFF5DD] text-[#8C5E00]'
                            }`}
                          >
                            {t.statusLabels[app.approvalStatus]}
                          </span>
                        </div>
                        {app.applicantName && (
                          <p className="text-sm text-neutral-700">
                            {t.applicant}: <span className="font-semibold">{app.applicantName}</span>
                          </p>
                        )}
                        {app.applicantEmail && (
                          <p className="text-sm text-neutral-700">
                            {t.email}: <span className="font-mono text-xs">{app.applicantEmail}</span>
                          </p>
                        )}
                        <p className="text-sm text-neutral-600">
                          {t.phone}: <span className="font-mono" dir="ltr">{app.phone || '—'}</span>
                        </p>
                        <p className="text-sm text-neutral-600">
                          {t.location}: {app.storeAddress || [app.governorate, app.city].filter(Boolean).join(', ') || '—'}
                        </p>
                        {app.storeDescription && (
                          <p className="mt-1 text-xs leading-relaxed text-neutral-500">
                            {app.storeDescription}
                          </p>
                        )}
                        <p className="mt-1 text-xs text-neutral-400">
                          {t.submitted}: {new Date(app.submittedAt).toLocaleString()}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {app.approvalStatus !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleSellerAction(app.id, 'approve')}
                            disabled={actionLoading === app.id + 'approve'}
                            className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
                          >
                            {actionLoading === app.id + 'approve' ? '…' : t.approve}
                          </button>
                        )}
                        {app.approvalStatus !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => setRejectingId(app.id)}
                            className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-bold text-red-700 transition-colors hover:bg-red-100"
                          >
                            {t.reject}
                          </button>
                        )}
                        {app.approvalStatus === 'approved' && (
                          <button
                            type="button"
                            onClick={() => handleSellerAction(app.id, 'suspend')}
                            disabled={actionLoading === app.id + 'suspend'}
                            className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-bold text-amber-800 transition-colors hover:bg-amber-100 disabled:opacity-50"
                          >
                            {actionLoading === app.id + 'suspend' ? '…' : t.suspend}
                          </button>
                        )}
                      </div>
                    </div>

                    {rejectingId === app.id && (
                      <div className="mt-4 rounded-xl border border-red-100 bg-red-50 p-4">
                        <label className="mb-2 block text-sm font-semibold text-red-800">{t.reason}</label>
                        <textarea
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          rows={3}
                          className="w-full resize-none rounded-lg border border-red-200 bg-white p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-300"
                        />
                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleSellerAction(app.id, 'reject', rejectionReason)}
                            disabled={!rejectionReason.trim() || actionLoading === app.id + 'reject'}
                            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            {actionLoading === app.id + 'reject' ? '…' : t.confirm}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingId(null);
                              setRejectionReason('');
                            }}
                            className="rounded-lg px-4 py-2 text-sm font-semibold text-neutral-600 hover:bg-white"
                          >
                            {t.cancel}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {!loading && tab === 'products' && (
              <div className="space-y-4">
                {pendingProducts.length === 0 && (
                  <div className="rounded-2xl border border-[#EAE7DF] bg-white py-12 text-center text-sm text-neutral-500">
                    {t.noItems}
                  </div>
                )}
                {pendingProducts.map((product) => (
                  <div key={product.id} className="rounded-2xl border border-[#EAE7DF] bg-white p-5 shadow-xs">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-lg font-bold text-neutral-950">{product.name}</p>
                        <p className="text-sm text-neutral-600">
                          {t.seller}: {product.sellerName}
                        </p>
                        <p className="text-sm text-neutral-600">
                          {t.category}: {product.category} · {t.price}: {Number(product.price).toLocaleString()} IQD
                        </p>
                        <p className="mt-1 text-xs text-neutral-400">
                          {t.submitted}: {new Date(product.submittedAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => handleProductAction(product.id, 'approve')}
                          disabled={actionLoading === product.id + 'approve'}
                          className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                        >
                          {actionLoading === product.id + 'approve' ? '…' : t.approve}
                        </button>
                        <button
                          type="button"
                          onClick={() => setRejectingId(product.id)}
                          className="rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-sm font-bold text-red-700 hover:bg-red-100"
                        >
                          {t.reject}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleProductAction(product.id, 'suspend')}
                          disabled={actionLoading === product.id + 'suspend'}
                          className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-sm font-bold text-amber-800 hover:bg-amber-100 disabled:opacity-50"
                        >
                          {actionLoading === product.id + 'suspend' ? '…' : t.suspend}
                        </button>
                      </div>
                    </div>

                    {rejectingId === product.id && (
                      <div className="mt-4 rounded-xl border border-red-100 bg-red-50 p-4">
                        <label className="mb-2 block text-sm font-medium text-red-700">{t.reason}</label>
                        <textarea
                          value={rejectionReason}
                          onChange={(e) => setRejectionReason(e.target.value)}
                          rows={3}
                          className="w-full resize-none rounded-lg border border-red-200 bg-white p-2 text-sm"
                        />
                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            onClick={() => handleProductAction(product.id, 'reject', rejectionReason)}
                            disabled={!rejectionReason.trim()}
                            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
                          >
                            {t.confirm}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectingId(null);
                              setRejectionReason('');
                            }}
                            className="rounded-lg px-4 py-2 text-sm text-neutral-600 hover:bg-white"
                          >
                            {t.cancel}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {!loading && tab === 'ai_stats' && aiStats && (
              <div>
                <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
                  {[
                    { label: t.totalPrompts, value: aiStats.totalPrompts },
                    { label: t.success, value: aiStats.successCount },
                    { label: t.errors, value: aiStats.errorCount },
                    { label: t.blocked, value: aiStats.blockedCount },
                  ].map(({ label, value }) => (
                    <div key={label} className="rounded-2xl border border-[#EAE7DF] bg-white p-4 text-center shadow-xs">
                      <p className="text-2xl font-black text-neutral-950">{value}</p>
                      <p className="mt-1 text-xs text-neutral-500">{label}</p>
                    </div>
                  ))}
                </div>

                <div className="grid gap-6 md:grid-cols-2">
                  <div className="rounded-2xl border border-[#EAE7DF] bg-white p-5 shadow-xs">
                    <h3 className="mb-3 font-bold text-neutral-800">By Feature</h3>
                    {aiStats.featureBreakdown.map(({ feature, count }) => (
                      <div key={feature} className="flex items-center justify-between border-b border-neutral-100 py-1.5">
                        <span className="text-sm capitalize text-neutral-600">{feature}</span>
                        <span className="text-sm font-bold text-neutral-900">{count}</span>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-2xl border border-[#EAE7DF] bg-white p-5 shadow-xs">
                    <h3 className="mb-3 font-bold text-neutral-800">By Language</h3>
                    {aiStats.langBreakdown.map(({ language: l, count }) => (
                      <div key={l} className="flex items-center justify-between border-b border-neutral-100 py-1.5">
                        <span className="text-sm text-neutral-600">
                          {l === 'ku' || l === 'ckb' ? 'Kurdish Sorani' : l === 'ar' ? 'Arabic' : l === 'en' ? 'English' : l}
                        </span>
                        <span className="text-sm font-bold text-neutral-900">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
