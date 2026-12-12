/**
 * Supabase PostgreSQL Full Database Schema & Super Admin Provisioning SQL Generator
 * Generates ready-to-run SQL for the Supabase SQL Editor.
 */

export interface SqlGeneratorOptions {
  adminName: string;
  adminEmail: string;
  adminPassword: string;
}

export function generateSupabaseSetupSql(options: SqlGeneratorOptions): string {
  const adminName = (options.adminName || 'Administrator').replace(/'/g, "''");
  const adminEmail = (options.adminEmail || 'admin@example.com').trim().toLowerCase().replace(/'/g, "''");
  const adminPassword = (options.adminPassword || 'Admin@2026#').replace(/'/g, "''");

  return `-- ==========================================================
-- SMARTKHATA PRO / KHATAPRO — COMPLETE DATABASE SCHEMA
-- Full Database Setup + 18 Operational Tables + Super Admin Provisioning
-- INSTRUCTIONS: Copy this entire script, paste into Supabase SQL Editor, and click "Run".
-- ==========================================================

-- 1. Enable Required Extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==========================================================
-- 2. CREATE ALL OPERATIONAL APPLICATION TABLES
-- ==========================================================

-- 2.1 Profiles Table (Extends Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL DEFAULT 'Business Owner',
  email TEXT NOT NULL,
  phone TEXT DEFAULT '',
  role TEXT NOT NULL DEFAULT 'merchant',
  avatar_url TEXT DEFAULT '',
  business_name TEXT NOT NULL DEFAULT 'SmartKhata Merchant',
  business_gst TEXT DEFAULT '',
  business_address TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.2 System Settings Table
CREATE TABLE IF NOT EXISTS public.system_settings (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  backend_provider TEXT NOT NULL DEFAULT 'supabase',
  business_name TEXT DEFAULT '',
  business_logo TEXT DEFAULT '',
  business_tagline TEXT DEFAULT 'Track Money, Manage Business, Grow Faster',
  business_phone TEXT DEFAULT '',
  business_email TEXT DEFAULT '',
  business_address TEXT DEFAULT '',
  payment_settings JSONB NOT NULL DEFAULT '{}'::jsonb,
  monthly_budget_cap NUMERIC DEFAULT 150000,
  dark_mode BOOLEAN DEFAULT FALSE,
  telegram_backup JSONB DEFAULT '{}'::jsonb,
  maintenance_mode JSONB DEFAULT '{}'::jsonb,
  beta_testing_enabled BOOLEAN DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.3 Customers Table
CREATE TABLE IF NOT EXISTS public.customers (
  id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  phone TEXT DEFAULT '',
  email TEXT DEFAULT '',
  business_name TEXT DEFAULT '',
  gst_number TEXT DEFAULT '',
  address TEXT DEFAULT '',
  city TEXT DEFAULT '',
  state TEXT DEFAULT '',
  credit_limit NUMERIC DEFAULT 0,
  outstanding_balance NUMERIC DEFAULT 0,
  category TEXT DEFAULT 'Regular',
  status TEXT DEFAULT 'active',
  rating INTEGER DEFAULT 5,
  notes TEXT DEFAULT '',
  avatar TEXT DEFAULT '',
  bank_accounts JSONB DEFAULT '[]'::jsonb,
  upi_details JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, user_id)
);

-- 2.4 Transactions Table (Ledger Entries)
CREATE TABLE IF NOT EXISTS public.transactions (
  id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  amount NUMERIC NOT NULL DEFAULT 0,
  date TEXT NOT NULL,
  customer_id TEXT,
  customer_name TEXT DEFAULT '',
  category TEXT DEFAULT 'General',
  payment_mode TEXT DEFAULT 'upi',
  note TEXT DEFAULT '',
  tags TEXT[] DEFAULT ARRAY[]::TEXT[],
  attachments TEXT[] DEFAULT ARRAY[]::TEXT[],
  reference_no TEXT DEFAULT '',
  status TEXT DEFAULT 'completed',
  created_by TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (id, user_id)
);

-- 2.5 Products Table (Inventory & Items)
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  sku TEXT DEFAULT '',
  barcode TEXT DEFAULT '',
  category TEXT DEFAULT 'General',
  purchase_price NUMERIC DEFAULT 0,
  selling_price NUMERIC DEFAULT 0,
  current_stock NUMERIC DEFAULT 0,
  min_stock NUMERIC DEFAULT 0,
  unit TEXT DEFAULT 'pcs',
  supplier TEXT DEFAULT '',
  location TEXT DEFAULT '',
  image_url TEXT DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, user_id)
);

-- 2.6 Invoices Table (Billing, Quotations, Sales & Purchase)
CREATE TABLE IF NOT EXISTS public.invoices (
  id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  invoice_number TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'sales',
  customer_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT DEFAULT '',
  customer_gst TEXT DEFAULT '',
  customer_address TEXT DEFAULT '',
  issue_date TEXT NOT NULL,
  due_date TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal NUMERIC NOT NULL DEFAULT 0,
  discount_amount NUMERIC DEFAULT 0,
  tax_amount NUMERIC DEFAULT 0,
  cgst NUMERIC DEFAULT 0,
  sgst NUMERIC DEFAULT 0,
  igst NUMERIC DEFAULT 0,
  total NUMERIC NOT NULL DEFAULT 0,
  paid_amount NUMERIC DEFAULT 0,
  status TEXT DEFAULT 'unpaid',
  payment_date TEXT,
  receipt_url TEXT,
  receipt_name TEXT,
  receipt_type TEXT,
  status_history JSONB DEFAULT '[]'::jsonb,
  applied_charges JSONB DEFAULT '[]'::jsonb,
  notes TEXT,
  terms TEXT,
  upi_payment_qr TEXT,
  stock_deducted BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, user_id)
);

-- 2.7 Expenses Table
CREATE TABLE IF NOT EXISTS public.expenses (
  id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  amount NUMERIC NOT NULL DEFAULT 0,
  category TEXT DEFAULT 'General',
  date TEXT NOT NULL,
  payment_mode TEXT DEFAULT 'cash',
  notes TEXT,
  receipt_url TEXT,
  receipt_urls TEXT[] DEFAULT ARRAY[]::TEXT[],
  is_recurring BOOLEAN DEFAULT FALSE,
  recurring_frequency TEXT,
  tags TEXT[] DEFAULT ARRAY[]::TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, user_id)
);

-- 2.8 Savings Goals Table
CREATE TABLE IF NOT EXISTS public.savings_goals (
  id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  target_amount NUMERIC NOT NULL DEFAULT 0,
  current_amount NUMERIC NOT NULL DEFAULT 0,
  category TEXT DEFAULT 'Emergency Fund',
  deadline TEXT NOT NULL,
  notes TEXT,
  icon TEXT,
  document_url TEXT,
  document_name TEXT,
  document_type TEXT,
  deposits JSONB DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, user_id)
);

-- 2.9 Payment Reminders Table
CREATE TABLE IF NOT EXISTS public.payment_reminders (
  id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT DEFAULT '',
  customer_email TEXT DEFAULT '',
  amount NUMERIC NOT NULL DEFAULT 0,
  due_date TEXT NOT NULL,
  reminder_type TEXT DEFAULT 'upcoming',
  channels TEXT[] DEFAULT ARRAY['sms']::TEXT[],
  status TEXT DEFAULT 'pending',
  sent_at TIMESTAMPTZ,
  message_template TEXT DEFAULT '',
  note TEXT,
  transaction_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, user_id)
);

-- 2.10 Documents Vault Table
CREATE TABLE IF NOT EXISTS public.documents (
  id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT DEFAULT 'general',
  file_url TEXT NOT NULL,
  file_type TEXT DEFAULT '',
  file_size TEXT DEFAULT '',
  related_entity_id TEXT,
  related_entity_name TEXT,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, user_id)
);

-- 2.11 Notes Table
CREATE TABLE IF NOT EXISTS public.notes (
  id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  reminder_date TEXT,
  reminder_time TEXT,
  category TEXT DEFAULT 'General',
  color TEXT DEFAULT 'amber',
  is_pinned BOOLEAN DEFAULT FALSE,
  attached_image TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, user_id)
);

-- 2.12 Tasks Table
CREATE TABLE IF NOT EXISTS public.tasks (
  id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT DEFAULT '',
  is_completed BOOLEAN DEFAULT FALSE,
  due_date TEXT,
  reminder_date TEXT,
  reminder_time TEXT,
  priority TEXT DEFAULT 'medium',
  category TEXT DEFAULT 'General',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  PRIMARY KEY (id, user_id)
);

-- 2.13 Password Manager Table
CREATE TABLE IF NOT EXISTS public.passwords (
  id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  app_name TEXT NOT NULL,
  username TEXT NOT NULL,
  password TEXT NOT NULL,
  recovery_key TEXT,
  attached_image TEXT,
  website_url TEXT,
  notes TEXT,
  category TEXT DEFAULT 'Business',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, user_id)
);

-- 2.14 Authenticators (2FA TOTP Accounts) Table
CREATE TABLE IF NOT EXISTS public.authenticators (
  id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  issuer TEXT NOT NULL,
  account_name TEXT NOT NULL,
  secret TEXT NOT NULL,
  category TEXT DEFAULT 'Other',
  notes TEXT,
  period INT DEFAULT 30,
  digits INT DEFAULT 6,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, user_id)
);

-- 2.15 Customer Drive Folders Table
CREATE TABLE IF NOT EXISTS public.customer_drive_folders (
  id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL,
  name TEXT NOT NULL,
  color TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, user_id)
);

-- 2.15 Customer Drive Files Table
CREATE TABLE IF NOT EXISTS public.customer_drive_files (
  id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  customer_id TEXT NOT NULL,
  name TEXT NOT NULL,
  size BIGINT DEFAULT 0,
  type TEXT DEFAULT '',
  mime_type TEXT,
  url TEXT,
  data_url TEXT NOT NULL,
  folder_id TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (id, user_id)
);

-- 2.16 Google Drive Tokens Table
CREATE TABLE IF NOT EXISTS public.google_drive_tokens (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  encrypted_tokens TEXT NOT NULL,
  google_email TEXT,
  folder_id TEXT,
  backups_folder_id TEXT,
  manifest_folder_id TEXT,
  docs_folder_id TEXT,
  is_connected BOOLEAN DEFAULT TRUE,
  last_connected_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.17 Google Drive Backups History Table
CREATE TABLE IF NOT EXISTS public.google_drive_backups (
  id TEXT PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  drive_file_id TEXT NOT NULL,
  filename TEXT NOT NULL,
  size_bytes BIGINT DEFAULT 0,
  record_counts JSONB DEFAULT '{}'::jsonb,
  manifest_version TEXT DEFAULT '2.0.0',
  status TEXT NOT NULL DEFAULT 'success',
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.18 Global Config & Branding Table
CREATE TABLE IF NOT EXISTS public.global_config (
  id TEXT PRIMARY KEY DEFAULT 'global_config',
  maintenance_mode JSONB DEFAULT '{}'::jsonb,
  beta_testing_enabled BOOLEAN DEFAULT FALSE,
  branding JSONB DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2.19 Active User Devices & Login Sessions Table
CREATE TABLE IF NOT EXISTS public.user_devices (
  id TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_name TEXT NOT NULL,
  device_type TEXT DEFAULT 'desktop',
  browser TEXT DEFAULT '',
  os TEXT DEFAULT '',
  ip TEXT DEFAULT '',
  location TEXT DEFAULT '',
  last_active TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_revoked BOOLEAN DEFAULT FALSE,
  PRIMARY KEY (id, user_id)
);

-- ==========================================================
-- 2.20 Schema Upgrades & Alignment for Existing Deployments
-- ==========================================================
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'transactions_type_check') THEN
    ALTER TABLE public.transactions DROP CONSTRAINT transactions_type_check;
  END IF;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS customer_name TEXT DEFAULT '';
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS created_by TEXT DEFAULT '';
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS reference_no TEXT DEFAULT '';
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS bill_number TEXT DEFAULT '';
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS note TEXT DEFAULT '';
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS description TEXT DEFAULT '';
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS attachments TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE public.transactions ADD COLUMN IF NOT EXISTS invoice_id TEXT;

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS full_name TEXT DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN DEFAULT FALSE;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS blocked_reason TEXT;

ALTER TABLE public.products ADD COLUMN IF NOT EXISTS images TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS image_url TEXT DEFAULT '';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS mrp NUMERIC DEFAULT 0;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS min_stock_alert NUMERIC DEFAULT 0;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS min_stock NUMERIC DEFAULT 0;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE;

ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS invoice_date TEXT;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS issue_date TEXT;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS grand_total NUMERIC DEFAULT 0;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS total NUMERIC DEFAULT 0;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS payment_status TEXT DEFAULT 'unpaid';
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS total_tax NUMERIC DEFAULT 0;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS tax_amount NUMERIC DEFAULT 0;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS discount_amount NUMERIC DEFAULT 0;
ALTER TABLE public.invoices ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS receipt_urls TEXT[] DEFAULT ARRAY[]::TEXT[];
ALTER TABLE public.expenses ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT ARRAY[]::TEXT[];

ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS bank_accounts JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.customers ADD COLUMN IF NOT EXISTS upi_details JSONB DEFAULT '[]'::jsonb;

ALTER TABLE public.savings_goals ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();
ALTER TABLE public.savings_goals ADD COLUMN IF NOT EXISTS deposits JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.savings_goals ADD COLUMN IF NOT EXISTS document_url TEXT;
ALTER TABLE public.savings_goals ADD COLUMN IF NOT EXISTS document_name TEXT;
ALTER TABLE public.savings_goals ADD COLUMN IF NOT EXISTS document_type TEXT;

ALTER TABLE public.payment_reminders ADD COLUMN IF NOT EXISTS custom_message TEXT DEFAULT '';
ALTER TABLE public.payment_reminders ADD COLUMN IF NOT EXISTS sent_history JSONB DEFAULT '[]'::jsonb;
ALTER TABLE public.payment_reminders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

ALTER TABLE public.notes ADD COLUMN IF NOT EXISTS content TEXT DEFAULT '';
ALTER TABLE public.notes ADD COLUMN IF NOT EXISTS is_locked BOOLEAN DEFAULT FALSE;
ALTER TABLE public.notes ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT ARRAY[]::TEXT[];

ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS completed BOOLEAN DEFAULT FALSE;
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS is_completed BOOLEAN DEFAULT FALSE;
ALTER TABLE public.tasks ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT ARRAY[]::TEXT[];

ALTER TABLE public.passwords ADD COLUMN IF NOT EXISTS title TEXT DEFAULT '';
ALTER TABLE public.passwords ADD COLUMN IF NOT EXISTS password_encrypted TEXT DEFAULT '';
ALTER TABLE public.passwords ADD COLUMN IF NOT EXISTS url TEXT;
ALTER TABLE public.passwords ADD COLUMN IF NOT EXISTS is_favorite BOOLEAN DEFAULT FALSE;

ALTER TABLE public.authenticators ADD COLUMN IF NOT EXISTS secret_encrypted TEXT DEFAULT '';
ALTER TABLE public.authenticators ADD COLUMN IF NOT EXISTS icon TEXT;

ALTER TABLE public.customer_drive_folders ADD COLUMN IF NOT EXISTS folder_id TEXT DEFAULT '';
ALTER TABLE public.customer_drive_folders ADD COLUMN IF NOT EXISTS folder_name TEXT DEFAULT 'Folder';

ALTER TABLE public.customer_drive_files ADD COLUMN IF NOT EXISTS file_id TEXT DEFAULT '';
ALTER TABLE public.customer_drive_files ADD COLUMN IF NOT EXISTS file_name TEXT DEFAULT '';
ALTER TABLE public.customer_drive_files ADD COLUMN IF NOT EXISTS file_size BIGINT DEFAULT 0;
ALTER TABLE public.customer_drive_files ADD COLUMN IF NOT EXISTS mime_type TEXT;
ALTER TABLE public.customer_drive_files ADD COLUMN IF NOT EXISTS view_link TEXT DEFAULT '';
ALTER TABLE public.customer_drive_files ALTER COLUMN data_url DROP NOT NULL;

-- Create public storage bucket for attachments & avatars
INSERT INTO storage.buckets (id, name, public)
VALUES ('khatapro-media', 'khatapro-media', true)
ON CONFLICT (id) DO NOTHING;

-- ==========================================================
-- 3. ENABLE ROW LEVEL SECURITY (RLS) POLICIES
-- ==========================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.savings_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.passwords ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.authenticators ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_drive_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_drive_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.google_drive_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.google_drive_backups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.global_config ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  DROP POLICY IF EXISTS "profiles_user_isolation" ON public.profiles;
  CREATE POLICY "profiles_user_isolation" ON public.profiles FOR ALL USING (auth.uid() = id OR auth.role() = 'service_role') WITH CHECK (auth.uid() = id OR auth.role() = 'service_role');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "system_settings_isolation" ON public.system_settings;
  CREATE POLICY "system_settings_isolation" ON public.system_settings FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role') WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "customers_isolation" ON public.customers;
  CREATE POLICY "customers_isolation" ON public.customers FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role') WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "transactions_isolation" ON public.transactions;
  CREATE POLICY "transactions_isolation" ON public.transactions FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role') WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "products_isolation" ON public.products;
  CREATE POLICY "products_isolation" ON public.products FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role') WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "invoices_isolation" ON public.invoices;
  CREATE POLICY "invoices_isolation" ON public.invoices FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role') WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "expenses_isolation" ON public.expenses;
  CREATE POLICY "expenses_isolation" ON public.expenses FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role') WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "savings_goals_isolation" ON public.savings_goals;
  CREATE POLICY "savings_goals_isolation" ON public.savings_goals FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role') WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "payment_reminders_isolation" ON public.payment_reminders;
  CREATE POLICY "payment_reminders_isolation" ON public.payment_reminders FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role') WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "documents_isolation" ON public.documents;
  CREATE POLICY "documents_isolation" ON public.documents FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role') WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "notes_isolation" ON public.notes;
  CREATE POLICY "notes_isolation" ON public.notes FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role') WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "tasks_isolation" ON public.tasks;
  CREATE POLICY "tasks_isolation" ON public.tasks FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role') WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "passwords_isolation" ON public.passwords;
  CREATE POLICY "passwords_isolation" ON public.passwords FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role') WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "authenticators_isolation" ON public.authenticators;
  CREATE POLICY "authenticators_isolation" ON public.authenticators FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role') WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "global_config_read" ON public.global_config;
  CREATE POLICY "global_config_read" ON public.global_config FOR SELECT USING (true);
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "user_devices_isolation" ON public.user_devices;
  CREATE POLICY "user_devices_isolation" ON public.user_devices FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role') WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "customer_drive_folders_isolation" ON public.customer_drive_folders;
  CREATE POLICY "customer_drive_folders_isolation" ON public.customer_drive_folders FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role') WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "customer_drive_files_isolation" ON public.customer_drive_files;
  CREATE POLICY "customer_drive_files_isolation" ON public.customer_drive_files FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role') WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "google_drive_tokens_isolation" ON public.google_drive_tokens;
  CREATE POLICY "google_drive_tokens_isolation" ON public.google_drive_tokens FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role') WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DO $$ BEGIN
  DROP POLICY IF EXISTS "google_drive_backups_isolation" ON public.google_drive_backups;
  CREATE POLICY "google_drive_backups_isolation" ON public.google_drive_backups FOR ALL USING (auth.uid() = user_id OR auth.role() = 'service_role') WITH CHECK (auth.uid() = user_id OR auth.role() = 'service_role');
EXCEPTION WHEN OTHERS THEN NULL; END $$;

-- ==========================================================
-- 4. PERFORMANCE OPTIMIZATION INDEXES
-- ==========================================================
CREATE INDEX IF NOT EXISTS idx_customers_user_id ON public.customers(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_user_id ON public.transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_customer ON public.transactions(customer_id);
CREATE INDEX IF NOT EXISTS idx_invoices_user_id ON public.invoices(user_id);
CREATE INDEX IF NOT EXISTS idx_products_user_id ON public.products(user_id);
CREATE INDEX IF NOT EXISTS idx_expenses_user_id ON public.expenses(user_id);
CREATE INDEX IF NOT EXISTS idx_savings_user_id ON public.savings_goals(user_id);
CREATE INDEX IF NOT EXISTS idx_reminders_user_id ON public.payment_reminders(user_id);
CREATE INDEX IF NOT EXISTS idx_documents_user_id ON public.documents(user_id);
CREATE INDEX IF NOT EXISTS idx_notes_user_id ON public.notes(user_id);
CREATE INDEX IF NOT EXISTS idx_tasks_user_id ON public.tasks(user_id);
CREATE INDEX IF NOT EXISTS idx_passwords_user_id ON public.passwords(user_id);
CREATE INDEX IF NOT EXISTS idx_authenticators_user_id ON public.authenticators(user_id);
CREATE INDEX IF NOT EXISTS idx_user_devices_user_id ON public.user_devices(user_id);

-- ==========================================================
-- 5. TRIGGER FOR AUTOMATIC PROFILE CREATION
-- ==========================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, name, email, business_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', 'Business Owner'),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'business_name', 'SmartKhata Merchant'),
    CASE 
      WHEN LOWER(NEW.email) = LOWER('${adminEmail}') THEN 'super_admin'
      ELSE COALESCE(NEW.raw_user_meta_data->>'role', 'merchant')
    END
  )
  ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email,
      role = CASE WHEN LOWER(EXCLUDED.email) = LOWER('${adminEmail}') THEN 'super_admin' ELSE public.profiles.role END;

  INSERT INTO public.system_settings (user_id, business_name, business_email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'business_name', 'SmartKhata Merchant'),
    NEW.email
  )
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM anon;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM authenticated;
DO $$ BEGIN
  GRANT EXECUTE ON FUNCTION public.handle_new_user() TO supabase_auth_admin;
  GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;
EXCEPTION WHEN OTHERS THEN NULL; END $$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE PROCEDURE public.handle_new_user();

-- ==========================================================
-- 6. PROVISION SUPER ADMIN ACCOUNT & INITIAL CONFIG
-- User Name: ${adminName}
-- Email: ${adminEmail}
-- Role: super_admin
-- ==========================================================
DO $$
DECLARE
  v_user_id UUID;
  v_email TEXT := '${adminEmail}';
  v_password TEXT := '${adminPassword}';
  v_name TEXT := '${adminName}';
  v_encrypted_pw TEXT;
BEGIN
  -- Generate secure bcrypt hash with pgcrypto
  v_encrypted_pw := crypt(v_password, gen_salt('bf'));

  -- Check if user already exists in auth.users
  IF EXISTS (SELECT 1 FROM auth.users WHERE email = v_email) THEN
    SELECT id INTO v_user_id FROM auth.users WHERE email = v_email;

    UPDATE auth.users 
    SET encrypted_password = v_encrypted_pw,
        raw_user_meta_data = jsonb_build_object('name', v_name, 'role', 'super_admin'),
        raw_app_meta_data = '{"provider":"email","providers":["email"]}'::jsonb,
        email_confirmed_at = COALESCE(email_confirmed_at, NOW()),
        updated_at = NOW()
    WHERE id = v_user_id;

    -- Ensure record exists in public.profiles with super_admin privileges
    INSERT INTO public.profiles (id, name, email, role, business_name)
    VALUES (v_user_id, v_name, v_email, 'super_admin', 'Admin Headquarters')
    ON CONFLICT (id) DO UPDATE 
    SET role = 'super_admin',
        name = EXCLUDED.name,
        email = EXCLUDED.email,
        updated_at = NOW();

    -- Ensure system settings record
    INSERT INTO public.system_settings (user_id, business_name, business_email)
    VALUES (v_user_id, 'Admin Headquarters', v_email)
    ON CONFLICT (user_id) DO NOTHING;

    RAISE NOTICE 'SUCCESS: Super Admin account (%) updated with super_admin role and password!', v_email;
  ELSE
    RAISE NOTICE 'SUCCESS: All operational tables, security policies, and triggers are ready! You can now register as % on the website and your account will automatically be created as Super Admin.', v_email;
  END IF;

  -- Ensure global_config table has base record
  INSERT INTO public.global_config (id, maintenance_mode, branding)
  VALUES ('global_config', '{"allowNewRegistrations": true}'::jsonb, '{}'::jsonb)
  ON CONFLICT (id) DO NOTHING;
END $$;
`;
}
