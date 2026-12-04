'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useLanguage } from '../../context/LanguageContext';
import { locales, Locale } from '../../lib/i18n/config';
import { MapPin, Phone } from 'lucide-react';

export const Footer: React.FC = () => {
  const { t, language, setLanguage, isKu } = useLanguage();
  const router = useRouter();
  const pathname = usePathname();

  const handleSelectLanguage = (loc: Locale) => {
    setLanguage(loc);
    const segments = pathname.split('/');
    if (segments.length > 1 && locales.includes(segments[1] as Locale)) {
      segments[1] = loc;
      router.push(segments.join('/'));
    }
  };

  return (
    <footer className="bg-white border-t border-[#EAE7DF] pt-14 pb-10 text-neutral-600 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 pb-12 border-b border-[#EAE7DF]">
          {/* Brand Col */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="relative w-8 h-8 flex-shrink-0 flex items-center justify-center">
                <Image
                  src="/images/logo.png"
                  alt="BAZARY GAWRA"
                  width={32}
                  height={32}
                  className="w-full h-full object-contain"
                />
              </div>
              <span className="font-extrabold text-xl text-neutral-900 tracking-tight">
                {isKu ? (
                  <>
                    بازاڕی <span className="text-[#8C5E00]">گەورە</span>
                  </>
                ) : language === 'ar' ? (
                  <>
                    بازاري <span className="text-[#8C5E00]">گەورە</span>
                  </>
                ) : (
                  <>
                    BAZARY <span className="text-[#8C5E00]">GAWRA</span>
                  </>
                )}
              </span>
            </div>
            <p className="text-xs text-neutral-500 max-w-sm leading-relaxed">
              {t('footerAbout')}
            </p>
            <div className="flex items-center gap-2 text-xs text-neutral-500 pt-1">
              <MapPin className="w-3.5 h-3.5 text-[#657A52]" />
              <span>Sulaymaniyah • Erbil • Duhok — Kurdistan Region, Iraq</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-neutral-600 pt-1">
              <Phone className="w-3.5 h-3.5 text-[#8C5E00]" />
              <span>
                {isKu ? 'پەیوەندی:' : language === 'ar' ? 'للاتصال:' : 'Contact:'}
              </span>
              <a
                href="tel:+9647771502586"
                dir="ltr"
                className="font-bold text-neutral-900 hover:text-[#8C5E00] hover:underline"
              >
                0777 1502586
              </a>
            </div>
          </div>

          {/* Explore */}
          <div>
            <h4 className="font-bold text-neutral-900 text-xs uppercase tracking-wider mb-3">
              {t('footerExplore')}
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/#categories" className="hover:text-neutral-900 hover:underline">
                  {t('navCategories')}
                </Link>
              </li>
              <li>
                <Link href="/products" className="hover:text-neutral-900 hover:underline">
                  {t('navProducts')}
                </Link>
              </li>
              <li>
                <Link href="/scanner" className="hover:text-neutral-900 hover:underline">
                  {t('navScanner')}
                </Link>
              </li>
              <li>
                <span className="text-neutral-400">{t('footerDirectory')}</span>
              </li>
            </ul>
          </div>

          {/* For Buyers */}
          <div>
            <h4 className="font-bold text-neutral-900 text-xs uppercase tracking-wider mb-3">
              {t('footerForBuyers')}
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <Link href="/scanner" className="hover:text-neutral-900 hover:underline">
                  {t('footerAiSearch')}
                </Link>
              </li>
              <li>
                <Link href="/compare" className="hover:text-neutral-900 hover:underline">
                  {t('footerCompareProducts')}
                </Link>
              </li>
              <li>
                <Link href="/compare" className="hover:text-neutral-900 hover:underline">
                  {t('footerGapAnalysis')}
                </Link>
              </li>
              <li>
                <Link href="/#why-bazary" className="hover:text-neutral-900 hover:underline">
                  {t('footerHowItWorks')}
                </Link>
              </li>
            </ul>
          </div>

          {/* For Sellers */}
          <div>
            <h4 className="font-bold text-neutral-900 text-xs uppercase tracking-wider mb-3">
              {t('footerForSellers')}
            </h4>
            <ul className="space-y-2 text-xs">
              <li>
                <span className="text-neutral-400">{t('footerListShop')}</span>
              </li>
              <li>
                <span className="text-neutral-400">{t('footerVerification')}</span>
              </li>
              <li>
                <span className="text-neutral-400">{t('footerListingAssistant')}</span>
              </li>
              <li>
                <span className="text-neutral-400">{t('footerGuidelines')}</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar: Language options & Copyright */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500">
          <div>
            © {new Date().getFullYear()} {t('footerCopyright')}
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="text-neutral-400 font-medium">{t('footerLanguages')}</span>
            <button
              type="button"
              onClick={() => handleSelectLanguage('ku')}
              className={`transition-colors cursor-pointer ${
                isKu ? 'font-bold text-[#8C5E00]' : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              کوردی (سۆرانی)
            </button>
            <span className="text-neutral-300">•</span>
            <button
              type="button"
              onClick={() => handleSelectLanguage('ar')}
              className={`transition-colors cursor-pointer ${
                language === 'ar' ? 'font-bold text-[#8C5E00]' : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              العربية
            </button>
            <span className="text-neutral-300">•</span>
            <button
              type="button"
              onClick={() => handleSelectLanguage('en')}
              className={`transition-colors cursor-pointer ${
                language === 'en' ? 'font-bold text-[#8C5E00]' : 'text-neutral-500 hover:text-neutral-900'
              }`}
            >
              English
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
};
