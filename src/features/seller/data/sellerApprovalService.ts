import 'server-only';
import { supabaseAdmin } from '../../../server/db/supabaseAdmin';
import { createNotification } from '../../../server/db/repositories/notifications';
import { sendSellerStatusEmail } from '../../../server/email/sendSellerStatusEmail';
import type {
  SellerApprovalStatus,
  SellerApplicationRecord,
  SellerDecisionResult,
} from '../domain/types';
import { ALLOWED_SELLER_TRANSITIONS } from '../domain/types';

function mapVerificationToApprovalStatus(
  verificationStatus: string | null | undefined,
  isActive: boolean | null | undefined
): SellerApprovalStatus {
  if (verificationStatus === 'rejected') return 'rejected';
  if (verificationStatus === 'suspended') return 'suspended';
  if (verificationStatus === 'verified' && isActive) return 'approved';
  return 'pending';
}

function validateSellerTransition(from: SellerApprovalStatus, to: SellerApprovalStatus): void {
  const allowed = ALLOWED_SELLER_TRANSITIONS[from] || [];
  if (!allowed.includes(to)) {
    throw new Error(`Invalid seller approval transition: ${from} -> ${to}.`);
  }
}

async function getApplicantInfo(ownerId: string | null | undefined): Promise<{
  email: string | null;
  fullName: string | null;
}> {
  if (!supabaseAdmin || !ownerId) return { email: null, fullName: null };

  const [authResult, profileResult] = await Promise.allSettled([
    supabaseAdmin.auth.admin.getUserById(ownerId),
    supabaseAdmin.from('profiles').select('full_name').eq('id', ownerId).maybeSingle(),
  ]);

  const email =
    authResult.status === 'fulfilled' ? authResult.value.data?.user?.email || null : null;
  const fullName =
    profileResult.status === 'fulfilled'
      ? (profileResult.value.data as { full_name?: string | null } | null)?.full_name || null
      : null;

  return { email, fullName };
}

export async function getPendingSellerApplications(
  includeAll: boolean = false
): Promise<SellerApplicationRecord[]> {
  if (!supabaseAdmin) return [];

  let query = supabaseAdmin
    .from('sellers')
    .select(
      'id, owner_id, slug, name_en, name_ku, description_en, address, phone, verification_status, is_active, is_demo, created_at'
    )
    .eq('is_demo', false)
    .not('owner_id', 'is', null)
    .order('created_at', { ascending: false });

  if (!includeAll) {
    query = query.in('verification_status', ['pending', 'unverified']);
  }

  const { data, error } = await query;

  if (error) {
    console.error('[seller-approval] getPendingApplications error:', error.message);
    return [];
  }

  const rows = (data || []) as any[];
  const enriched = await Promise.all(
    rows.map(async (row) => {
      const applicant = await getApplicantInfo(row.owner_id);
      const approvalStatus = mapVerificationToApprovalStatus(
        row.verification_status,
        row.is_active
      );

      return {
        id: row.id,
        userId: row.owner_id || '',
        applicantName: applicant.fullName || undefined,
        applicantEmail: applicant.email || undefined,
        storeName: row.name_ku || row.name_en || 'Unknown Store',
        storeAddress: row.address || '',
        storeDescription: row.description_en || '',
        storeCategorySlug: '',
        phone: row.phone || '',
        governorate: '',
        city: '',
        approvalStatus,
        verificationStatus: row.verification_status || 'pending',
        isActive: Boolean(row.is_active),
        submittedAt: row.created_at,
      } satisfies SellerApplicationRecord;
    })
  );

  return enriched;
}

export async function approveSellerApplication(
  sellerId: string,
  adminId: string,
  dashboardUrl: string = 'https://bazarygawra.com/ku/seller/dashboard'
): Promise<SellerDecisionResult> {
  if (!supabaseAdmin) throw new Error('Database is not configured.');

  const { data: seller, error: fetchError } = await supabaseAdmin
    .from('sellers')
    .select('id, owner_id, name_en, name_ku, verification_status, is_active')
    .eq('id', sellerId)
    .maybeSingle();

  if (fetchError || !seller) throw new Error('Seller not found.');
  const currentStatus = mapVerificationToApprovalStatus(
    seller.verification_status,
    seller.is_active
  );
  validateSellerTransition(currentStatus, 'approved');

  const { error } = await supabaseAdmin
    .from('sellers')
    .update({
      verification_status: 'verified',
      is_active: true,
      updated_at: new Date().toISOString(),
    })
    .eq('id', sellerId);

  if (error) throw new Error(`Failed to approve seller: ${error.message}`);

  if (seller.owner_id) {
    // Ensure auth user's email is confirmed so they can log in right after approval
    try {
      await supabaseAdmin.auth.admin.updateUserById(seller.owner_id, {
        email_confirm: true,
      });
    } catch (confirmErr) {
      console.warn('[seller-approval] Could not auto-confirm seller email:', confirmErr);
    }

    // Ensure profile role allows seller capabilities without overriding admin roles
    const { data: ownerProfile } = await (supabaseAdmin as any)
      .from('profiles')
      .select('role')
      .eq('id', seller.owner_id)
      .maybeSingle();

    if (ownerProfile && ownerProfile.role === 'buyer') {
      await (supabaseAdmin as any)
        .from('profiles')
        .update({ role: 'seller' })
        .eq('id', seller.owner_id);
    }

    await createNotification({
      user_id: seller.owner_id,
      title_en: 'Store Approved',
      title_ku: 'فرۆشگاکەت پەسەندکرا',
      title_ar: 'تمت الموافقة على متجرك',
      message_en: `Your store "${seller.name_en || seller.name_ku}" is now verified. You can start posting products.`,
      message_ku: `فرۆشگای "${seller.name_ku || seller.name_en}" پەسەندکرا! ئێستا دەتوانیت کاڵاکانت بڵاوبکەیتەوە.`,
      message_ar: `تمت الموافقة على متجرك "${seller.name_en}". يمكنك الآن نشر منتجاتك.`,
      type: 'seller_verified',
      reference_id: sellerId,
    });
  }

  try {
    await (supabaseAdmin as any).from('admin_audit_log').insert({
      admin_id: adminId,
      action: 'approve_seller',
      target_type: 'seller',
      target_id: sellerId,
      previous_value: { verification_status: seller.verification_status },
      new_value: { verification_status: 'verified', is_active: true },
    });
  } catch {
    // audit log table may not exist in older schemas
  }

  const applicant = await getApplicantInfo(seller.owner_id);
  if (!applicant.email) {
    return {
      email: null,
      emailSent: false,
      emailError: 'Applicant email was not found on the auth account.',
    };
  }

  const emailResult = await sendSellerStatusEmail({
    to: applicant.email,
    storeName: seller.name_ku || seller.name_en || 'Your Store',
    ownerName: applicant.fullName,
    status: 'approved',
    dashboardUrl,
  });

  return {
    email: applicant.email,
    emailSent: emailResult.sent,
    emailError: emailResult.error,
  };
}

export async function rejectSellerApplication(
  sellerId: string,
  adminId: string,
  reason: string
): Promise<SellerDecisionResult> {
  if (!supabaseAdmin) throw new Error('Database is not configured.');
  if (!reason?.trim()) throw new Error('Rejection reason is required.');

  const { data: seller, error: fetchError } = await supabaseAdmin
    .from('sellers')
    .select('id, owner_id, name_en, name_ku, verification_status, is_active')
    .eq('id', sellerId)
    .maybeSingle();

  if (fetchError || !seller) throw new Error('Seller not found.');
  const currentStatus = mapVerificationToApprovalStatus(
    seller.verification_status,
    seller.is_active
  );
  validateSellerTransition(currentStatus, 'rejected');

  const { error } = await supabaseAdmin
    .from('sellers')
    .update({
      verification_status: 'rejected',
      is_active: false,
      updated_at: new Date().toISOString(),
    })
    .eq('id', sellerId);

  if (error) throw new Error(`Failed to reject seller: ${error.message}`);

  if (seller.owner_id) {
    await createNotification({
      user_id: seller.owner_id,
      title_en: 'Store Application Update',
      title_ku: 'داواکاری فرۆشگا ڕەتکرایەوە',
      title_ar: 'تحديث طلب المتجر',
      message_en: `Your store application was not approved: ${reason}`,
      message_ku: `داواکاری فرۆشگاکەت پەسەند نەکرا: ${reason}`,
      message_ar: `لم يتم قبول طلب متجرك: ${reason}`,
      type: 'seller_rejected',
      reference_id: sellerId,
    });
  }

  try {
    await (supabaseAdmin as any).from('admin_audit_log').insert({
      admin_id: adminId,
      action: 'reject_seller',
      target_type: 'seller',
      target_id: sellerId,
      previous_value: { verification_status: seller.verification_status },
      new_value: { verification_status: 'rejected', is_active: false },
      note: reason,
    });
  } catch {
    // optional audit log table
  }

  const applicant = await getApplicantInfo(seller.owner_id);
  if (!applicant.email) {
    return { email: null, emailSent: false };
  }

  const emailResult = await sendSellerStatusEmail({
    to: applicant.email,
    storeName: seller.name_ku || seller.name_en || 'Your Store',
    ownerName: applicant.fullName,
    status: 'rejected',
    reason,
    dashboardUrl: '',
  });

  return {
    email: applicant.email,
    emailSent: emailResult.sent,
    emailError: emailResult.error,
  };
}

export async function suspendSellerApplication(
  sellerId: string,
  adminId: string,
  reason?: string
): Promise<SellerDecisionResult> {
  if (!supabaseAdmin) throw new Error('Database is not configured.');

  const { data: seller, error: fetchError } = await supabaseAdmin
    .from('sellers')
    .select('id, owner_id, name_en, name_ku, verification_status, is_active')
    .eq('id', sellerId)
    .maybeSingle();

  if (fetchError || !seller) throw new Error('Seller not found.');
  const currentStatus = mapVerificationToApprovalStatus(
    seller.verification_status,
    seller.is_active
  );
  validateSellerTransition(currentStatus, 'suspended');

  const { error } = await supabaseAdmin
    .from('sellers')
    .update({
      verification_status: 'suspended',
      is_active: false,
      updated_at: new Date().toISOString(),
    })
    .eq('id', sellerId);

  if (error) throw new Error(`Failed to suspend seller: ${error.message}`);

  try {
    await (supabaseAdmin as any).from('admin_audit_log').insert({
      admin_id: adminId,
      action: 'suspend_seller',
      target_type: 'seller',
      target_id: sellerId,
      previous_value: { verification_status: seller.verification_status },
      new_value: { verification_status: 'suspended', is_active: false },
      note: reason || null,
    });
  } catch {
    // optional audit log table
  }

  const applicant = await getApplicantInfo(seller.owner_id);
  if (!applicant.email) {
    return { email: null, emailSent: false };
  }

  const emailResult = await sendSellerStatusEmail({
    to: applicant.email,
    storeName: seller.name_ku || seller.name_en || 'Your Store',
    ownerName: applicant.fullName,
    status: 'suspended',
    reason,
    dashboardUrl: '',
  });

  return {
    email: applicant.email,
    emailSent: emailResult.sent,
    emailError: emailResult.error,
  };
}
