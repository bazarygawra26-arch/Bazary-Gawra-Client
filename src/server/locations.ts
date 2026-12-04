import 'server-only';
import { City, Country, State } from 'country-state-city';

export type SupportedLocale = 'en' | 'ku' | 'ar';

const ALLOWED_COUNTRY_CODE = 'IQ';

export interface LocationChoice {
  value: string;
  label: string;
  searchText: string;
}

export interface CountryChoice extends LocationChoice {
  phoneCode: string;
  canonicalName: string;
}

export interface ValidatedLocation {
  countryCode: string;
  country: string;
  governorateCode: string;
  governorate: string;
  city: string;
  phoneCode: string;
}

const governorateNames: Record<string, { ku: string; ar: string }> = {
  AN: { ku: 'پارێزگای ئەنبار', ar: 'محافظة الأنبار' },
  MU: { ku: 'پارێزگای موسەننا', ar: 'محافظة المثنى' },
  QA: { ku: 'پارێزگای قادسیە', ar: 'محافظة القادسية' },
  BB: { ku: 'پارێزگای بابل', ar: 'محافظة بابل' },
  BG: { ku: 'پارێزگای بەغدا', ar: 'محافظة بغداد' },
  BA: { ku: 'پارێزگای بەسرە', ar: 'محافظة البصرة' },
  DQ: { ku: 'پارێزگای زیقار', ar: 'محافظة ذي قار' },
  DI: { ku: 'پارێزگای دیالە', ar: 'محافظة ديالى' },
  DA: { ku: 'پارێزگای دهۆک', ar: 'محافظة دهوك' },
  AR: { ku: 'پارێزگای هەولێر', ar: 'محافظة أربيل' },
  KA: { ku: 'پارێزگای کەربەلا', ar: 'محافظة كربلاء' },
  KI: { ku: 'پارێزگای کەرکووک', ar: 'محافظة كركوك' },
  MA: { ku: 'پارێزگای میسان', ar: 'محافظة ميسان' },
  NA: { ku: 'پارێزگای نەجەف', ar: 'محافظة النجف' },
  NI: { ku: 'پارێزگای نەینەوا', ar: 'محافظة نينوى' },
  SD: { ku: 'پارێزگای سەلاحەدین', ar: 'محافظة صلاح الدين' },
  SU: { ku: 'پارێزگای سلێمانی', ar: 'محافظة السليمانية' },
  WA: { ku: 'پارێزگای واسط', ar: 'محافظة واسط' },
};

// Normalized English key -> localized names for Iraqi cities
const iraqiCityNames: Record<string, { en?: string; ku: string; ar: string }> = {
  // Anbar (AN)
  'al fallujah': { en: 'Fallujah', ku: 'فەلووجە', ar: 'الفلوجة' },
  'ar rutbah': { en: 'Ar-Rutbah', ku: 'ڕوتبە', ar: 'الرطبة' },
  hit: { en: 'Hit', ku: 'هیت', ar: 'هيت' },
  'hit district': { en: 'Hit District', ku: 'قەزای هیت', ar: 'قضاء هيت' },
  ramadi: { en: 'Ramadi', ku: 'ڕەمادی', ar: 'الرمادي' },
  rawah: { en: 'Rawa', ku: 'ڕاوە', ar: 'راوة' },
  hadithah: { en: 'Haditha', ku: 'حەدیسە', ar: 'حديثة' },
  '‘anah': { en: 'Anah', ku: 'عانە', ar: 'عانة' },
  anah: { en: 'Anah', ku: 'عانە', ar: 'عانة' },
  '‘anat al qadimah': { en: 'Old Anah', ku: 'عانەی کۆن', ar: 'عانة القديمة' },
  'anat al qadimah': { en: 'Old Anah', ku: 'عانەی کۆن', ar: 'عانة القديمة' },
  // Muthanna (MU)
  'ar rumaythah': { en: 'Al-Rumaitha', ku: 'ڕومەیسە', ar: 'الرميثة' },
  'as samawah': { en: 'Samawah', ku: 'سەماوە', ar: 'السماوة' },
  // Qadisiyyah (QA)
  'ad diwaniyah': { en: 'Al-Diwaniyah', ku: 'دیوانیە', ar: 'الديوانية' },
  'ash shamiyah': { en: 'Al-Shamiya', ku: 'شامیە', ar: 'الشامية' },
  'nahiyat ghammas': { en: 'Ghammas', ku: 'غەماس', ar: 'غماس' },
  'nahiyat ash shinafiyah': { en: 'Al-Shinafiyah', ku: 'شنافیە', ar: 'الشنافية' },
  '‘afak': { en: 'Afak', ku: 'عەفەک', ar: 'عفك' },
  afak: { en: 'Afak', ku: 'عەفەک', ar: 'عفك' },
  // Babylon (BB)
  'al musayyib': { en: 'Al-Musayyib', ku: 'موسەیەب', ar: 'المسيب' },
  'al hillah': { en: 'Hillah', ku: 'حلە', ar: 'الحلة' },
  'imam qasim': { en: 'Al-Qasim', ku: 'ئیمام قاسم', ar: 'القاسم' },
  'nahiyat saddat al hindiyah': { en: 'Saddat Al-Hindiya', ku: 'سەددەی هیندیە', ar: 'سدة الهندية' },
  // Baghdad (BG)
  'abu ghraib district': { en: 'Abu Ghraib District', ku: 'قەزای ئەبوو غرێب', ar: 'قضاء أبو غريب' },
  'abu ghurayb': { en: 'Abu Ghraib', ku: 'ئەبوو غرێب', ar: 'أبو غريب' },
  baghdad: { en: 'Baghdad', ku: 'بەغدا', ar: 'بغداد' },
  // Basra (BA)
  'al basrah al qadimah': { en: 'Old Basra', ku: 'بەسرەی کۆن', ar: 'البصرة القديمة' },
  'al faw': { en: 'Al-Faw', ku: 'فاو', ar: 'الفاو' },
  'al harithah': { en: 'Al-Hartha', ku: 'هارسە', ar: 'الهارثة' },
  'az zubayr': { en: 'Al-Zubair', ku: 'زوبەیر', ar: 'الزبير' },
  basrah: { en: 'Basra', ku: 'بەسرە', ar: 'البصرة' },
  'umm qasr': { en: 'Umm Qasr', ku: 'ئوم قەسر', ar: 'أم قصر' },
  // Dhi Qar (DQ)
  'ash shatrah': { en: 'Al-Shatrah', ku: 'شەترە', ar: 'الشطرة' },
  nasiriyah: { en: 'Nasiriyah', ku: 'ناسریە', ar: 'الناصرية' },
  'nahiyat al fuhud': { en: 'Al-Fuhud', ku: 'فەهوود', ar: 'الفهود' },
  // Diyala (DI)
  'al miqdadiyah': { en: 'Al-Muqdadiyah', ku: 'میقدادیە', ar: 'المقدادية' },
  baladruz: { en: 'Balad Ruz', ku: 'بەلەدروز', ar: 'بلدروز' },
  baqubah: { en: 'Baqubah', ku: 'بەعقووبە', ar: 'بعقوبة' },
  khalis: { en: 'Al-Khalis', ku: 'خاڵس', ar: 'الخالص' },
  kifri: { en: 'Kifri', ku: 'کفری', ar: 'كفري' },
  mandali: { en: 'Mandali', ku: 'مەندەلی', ar: 'مندلي' },
  'qada’ kifri': { en: 'Kifri District', ku: 'قەزای کفری', ar: 'قضاء كفري' },
  'qada kifri': { en: 'Kifri District', ku: 'قەزای کفری', ar: 'قضاء كفري' },
  khanaqin: { en: 'Khanaqin', ku: 'خانەقین', ar: 'خانقين' },
  jalawla: { en: 'Jalawla', ku: 'جەلەولا', ar: 'جلولاء' },
  // Dohuk (DA)
  'al ‘amadiyah': { en: 'Amadiya', ku: 'ئامێدی', ar: 'العمادية' },
  'al amadiyah': { en: 'Amadiya', ku: 'ئامێدی', ar: 'العمادية' },
  batifa: { en: 'Batifa', ku: 'باتیفا', ar: 'باتيفا' },
  dihok: { en: 'Duhok', ku: 'دهۆک', ar: 'دهوك' },
  dohuk: { en: 'Duhok', ku: 'دهۆک', ar: 'دهوك' },
  sinah: { en: 'Semel', ku: 'سێمێل', ar: 'سميل' },
  zaxo: { en: 'Zakho', ku: 'زاخۆ', ar: 'زاخو' },
  akre: { en: 'Akre', ku: 'ئاکرێ', ar: 'عقرة' },
  shekhan: { en: 'Shekhan', ku: 'شێخان', ar: 'شيخان' },
  // Erbil (AR)
  arbil: { en: 'Erbil', ku: 'هەولێر', ar: 'أربيل' },
  erbil: { en: 'Erbil', ku: 'هەولێر', ar: 'أربيل' },
  koysinceq: { en: 'Koya (Koysinjaq)', ku: 'کۆیە', ar: 'كويسنجق' },
  ruwandiz: { en: 'Rawanduz', ku: 'ڕەواندز', ar: 'رواندز' },
  shaqlawah: { en: 'Shaqlawa', ku: 'شەقڵاوە', ar: 'شقلاوة' },
  soran: { en: 'Soran', ku: 'سۆران', ar: 'سوران' },
  makhmur: { en: 'Makhmur', ku: 'مەخموور', ar: 'مخمور' },
  khabat: { en: 'Khabat', ku: 'خەبات', ar: 'خبات' },
  // Karbala (KA)
  'al hindiyah': { en: 'Al-Hindiya', ku: 'هیندیە', ar: 'الهندية' },
  karbala: { en: 'Karbala', ku: 'کەربەلا', ar: 'كربلاء' },
  // Kirkuk (KI)
  kirkuk: { en: 'Kirkuk', ku: 'کەرکووک', ar: 'كركوك' },
  daquq: { en: 'Daquq', ku: 'داقووق', ar: 'داقوق' },
  hawija: { en: 'Hawija', ku: 'حەویجە', ar: 'الحويجة' },
  dibis: { en: 'Dibis', ku: 'دبس', ar: 'دبس' },
  // Maysan (MA)
  'al ‘amarah': { en: 'Amarah', ku: 'عەمارە', ar: 'العمارة' },
  'al amarah': { en: 'Amarah', ku: 'عەمارە', ar: 'العمارة' },
  'al-mejar al-kabi district': { en: 'Al-Majar Al-Kabir', ku: 'مەجەر ئەلکەبیر', ar: 'المجر الكبير' },
  '‘ali al gharbi': { en: 'Ali Al-Gharbi', ku: 'عەلی غەربی', ar: 'علي الغربي' },
  'ali al gharbi': { en: 'Ali Al-Gharbi', ku: 'عەلی غەربی', ar: 'علي الغربي' },
  // Najaf (NA)
  'al mishkhab': { en: 'Al-Mishkhab', ku: 'میشخاب', ar: 'المشخاب' },
  kufa: { en: 'Kufa', ku: 'کووفە', ar: 'الكوفة' },
  najaf: { en: 'Najaf', ku: 'نەجەف', ar: 'النجف' },
  // Nineveh (NI)
  'al mawsil al jadidah': { en: 'New Mosul', ku: 'مووسڵی نوێ', ar: 'الموصل الجديدة' },
  'al-hamdaniya': { en: 'Al-Hamdaniya', ku: 'حەمدانیە', ar: 'الحمدانية' },
  'ash shaykhan': { en: 'Shekhan', ku: 'شێخان', ar: 'الشيخان' },
  mosul: { en: 'Mosul', ku: 'مووسڵ', ar: 'الموصل' },
  sinjar: { en: 'Sinjar', ku: 'شنگال', ar: 'سنجار' },
  'tall ‘afar': { en: 'Tal Afar', ku: 'تەلەعفەر', ar: 'تلعفر' },
  'tall afar': { en: 'Tal Afar', ku: 'تەلەعفەر', ar: 'تلعفر' },
  tallkayf: { en: 'Tel Keppe', ku: 'تەلکێف', ar: 'تلكيف' },
  '‘aqrah': { en: 'Akre', ku: 'ئاکرێ', ar: 'عقرة' },
  aqrah: { en: 'Akre', ku: 'ئاکرێ', ar: 'عقرة' },
  // Saladin (SD)
  'ad dujayl': { en: 'Dujail', ku: 'دوجەیل', ar: 'الدجيل' },
  balad: { en: 'Balad', ku: 'بەلەد', ar: 'بلد' },
  bayji: { en: 'Baiji', ku: 'بێجی', ar: 'بيجي' },
  'samarra’': { en: 'Samarra', ku: 'سامەڕا', ar: 'سامراء' },
  samarra: { en: 'Samarra', ku: 'سامەڕا', ar: 'سامراء' },
  tikrit: { en: 'Tikrit', ku: 'تکریت', ar: 'تكريت' },
  tozkhurmato: { en: 'Tuz Khurmatu', ku: 'خورماتوو', ar: 'طوز خورماتو' },
  // Sulaymaniyah (SU)
  'as sulaymaniyah': { en: 'Sulaymaniyah', ku: 'سلێمانی', ar: 'السليمانية' },
  baynjiwayn: { en: 'Penjwen', ku: 'پێنجوێن', ar: 'بنجوين' },
  jamjamal: { en: 'Chamchamal', ku: 'چەمچەماڵ', ar: 'جمجمال' },
  halabjah: { en: 'Halabja', ku: 'هەڵەبجە', ar: 'حلبجة' },
  kalar: { en: 'Kalar', ku: 'کەلار', ar: 'كلار' },
  ranya: { en: 'Ranya', ku: 'ڕانیە', ar: 'رانية' },
  darbandikhan: { en: 'Darbandikhan', ku: 'دەربەندیخان', ar: 'دربندخان' },
  dukan: { en: 'Dukan', ku: 'دووکان', ar: 'دوكان' },
  qaladiza: { en: 'Qaladiza', ku: 'قەڵادزێ', ar: 'قلعة دزة' },
  said_sadiq: { en: 'Said Sadiq', ku: 'سەید سادق', ar: 'سيد صادق' },
  'said sadiq': { en: 'Said Sadiq', ku: 'سەید سادق', ar: 'سيد صادق' },
  // Wasit (WA)
  'al kut': { en: 'Kut', ku: 'کووت', ar: 'الكوت' },
  'al hayy': { en: 'Al-Hay', ku: 'حەی', ar: 'الحي' },
  'al ‘aziziyah': { en: 'Al-Aziziyah', ku: 'عەزیزیە', ar: 'العزيزية' },
  'al aziziyah': { en: 'Al-Aziziyah', ku: 'عەزیزیە', ar: 'العزيزية' },
  'as suwayrah': { en: 'Al-Suwaira', ku: 'سووەیرە', ar: 'الصويرة' },
};

const extraIraqiCitiesByGovernorate: Record<string, string[]> = {
  AR: ['Makhmur', 'Khabat'],
  DA: ['Akre', 'Shekhan'],
  DI: ['Khanaqin', 'Jalawla'],
  KI: ['Daquq', 'Hawija', 'Dibis'],
  SU: ['Kalar', 'Ranya', 'Darbandikhan', 'Dukan', 'Qaladiza', 'Said Sadiq'],
};

function normalizedLocale(locale: string): SupportedLocale {
  if (locale === 'ar') return 'ar';
  if (locale === 'ku' || locale === 'ckb') return 'ku';
  return 'en';
}

function displayCountryName(countryCode: string, fallback: string, locale: SupportedLocale) {
  try {
    const language = locale === 'ku' ? 'ckb' : locale;
    const localizedName = new Intl.DisplayNames([language], { type: 'region' }).of(countryCode);
    return localizedName && localizedName.toUpperCase() !== countryCode ? localizedName : fallback;
  } catch {
    return fallback;
  }
}

function displayGovernorateName(
  stateName: string,
  stateCode: string,
  countryCode: string,
  locale: SupportedLocale
) {
  if (locale === 'en') return stateName;
  if (countryCode !== ALLOWED_COUNTRY_CODE) return stateName;
  return governorateNames[stateCode]?.[locale] || stateName;
}

function normalizeCityName(name: string) {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[‘’'ʻ]/g, '')
    .toLowerCase()
    .trim();
}

function displayCityName(name: string, countryCode: string, locale: SupportedLocale) {
  if (countryCode !== ALLOWED_COUNTRY_CODE) return name;
  const entry = iraqiCityNames[normalizeCityName(name)];
  if (!entry) return name;
  if (locale === 'en') return entry.en || name;
  return entry[locale] || name;
}

function getCitiesForIraqiGovernorate(governorateCode: string): Array<{ name: string }> {
  const baseCities = City.getCitiesOfState(ALLOWED_COUNTRY_CODE, governorateCode);
  const extras = extraIraqiCitiesByGovernorate[governorateCode] || [];
  const seen = new Set<string>();
  const combined: Array<{ name: string }> = [];

  for (const city of baseCities) {
    // Deduplicate "Arbil" when "Erbil" exists in Erbil governorate
    if (governorateCode === 'AR' && city.name === 'Arbil') continue;
    if (!seen.has(city.name)) {
      seen.add(city.name);
      combined.push({ name: city.name });
    }
  }

  for (const extraName of extras) {
    if (!seen.has(extraName)) {
      seen.add(extraName);
      combined.push({ name: extraName });
    }
  }

  return combined;
}

export function getCountryChoices(localeValue: string): CountryChoice[] {
  const locale = normalizedLocale(localeValue);
  const iraq = Country.getCountryByCode(ALLOWED_COUNTRY_CODE);
  if (!iraq) return [];

  return [
    {
      value: iraq.isoCode,
      label: displayCountryName(iraq.isoCode, iraq.name, locale),
      searchText: `${iraq.name} ${iraq.isoCode} ${iraq.phonecode} عێراق العراق`,
      phoneCode: iraq.phonecode.replace(/\D/g, ''),
      canonicalName: iraq.name,
    },
  ];
}

export function getCountryDetails(countryCode: string, localeValue: string) {
  if (countryCode.toUpperCase() !== ALLOWED_COUNTRY_CODE) return null;
  const country = Country.getCountryByCode(ALLOWED_COUNTRY_CODE);
  if (!country) return null;

  const locale = normalizedLocale(localeValue);
  const states = State.getStatesOfCountry(country.isoCode);
  return {
    country: {
      code: country.isoCode,
      name: country.name,
      label: displayCountryName(country.isoCode, country.name, locale),
      phoneCode: country.phonecode.replace(/\D/g, ''),
    },
    governorates: states
      .map((state) => ({
        value: state.isoCode,
        label: displayGovernorateName(state.name, state.isoCode, country.isoCode, locale),
        searchText: `${state.name} ${governorateNames[state.isoCode]?.ku || ''} ${governorateNames[state.isoCode]?.ar || ''}`,
        canonicalName: state.name,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, locale === 'ku' ? 'ckb' : locale)),
    cities: [],
    customCityAllowed: false,
  };
}

function getCityChoices(
  cities: Array<{ name: string }>,
  countryCode: string,
  locale: SupportedLocale
) {
  const uniqueCities = new Map<string, { value: string; label: string; searchText: string }>();
  for (const city of cities) {
    if (!uniqueCities.has(city.name)) {
      const entry = iraqiCityNames[normalizeCityName(city.name)];
      const searchParts = [
        city.name,
        entry?.en || '',
        entry?.ku || '',
        entry?.ar || '',
      ]
        .filter(Boolean)
        .join(' ');
      uniqueCities.set(city.name, {
        value: city.name,
        label: displayCityName(city.name, countryCode, locale),
        searchText: searchParts,
      });
    }
  }
  return [...uniqueCities.values()].sort((a, b) =>
    a.label.localeCompare(b.label, locale === 'ku' ? 'ckb' : locale)
  );
}

export function getCityChoicesForGovernorate(
  countryCode: string,
  governorateCode: string,
  localeValue: string
) {
  if (countryCode.toUpperCase() !== ALLOWED_COUNTRY_CODE) return null;
  const locale = normalizedLocale(localeValue);
  const state = State.getStateByCodeAndCountry(governorateCode, ALLOWED_COUNTRY_CODE);
  if (!state) return null;

  const cities = getCitiesForIraqiGovernorate(governorateCode);
  return {
    cities: getCityChoices(cities, ALLOWED_COUNTRY_CODE, locale),
    customCityAllowed: cities.length === 0,
  };
}

export function validateLocation(
  countryCode: string,
  governorateCode: string,
  cityValue: string
): ValidatedLocation | null {
  if (countryCode.toUpperCase() !== ALLOWED_COUNTRY_CODE) return null;
  const country = Country.getCountryByCode(ALLOWED_COUNTRY_CODE);
  const city = cityValue.trim();
  if (!country || !city || city.length > 100) return null;

  const states = State.getStatesOfCountry(country.isoCode);
  const state = states.find((item) => item.isoCode === governorateCode);
  if (!state) return null;

  const availableCities = getCitiesForIraqiGovernorate(state.isoCode);
  if (availableCities.length > 0 && !availableCities.some((item) => item.name === city)) {
    return null;
  }

  return {
    countryCode: country.isoCode,
    country: country.name,
    governorateCode: state.isoCode,
    governorate: state.name,
    city,
    phoneCode: country.phonecode.replace(/\D/g, ''),
  };
}
