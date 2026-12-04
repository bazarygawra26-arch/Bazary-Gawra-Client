/**
 * Seller Feature Domain Types
 */

export type SellerApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export interface SellerApplicationRecord {
  id: string;
  userId: string;
  applicantName?: string;
  applicantEmail?: string;
  storeName: string;
  storeAddress: string;
  storeDescription: string;
  storeCategorySlug: string;
  phone: string;
  governorate: string;
  city: string;
  approvalStatus: SellerApprovalStatus;
  verificationStatus: string;
  isActive: boolean;
  rejectionReason?: string;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface SellerDecisionResult {
  email: string | null;
  emailSent: boolean;
  emailError?: string;
}

/** Allowed transitions */
export const ALLOWED_SELLER_TRANSITIONS: Record<SellerApprovalStatus, SellerApprovalStatus[]> = {
  pending: ['approved', 'rejected'],
  approved: ['suspended', 'rejected'],
  rejected: ['pending', 'approved'],
  suspended: ['approved', 'rejected'],
};
