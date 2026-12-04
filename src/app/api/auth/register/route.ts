import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { env } from '../../../../config/env';
import { validateLocation } from '../../../../server/locations';
import { supabaseAdmin } from '../../../../server/db/supabaseAdmin';
import { createNotification } from '../../../../server/db/repositories/notifications';
import { sendSellerStatusEmail } from '../../../../server/email/sendSellerStatusEmail';
import { Database } from '../../../../types/database';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const commonFields = {
  email: z.email().max(254),
  password: z.string().min(8).max(128).regex(
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/,
    'Password must include uppercase, lowercase, and numeric characters.'
  ),
  full_name: z.string().trim().min(2).max(160),
  phone: z.string().trim().min(5).max(24).regex(/^[0-9().\s-]+$/),
  country_code: z.string().regex(/^[A-Z]{2}$/),
  governorate_code: z.string().trim().max(10).default(''),
  city: z.string().trim().min(2).max(100),
};

const businessBuyerTypes = [
  'retail_store',
  'retail_chain',
  'supermarket',
  'distributor',
  'other_business',
] as const;
const supplierTypes = ['manufacturer', 'wholesaler', 'distributor', 'importer', 'supplier'] as const;
const categorySlugsSchema = z.array(z.string().trim().min(1).max(100)).max(100).default([]);
const registrationSchema = z.discriminatedUnion('role', [
  z.object({ ...commonFields, role: z.literal('buyer') }),
  z.object({
    ...commonFields,
    role: z.literal('seller'),
    store_name: z.string().trim().min(2).max(160),
    store_address: z.string().trim().min(2).max(300),
    store_description: z.string().trim().min(2).max(2000),
    store_category_slug: z.string().trim().min(1).max(100),
    store_website: z.url().optional().or(z.literal('')).default(''),
  }),
  z.object({
    ...commonFields,
    role: z.literal('retailer'),
    business_name: z.string().trim().min(2).max(160),
    business_type: z.enum(businessBuyerTypes),
    business_address: z.string().trim().min(2).max(300),
    business_description: z.string().trim().min(2).max(2000),
    buyer_category_slugs: categorySlugsSchema,
  }),
  z.object({
    ...commonFields,
    role: z.literal('supplier'),
    business_name: z.string().trim().min(2).max(160),
    business_type: z.enum(supplierTypes),
    business_address: z.string().trim().min(2).max(300),
    supplier_category_slugs: z.array(z.string().trim().min(1).max(100)).min(1).max(100),
  }),
]);

function getCategorySlugs(registration: z.infer<typeof registrationSchema>) {
  if (registration.role === 'seller') return [registration.store_category_slug];
  if (registration.role === 'retailer') return registration.buyer_category_slugs;
  if (registration.role === 'supplier') return registration.supplier_category_slugs;
  return [];
}

function getRegistrationMetadata(
  registration: z.infer<typeof registrationSchema>,
  location: NonNullable<ReturnType<typeof validateLocation>>,
  phone: string,
  categorySlugs: string[]
) {
  const common = {
    role: registration.role,
    full_name: registration.full_name,
    phone,
    country: location.country,
    country_code: location.countryCode,
    governorate: location.governorate,
    governorate_code: location.governorateCode,
    city: location.city,
  };

  if (registration.role === 'seller') {
    return {
      ...common,
      store_name: registration.store_name,
      store_address: registration.store_address,
      store_description: registration.store_description,
      store_category_slug: categorySlugs[0],
      store_website: registration.store_website,
    };
  }
  if (registration.role === 'retailer') {
    return {
      ...common,
      business_name: registration.business_name,
      business_type: registration.business_type,
      business_address: registration.business_address,
      business_description: registration.business_description,
      buyer_category_slugs: categorySlugs,
    };
  }
  if (registration.role === 'supplier') {
    return {
      ...common,
      business_name: registration.business_name,
      business_type: registration.business_type,
      business_address: registration.business_address,
      supplier_category_slugs: categorySlugs,
    };
  }
  return common;
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  if (body && typeof body === 'object' && 'store_website' in body) {
    const rawSite = String((body as Record<string, unknown>).store_website ?? '').trim();
    if (rawSite && !/^https?:\/\//i.test(rawSite)) {
      (body as Record<string, unknown>).store_website = `https://${rawSite}`;
    }
  }

  const parsed = registrationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid registration details.' },
      { status: 400 }
    );
  }

  const registration = parsed.data;
  const location = validateLocation(
    registration.country_code,
    registration.governorate_code,
    registration.city
  );
  if (!location) {
    return NextResponse.json(
      { error: 'Choose a country, governorate, and city from the available options.' },
      { status: 400 }
    );
  }

  const nationalPhoneDigits = registration.phone.replace(/\D/g, '').replace(/^0+/, '');
  const fullPhone = `+${location.phoneCode}${nationalPhoneDigits}`;
  if (fullPhone.replace(/\D/g, '').length < 7 || fullPhone.replace(/\D/g, '').length > 15) {
    return NextResponse.json({ error: 'Enter a valid phone number.' }, { status: 400 });
  }

  const categorySlugs = [...new Set(getCategorySlugs(registration))];
  if (categorySlugs.length > 0) {
    if (!supabaseAdmin) {
      return NextResponse.json({ error: 'Category validation is temporarily unavailable.' }, { status: 503 });
    }

    const { data: activeCategories, error: categoryError } = await supabaseAdmin
      .from('categories')
      .select('slug')
      .in('slug', categorySlugs)
      .eq('is_active', true);
    if (categoryError) {
      console.error('Failed to validate registration categories:', categoryError);
      return NextResponse.json({ error: 'Category validation is temporarily unavailable.' }, { status: 503 });
    }
    if ((activeCategories || []).length !== categorySlugs.length) {
      return NextResponse.json({ error: 'Choose active categories from the available options.' }, { status: 400 });
    }
  }

  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    return NextResponse.json({ error: 'Registration is temporarily unavailable.' }, { status: 503 });
  }

  const authClient = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const metadata = getRegistrationMetadata(registration, location, fullPhone, categorySlugs);
  const normalizedEmail = registration.email.trim();

  let createdUserId: string | null = null;
  let createdSession: { access_token: string; refresh_token: string } | null = null;
  let confirmationEmailSent = false;

  const { data, error } = await authClient.auth.signUp({
    email: normalizedEmail,
    password: registration.password,
    options: {
      data: metadata,
    },
  });

  if (error) {
    const errMsg = (error.message || '').toLowerCase();
    const errCode = ((error as { code?: string }).code || '').toLowerCase();
    const isEmailDeliveryOrRateLimit =
      errCode === 'over_email_send_rate_limit' ||
      errMsg.includes('rate limit') ||
      errMsg.includes('confirmation email') ||
      errMsg.includes('sending email') ||
      errMsg.includes('smtp');

    // Free-tier Supabase Auth only allows 2 confirmation emails/hour.
    // Fall back to admin.createUser so seller/user registration never fails because of SMTP limits.
    if (isEmailDeliveryOrRateLimit && supabaseAdmin) {
      const { data: adminData, error: adminError } = await supabaseAdmin.auth.admin.createUser({
        email: normalizedEmail,
        password: registration.password,
        email_confirm: true,
        user_metadata: metadata,
      });

      if (adminError) {
        return NextResponse.json({ error: adminError.message }, { status: 400 });
      }
      createdUserId = adminData.user?.id || null;
    } else {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
  } else {
    createdUserId = data.user?.id || null;
    confirmationEmailSent = Boolean(data.user && !data.session);
    if (data.session) {
      createdSession = {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      };
    }
  }

  if (!createdUserId) {
    console.error('Supabase signup returned no user for an accepted registration.');
    return NextResponse.json({ error: 'Registration could not be completed.' }, { status: 502 });
  }

  // Ensure profile and seller application exist in the live database even if DB triggers lag
  if (supabaseAdmin && registration.role === 'seller') {
    try {
      await (supabaseAdmin as any).from('profiles').upsert(
        {
          id: createdUserId,
          full_name: registration.full_name,
          phone: fullPhone,
          role: 'seller',
        },
        { onConflict: 'id' }
      );

      const { data: existingSeller } = await supabaseAdmin
        .from('sellers')
        .select('id')
        .eq('owner_id', createdUserId)
        .maybeSingle();

      let sellerId = existingSeller?.id || '';
      if (!existingSeller) {
        const slugBase =
          registration.store_name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/(^-|-$)/g, '') || 'seller';
        const slug = `${slugBase}-${createdUserId.slice(0, 8)}`;
        const fullAddress = [registration.store_address, location.city, location.governorate]
          .filter(Boolean)
          .join(' — ');

        const { data: insertedSeller, error: sellerInsertError } = await supabaseAdmin
          .from('sellers')
          .insert({
            owner_id: createdUserId,
            slug,
            name_en: registration.store_name,
            name_ku: registration.store_name,
            name_ar: registration.store_name,
            description_en: registration.store_description,
            address: fullAddress,
            phone: fullPhone,
            whatsapp: fullPhone,
            verification_status: 'pending',
            is_active: false,
            is_demo: false,
          })
          .select('id')
          .maybeSingle();

        if (sellerInsertError) {
          console.error('Failed to ensure seller application row:', sellerInsertError);
        } else if (insertedSeller?.id) {
          sellerId = insertedSeller.id;
        }
      }

      // Notify all admins / super_admins about the new pending seller application
      const { data: admins } = await (supabaseAdmin as any)
        .from('profiles')
        .select('id')
        .in('role', ['admin', 'super_admin']);

      if (Array.isArray(admins)) {
        await Promise.allSettled(
          admins.map((admin: { id: string }) =>
            createNotification({
              user_id: admin.id,
              title_en: 'New Seller Store Application',
              title_ku: 'داواکاری نوێی فرۆشگا',
              title_ar: 'طلب متجر جديد',
              message_en: `${registration.store_name} (${normalizedEmail}) applied to open a store.`,
              message_ku: `فرۆشگای ${registration.store_name} (${normalizedEmail}) داواکاری کردنەوەی فرۆشگای نارد.`,
              message_ar: `تقدم متجر ${registration.store_name} (${normalizedEmail}) بطلب فتح متجر.`,
              type: 'general',
              reference_id: sellerId || createdUserId!,
            })
          )
        );
      }
      // Send a free confirmation/application-received email if SMTP/Resend is configured
      await sendSellerStatusEmail({
        to: normalizedEmail,
        storeName: registration.store_name,
        ownerName: registration.full_name,
        status: 'pending',
        dashboardUrl: `${request.nextUrl.origin}/ku/seller/dashboard`,
      });
    } catch (ensureErr) {
      console.warn('Post-signup seller/notification sync warning:', ensureErr);
    }
  }

  return NextResponse.json(
    {
      role: registration.role,
      confirmationEmailSent,
      session: createdSession,
    },
    { status: 201, headers: { 'Cache-Control': 'no-store' } }
  );
}
