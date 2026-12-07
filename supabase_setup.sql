-- ============================================================================
-- MIRS (MonoInsurance Refill System) — Complete Supabase SQL Setup
-- Run this entire script in Supabase -> SQL Editor -> New Query
-- ============================================================================

-- 1. Pharmacies Table (Simple Pharmacy Code + Password Login/Register)
CREATE TABLE IF NOT EXISTS public.mirs_pharmacies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_code TEXT UNIQUE NOT NULL,
  pharmacy_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Insurance Patients & Refill Records (Isolated per pharmacy_id)
CREATE TABLE IF NOT EXISTS public.mirs_patients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID NOT NULL REFERENCES public.mirs_pharmacies(id) ON DELETE CASCADE,
  national_id TEXT NOT NULL,
  patient_name TEXT DEFAULT '',
  phone_number TEXT DEFAULT '',
  approval_number TEXT DEFAULT '',
  policy_number TEXT DEFAULT '',
  insurance_company TEXT DEFAULT '',
  policy_start_date DATE,
  policy_end_date DATE,
  policy_beneficiary TEXT DEFAULT '',
  policy_beneficiary_number TEXT DEFAULT '',
  policy_class TEXT DEFAULT '',
  policy_network TEXT DEFAULT '',
  policy_deductible TEXT DEFAULT '',
  policy_max_limit TEXT DEFAULT '',
  policy_upload_date TEXT DEFAULT '',
  invoice_number TEXT DEFAULT '',
  dispensing_date DATE,
  refill_period INTEGER DEFAULT 28 CHECK (refill_period IN (28, 56, 84) OR (refill_period >= 1 AND refill_period <= 84)),
  next_refill_date DATE,
  general_note TEXT DEFAULT '',
  approvals_list JSONB DEFAULT '[]'::jsonb,
  drugs_list JSONB DEFAULT '[]'::jsonb,
  in_queue BOOLEAN DEFAULT false,
  queue_number INTEGER,
  cardcolor TEXT DEFAULT '#ffffff',
  sensor_reminder TEXT DEFAULT '',
  imported BOOLEAN DEFAULT false,
  is_blocked BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mirs_patients_pharmacy ON public.mirs_patients(pharmacy_id);
CREATE INDEX IF NOT EXISTS idx_mirs_patients_national_id ON public.mirs_patients(national_id);
CREATE INDEX IF NOT EXISTS idx_mirs_patients_next_refill ON public.mirs_patients(next_refill_date);
CREATE INDEX IF NOT EXISTS idx_mirs_patients_policy_end ON public.mirs_patients(policy_end_date);
CREATE INDEX IF NOT EXISTS idx_mirs_patients_queue ON public.mirs_patients(pharmacy_id, in_queue);

-- 3. Dispensing Queue History
CREATE TABLE IF NOT EXISTS public.mirs_queue_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID NOT NULL REFERENCES public.mirs_pharmacies(id) ON DELETE CASCADE,
  patient_id UUID,
  queue_number INTEGER,
  national_id TEXT,
  patient_name TEXT,
  phone_number TEXT,
  approval_number TEXT,
  policy_number TEXT,
  insurance_company TEXT,
  drugs_list JSONB DEFAULT '[]'::jsonb,
  action_type TEXT CHECK (action_type IN ('dispensed', 'removed')) DEFAULT 'dispensed',
  date_formatted TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mirs_history_pharmacy ON public.mirs_queue_history(pharmacy_id);

-- 4. Standalone QR Scan Sessions (Grouped items + Full QRs + Optional Invoice/ID)
CREATE TABLE IF NOT EXISTS public.mirs_qr_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID NOT NULL REFERENCES public.mirs_pharmacies(id) ON DELETE CASCADE,
  invoice_number TEXT DEFAULT '',
  national_id TEXT DEFAULT '',
  items JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_mirs_qr_pharmacy ON public.mirs_qr_sessions(pharmacy_id);

-- 5. Enable Row Level Security (RLS) with open anon policies (isolated in app by pharmacy_id)
ALTER TABLE public.mirs_pharmacies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mirs_patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mirs_queue_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mirs_qr_sessions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all MIRS pharmacies" ON public.mirs_pharmacies;
DROP POLICY IF EXISTS "Allow all MIRS patients" ON public.mirs_patients;
DROP POLICY IF EXISTS "Allow all MIRS history" ON public.mirs_queue_history;
DROP POLICY IF EXISTS "Allow all MIRS qr" ON public.mirs_qr_sessions;

CREATE POLICY "Allow all MIRS pharmacies" ON public.mirs_pharmacies FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all MIRS patients" ON public.mirs_patients FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all MIRS history" ON public.mirs_queue_history FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all MIRS qr" ON public.mirs_qr_sessions FOR ALL USING (true) WITH CHECK (true);

-- 6. Enable Realtime Sync across devices
ALTER PUBLICATION supabase_realtime ADD TABLE public.mirs_patients;
ALTER PUBLICATION supabase_realtime ADD TABLE public.mirs_queue_history;
ALTER PUBLICATION supabase_realtime ADD TABLE public.mirs_qr_sessions;

-- 7. Optional Default Pharmacy Seed
INSERT INTO public.mirs_pharmacies (pharmacy_code, pharmacy_name, password_hash)
VALUES ('PH1', 'MONO Insurance Pharmacy', '1234')
ON CONFLICT (pharmacy_code) DO NOTHING;


-- 8. Attachments Table & Storage Bucket (1-Year Retention for Images & PDFs)
CREATE TABLE IF NOT EXISTS public.mirs_attachments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pharmacy_id UUID NOT NULL REFERENCES public.mirs_pharmacies(id) ON DELETE CASCADE,
  patient_id UUID NOT NULL,
  file_name TEXT NOT NULL,
  file_type TEXT DEFAULT '',
  file_size BIGINT DEFAULT 0,
  storage_path TEXT NOT NULL,
  public_url TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ DEFAULT (now() + INTERVAL '365 days')
);

CREATE INDEX IF NOT EXISTS idx_mirs_attach_patient ON public.mirs_attachments(patient_id);
CREATE INDEX IF NOT EXISTS idx_mirs_attach_pharmacy ON public.mirs_attachments(pharmacy_id);

ALTER TABLE public.mirs_attachments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Allow all MIRS attachments" ON public.mirs_attachments;
CREATE POLICY "Allow all MIRS attachments" ON public.mirs_attachments FOR ALL USING (true) WITH CHECK (true);

ALTER PUBLICATION supabase_realtime ADD TABLE public.mirs_attachments;

-- Create Storage Bucket for MIRS Attachments (Images & PDFs)
INSERT INTO storage.buckets (id, name, public)
VALUES ('mirs_attachments', 'mirs_attachments', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public Access mirs_attachments" ON storage.objects;
CREATE POLICY "Public Access mirs_attachments" ON storage.objects
  FOR ALL USING (bucket_id = 'mirs_attachments') WITH CHECK (bucket_id = 'mirs_attachments');

-- Migration for existing databases: IA Policy Details columns
ALTER TABLE public.mirs_patients ADD COLUMN IF NOT EXISTS policy_beneficiary TEXT DEFAULT '';
ALTER TABLE public.mirs_patients ADD COLUMN IF NOT EXISTS policy_class TEXT DEFAULT '';
ALTER TABLE public.mirs_patients ADD COLUMN IF NOT EXISTS policy_network TEXT DEFAULT '';
ALTER TABLE public.mirs_patients ADD COLUMN IF NOT EXISTS policy_deductible TEXT DEFAULT '';
ALTER TABLE public.mirs_patients ADD COLUMN IF NOT EXISTS policy_max_limit TEXT DEFAULT '';
ALTER TABLE public.mirs_patients ADD COLUMN IF NOT EXISTS policy_upload_date TEXT DEFAULT '';


-- 9. Migration: Per-Pharmacy Acute Blocker Codes & Auto-Skip Setting
ALTER TABLE public.mirs_pharmacies ADD COLUMN IF NOT EXISTS acute_blocked_codes JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.mirs_pharmacies ADD COLUMN IF NOT EXISTS acute_auto_skip BOOLEAN DEFAULT false;
