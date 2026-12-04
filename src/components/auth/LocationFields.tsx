'use client';

import React, { useEffect } from 'react';

interface LocationFieldsProps {
  idPrefix: string;
  locale: 'en' | 'ku' | 'ar';
  dir: 'ltr' | 'rtl';
  countryCode: string;
  governorateCode: string;
  city: string;
  phone: string;
  labels: {
    country: string;
    countryPlaceholder: string;
    countrySearch: string;
    governorate: string;
    governoratePlaceholder: string;
    governorateSearch: string;
    city: string;
    cityPlaceholder: string;
    citySearch: string;
    phone: string;
    noCities: string;
    loading: string;
    moreResults: string;
    noOptions: string;
    clear: string;
    locationUnavailable: string;
  };
  error?: string;
  onCountryChange: (value: string) => void;
  onGovernorateChange: (value: string) => void;
  onCityChange: (value: string) => void;
  onPhoneChange: (value: string) => void;
  onValidityChange: (isValid: boolean) => void;
}

const inputClassName =
  'w-full rounded-xl border border-[#EAE7DF] bg-white px-4 py-3 text-sm text-neutral-900 outline-none transition focus-visible:border-[#8C5E00] focus-visible:ring-2 focus-visible:ring-[#8C5E00]/20';
const labelClassName = 'mb-1.5 block text-sm font-semibold text-neutral-700';

export function LocationFields({
  idPrefix,
  locale,
  dir,
  countryCode,
  governorateCode,
  city,
  phone,
  labels,
  error,
  onCountryChange,
  onGovernorateChange,
  onCityChange,
  onPhoneChange,
  onValidityChange,
}: LocationFieldsProps) {
  const defaultCountryLabel =
    locale === 'ku' ? 'عێراق' : locale === 'ar' ? 'العراق' : 'Iraq';
  const displayedCountry =
    !countryCode || countryCode.toUpperCase() === 'IQ' ? defaultCountryLabel : countryCode;

  useEffect(() => {
    if (!countryCode) {
      onCountryChange(defaultCountryLabel);
    }
  }, [countryCode, defaultCountryLabel, onCountryChange]);

  useEffect(() => {
    const validCountry = displayedCountry.trim().length >= 2 && displayedCountry.trim().length <= 100;
    const validGovernorate =
      governorateCode.trim().length >= 2 && governorateCode.trim().length <= 100;
    const validCity = city.trim().length >= 2 && city.trim().length <= 100;
    onValidityChange(validCountry && validGovernorate && validCity);
  }, [city, displayedCountry, governorateCode, onValidityChange]);

  const governorateExample =
    locale === 'ku'
      ? 'نموونە: سلێمانی، هەولێر، دهۆک'
      : locale === 'ar'
        ? 'مثال: السليمانية، أربيل، دهوك'
        : 'e.g. Sulaymaniyah, Erbil, Duhok';
  const cityExample =
    locale === 'ku'
      ? 'ناوی شار بنووسە...'
      : locale === 'ar'
        ? 'اكتب اسم المدينة...'
        : 'Enter city name...';

  return (
    <div className="grid gap-4 sm:grid-cols-2" dir={dir}>
      <div>
        <label htmlFor={`${idPrefix}-country`} className={labelClassName}>
          {labels.country}
        </label>
        <input
          id={`${idPrefix}-country`}
          type="text"
          required
          maxLength={100}
          autoComplete="country-name"
          value={displayedCountry}
          onChange={(event) => onCountryChange(event.target.value)}
          placeholder={defaultCountryLabel}
          className={`${inputClassName} ${error && !displayedCountry.trim() ? 'border-red-400' : ''}`}
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-governorate`} className={labelClassName}>
          {labels.governorate}
        </label>
        <input
          id={`${idPrefix}-governorate`}
          type="text"
          required
          maxLength={100}
          autoComplete="address-level1"
          value={governorateCode}
          onChange={(event) => onGovernorateChange(event.target.value)}
          placeholder={governorateExample}
          className={`${inputClassName} ${error && !governorateCode.trim() ? 'border-red-400' : ''}`}
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-city`} className={labelClassName}>
          {labels.city}
        </label>
        <input
          id={`${idPrefix}-city`}
          type="text"
          required
          maxLength={100}
          autoComplete="address-level2"
          value={city}
          onChange={(event) => onCityChange(event.target.value)}
          placeholder={cityExample}
          className={`${inputClassName} ${error && !city.trim() ? 'border-red-400' : ''}`}
        />
      </div>

      <div>
        <label htmlFor={`${idPrefix}-phone`} className={labelClassName}>
          {labels.phone}
        </label>
        <div className="flex gap-2" dir="ltr">
          <span
            className="flex min-w-16 items-center justify-center rounded-xl border border-[#EAE7DF] bg-neutral-50 px-3 text-sm font-semibold text-neutral-700"
            aria-label={labels.phone}
          >
            +964
          </span>
          <input
            id={`${idPrefix}-phone`}
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            required
            maxLength={24}
            pattern="[0-9(). -]{5,24}"
            value={phone}
            onChange={(event) => onPhoneChange(event.target.value)}
            placeholder="750 123 4567"
            aria-invalid={Boolean(error && !phone)}
            className={`${inputClassName} min-w-0 ${error && !phone ? 'border-red-400' : ''}`}
          />
        </div>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-700 sm:col-span-2">
          {error}
        </p>
      )}
    </div>
  );
}
