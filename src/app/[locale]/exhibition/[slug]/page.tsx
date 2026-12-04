import React from 'react';
import Link from 'next/link';
import { Metadata } from 'next';
import { findExhibitionBySlug } from '../../../../server/db/repositories/exhibitions';
import { ExhibitionDetailView } from '../../../../components/exhibition/ExhibitionDetailView';
import { Header } from '../../../../components/layout/Header';
import { Footer } from '../../../../components/layout/Footer';

interface PageProps {
  params: Promise<{ slug: string; locale: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, locale } = await params;
  const exhibition = await findExhibitionBySlug(slug);

  if (!exhibition) {
    return {
      title: 'Exhibitions | Bazary Gawra',
    };
  }

  const isKu = locale === 'ku' || locale === 'ckb';
  const isAr = locale === 'ar';

  const title = isKu ? exhibition.title_ku : isAr ? exhibition.title_ar : exhibition.title_en;
  const subtitle = isKu ? exhibition.subtitle_ku : isAr ? exhibition.subtitle_ar : exhibition.subtitle_en;

  return {
    title: `${title} | Bazary Gawra`,
    description: subtitle,
    openGraph: {
      title: `${title} | Bazary Gawra`,
      description: subtitle,
      images: [exhibition.hero_image],
    },
  };
}

export default async function ExhibitionPage({ params }: PageProps) {
  const { slug, locale } = await params;
  const exhibition = await findExhibitionBySlug(slug);

  if (!exhibition) {
    const lang = locale === 'ar' ? 'ar' : locale === 'en' ? 'en' : 'ku';
    const isKu = lang === 'ku';
    const isAr = lang === 'ar';
    return (
      <div className="flex min-h-screen flex-col bg-[#FAF9F6]" dir={isKu || isAr ? 'rtl' : 'ltr'}>
        <Header />
        <main className="mx-auto flex flex-1 w-full max-w-3xl flex-col items-center justify-center px-4 py-20 text-center">
          <div className="w-full rounded-3xl border border-[#EAE7DF] bg-white p-8 shadow-xs">
            <h1 className="text-2xl font-black text-neutral-950">
              {isKu
                ? 'هیچ پێشانگایەکی چالاک لە ئێستادا نییە'
                : isAr
                  ? 'لا توجد معارض نشطة حالياً'
                  : 'No active exhibitions at the moment'}
            </h1>
            <p className="mt-2 text-sm text-neutral-600">
              {isKu
                ? 'پێشانگا و ئۆفەرە تایبەتەکان دوای زیادکردنی فرۆشگا و بەرهەمەکان لێرە دەردەکەون.'
                : isAr
                  ? 'ستظهر المعارض والعروض الخاصة هنا بعد إضافة المتاجر والمنتجات.'
                  : 'Exhibitions and special showcases will appear here once merchants publish listings.'}
            </p>
            <Link
              href={`/${lang}`}
              className="mt-6 inline-flex min-h-10 items-center rounded-xl bg-[#F4B942] px-5 text-sm font-bold text-neutral-950 hover:bg-[#E2A732]"
            >
              {isKu ? 'گەڕانەوە بۆ سەرەکی' : isAr ? 'العودة إلى الرئيسية' : 'Back to Home'}
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return <ExhibitionDetailView initialExhibition={exhibition} locale={locale} />;
}
