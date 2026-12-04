-- ==============================================================================
-- Run this in Supabase Dashboard -> SQL Editor to create the missing tables
-- expected by the Admin Panel & Notifications system:
--   - public.notifications
--   - public.suppliers
--   - public.supplier_applications
--   - public.admin_audit_log
--   - public.sellers.approval_status (synced with verification_status)
-- ==============================================================================

-- 1. Notifications table
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title_en TEXT NOT NULL,
  title_ku TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  message_en TEXT NOT NULL,
  message_ku TEXT NOT NULL,
  message_ar TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'general',
  reference_id TEXT,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read ON public.notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON public.notifications(created_at DESC);

ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notifications_owner_all ON public.notifications;
CREATE POLICY notifications_owner_all ON public.notifications
  FOR ALL USING (user_id = auth.uid() OR auth.role() = 'service_role');

-- 2. Suppliers table
CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL,
  business_type TEXT NOT NULL CHECK (
    business_type IN ('manufacturer', 'wholesaler', 'distributor', 'importer', 'supplier')
  ),
  contact_person TEXT,
  email TEXT,
  phone TEXT NOT NULL,
  country TEXT NOT NULL DEFAULT 'Iraq',
  city TEXT NOT NULL,
  address TEXT,
  description TEXT,
  category_slugs TEXT[] NOT NULL DEFAULT '{}',
  website TEXT,
  logo_url TEXT,
  verification_status TEXT NOT NULL DEFAULT 'pending' CHECK (
    verification_status IN ('pending', 'verified', 'rejected', 'suspended')
  ),
  is_active BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS suppliers_public_or_owner_select ON public.suppliers;
CREATE POLICY suppliers_public_or_owner_select
  ON public.suppliers
  FOR SELECT
  TO anon, authenticated
  USING (
    (is_active AND verification_status = 'verified')
    OR owner_id = auth.uid()
  );

GRANT SELECT ON public.suppliers TO anon, authenticated;

-- 3. Supplier Applications table (used by Admin Panel)
CREATE TABLE IF NOT EXISTS public.supplier_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  business_name TEXT NOT NULL,
  business_type TEXT,
  contact_person TEXT,
  email TEXT,
  phone TEXT,
  country TEXT DEFAULT 'Iraq',
  governorate TEXT,
  city TEXT,
  address TEXT,
  description TEXT,
  category_slugs TEXT[] NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'approved', 'rejected', 'suspended')
  ),
  verification_status TEXT NOT NULL DEFAULT 'pending',
  rejection_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.supplier_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS supplier_applications_service_all ON public.supplier_applications;
CREATE POLICY supplier_applications_service_all
  ON public.supplier_applications
  FOR ALL
  USING (owner_id = auth.uid() OR auth.role() = 'service_role');

-- 4. Admin Audit Log table
CREATE TABLE IF NOT EXISTS public.admin_audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  previous_value JSONB,
  new_value JSONB,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_audit_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS admin_audit_service_all ON public.admin_audit_log;
CREATE POLICY admin_audit_service_all
  ON public.admin_audit_log
  FOR ALL USING (auth.role() = 'service_role');

-- 5. Sync approval_status column on sellers if missing
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'sellers' AND column_name = 'approval_status'
  ) THEN
    ALTER TABLE public.sellers
      ADD COLUMN approval_status TEXT NOT NULL DEFAULT 'pending'
        CHECK (approval_status IN ('pending', 'approved', 'rejected', 'suspended'));
    UPDATE public.sellers SET approval_status = 'approved' WHERE verification_status = 'verified';
    UPDATE public.sellers SET approval_status = 'pending'  WHERE verification_status != 'verified';
  END IF;
END $$;

-- Reload PostgREST schema cache so Supabase API sees the new tables immediately
NOTIFY pgrst, 'reload schema';
