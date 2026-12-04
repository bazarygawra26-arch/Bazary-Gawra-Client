import { NextRequest, NextResponse } from 'next/server';
import {
  getPendingSellerApplications,
  approveSellerApplication,
  rejectSellerApplication,
  suspendSellerApplication,
} from '@/features/seller/data/sellerApprovalService';
import { authorizeAdminRequest } from '@/server/auth/authorization';
import { supabaseAdmin } from '@/server/db/supabaseAdmin';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function GET(request: NextRequest) {
  const authorization = await authorizeAdminRequest(request);
  if (!authorization.ok) {
    return NextResponse.json({ error: authorization.message }, { status: authorization.status });
  }

  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'seller';
    const includeAll = searchParams.get('all') === 'true';

    if (type === 'seller') {
      const applications = await getPendingSellerApplications(includeAll);
      const pendingCount = applications.filter((a) => a.approvalStatus === 'pending').length;
      return NextResponse.json(
        { success: true, applications, pendingCount },
        { headers: { 'Cache-Control': 'private, no-store' } }
      );
    }

    if (type === 'supplier') {
      if (!supabaseAdmin) return NextResponse.json({ success: true, applications: [] });
      const { data, error } = await (supabaseAdmin as any)
        .from('suppliers')
        .select('id, owner_id, business_name, business_type, phone, city, verification_status, created_at')
        .in('verification_status', ['pending', 'unverified'])
        .order('created_at', { ascending: false });
      if (error) {
        if (error.code === 'PGRST205' || error.code === '42P01') {
          return NextResponse.json({ success: true, applications: [] });
        }
        throw error;
      }
      return NextResponse.json({ success: true, applications: data || [] });
    }

    return NextResponse.json({ error: `Unknown type: ${type}` }, { status: 400 });
  } catch (error: any) {
    console.error('[admin/applications] GET error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch applications.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  const authorization = await authorizeAdminRequest(request);
  if (!authorization.ok) {
    return NextResponse.json({ error: authorization.message }, { status: authorization.status });
  }

  try {
    const body = await request.json();
    const { type, targetId, action, reason, locale } = body;

    if (!type || !targetId || !action) {
      return NextResponse.json(
        { error: 'type, targetId, and action are required.' },
        { status: 400 }
      );
    }

    const origin = request.nextUrl.origin;
    const langPrefix = locale === 'ar' || locale === 'en' ? locale : 'ku';
    const dashboardUrl = `${origin}/${langPrefix}/seller/dashboard`;

    if (type === 'seller') {
      switch (action) {
        case 'approve': {
          const decision = await approveSellerApplication(targetId, authorization.id, dashboardUrl);
          return NextResponse.json({
            success: true,
            message: decision.emailSent
              ? `Seller approved and email sent to ${decision.email}.`
              : decision.email
                ? `Seller approved (they can now post). Email to ${decision.email} was not sent: ${decision.emailError || 'email provider not configured'}.`
                : 'Seller approved and can now post products.',
            ...decision,
          });
        }
        case 'reject': {
          if (!reason?.trim()) {
            return NextResponse.json({ error: 'Rejection reason required.' }, { status: 400 });
          }
          const decision = await rejectSellerApplication(targetId, authorization.id, reason);
          return NextResponse.json({
            success: true,
            message: decision.emailSent
              ? `Seller rejected and notified at ${decision.email}.`
              : 'Seller rejected.',
            ...decision,
          });
        }
        case 'suspend': {
          const decision = await suspendSellerApplication(targetId, authorization.id, reason);
          return NextResponse.json({
            success: true,
            message: 'Seller suspended.',
            ...decision,
          });
        }
        default:
          return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
      }
    }

    if (type === 'supplier') {
      if (!supabaseAdmin) throw new Error('Database is not configured.');
      const statusMap: Record<string, { verification_status: string; is_active: boolean }> = {
        approve: { verification_status: 'verified', is_active: true },
        reject: { verification_status: 'rejected', is_active: false },
        suspend: { verification_status: 'suspended', is_active: false },
      };
      const updatePayload = statusMap[action];
      if (!updatePayload) {
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
      }

      const { error } = await (supabaseAdmin as any)
        .from('suppliers')
        .update(updatePayload)
        .eq('id', targetId);
      if (error) throw error;

      return NextResponse.json({ success: true, message: `Supplier ${action}ed.` });
    }

    return NextResponse.json({ error: `Unknown type: ${type}` }, { status: 400 });
  } catch (error: any) {
    console.error('[admin/applications] PATCH error:', error);
    return NextResponse.json({ error: error.message || 'Action failed.' }, { status: 400 });
  }
}
