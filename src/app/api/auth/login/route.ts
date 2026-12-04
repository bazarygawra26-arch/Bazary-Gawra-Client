import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { env } from '../../../../config/env';
import { supabaseAdmin } from '../../../../server/db/supabaseAdmin';
import { Database } from '../../../../types/database';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const loginSchema = z.object({
  email: z.email().max(254),
  password: z.string().min(1).max(128),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Enter a valid email and password.' }, { status: 400 });
  }

  if (!env.SUPABASE_URL || !env.SUPABASE_ANON_KEY) {
    return NextResponse.json({ error: 'Authentication is temporarily unavailable.' }, { status: 503 });
  }

  const email = parsed.data.email.trim();
  const password = parsed.data.password;

  const authClient = createClient<Database>(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  let { data, error } = await authClient.auth.signInWithPassword({ email, password });

  // Handle accounts created earlier with email_confirm: false whose store was approved externally (e.g. from localhost:3001)
  if (
    error &&
    (error.message || '').toLowerCase().includes('email not confirmed') &&
    supabaseAdmin
  ) {
    try {
      const { data: usersPage } = await supabaseAdmin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      const matchedUser = usersPage?.users?.find(
        (u) => (u.email || '').toLowerCase() === email.toLowerCase()
      );
      if (matchedUser) {
        const { data: sellerRow } = await supabaseAdmin
          .from('sellers')
          .select('verification_status, is_active')
          .eq('owner_id', matchedUser.id)
          .maybeSingle();

        if (sellerRow && sellerRow.verification_status === 'verified' && sellerRow.is_active) {
          await supabaseAdmin.auth.admin.updateUserById(matchedUser.id, { email_confirm: true });
          const retried = await authClient.auth.signInWithPassword({ email, password });
          data = retried.data;
          error = retried.error;
        } else if (sellerRow) {
          const status = sellerRow.verification_status || 'pending';
          const code =
            status === 'rejected'
              ? 'SELLER_REJECTED'
              : status === 'suspended'
                ? 'SELLER_SUSPENDED'
                : 'SELLER_PENDING';
          return NextResponse.json(
            { errorCode: code, error: 'Store account is awaiting admin approval.' },
            { status: 403 }
          );
        }
      }
    } catch (confirmCheckErr) {
      console.warn('[auth/login] Seller confirm check warning:', confirmCheckErr);
    }
  }

  if (error || !data.user || !data.session) {
    const message = error?.message || 'Invalid login credentials.';
    if (message.toLowerCase().includes('email not confirmed')) {
      return NextResponse.json(
        { errorCode: 'SELLER_PENDING', error: 'Store account is awaiting admin approval.' },
        { status: 403 }
      );
    }
    return NextResponse.json({ error: message }, { status: 401 });
  }

  // Enforce seller approval check against live sellers table
  if (supabaseAdmin) {
    const { data: seller } = await supabaseAdmin
      .from('sellers')
      .select('verification_status, is_active')
      .eq('owner_id', data.user.id)
      .maybeSingle();

    if (seller && (seller.verification_status !== 'verified' || !seller.is_active)) {
      const status = seller.verification_status || 'pending';
      const code =
        status === 'rejected'
          ? 'SELLER_REJECTED'
          : status === 'suspended'
            ? 'SELLER_SUSPENDED'
            : 'SELLER_PENDING';
      return NextResponse.json(
        { errorCode: code, error: 'Store account is awaiting admin approval.' },
        { status: 403 }
      );
    }
  }

  return NextResponse.json(
    {
      session: {
        access_token: data.session.access_token,
        refresh_token: data.session.refresh_token,
      },
    },
    { status: 200, headers: { 'Cache-Control': 'no-store' } }
  );
}
