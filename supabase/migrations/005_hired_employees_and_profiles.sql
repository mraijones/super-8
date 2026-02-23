-- Migration 005: Hired Employees and Profiles Enhancement
-- This creates the hired_employees table and enhances profiles for the subscription system

-- Create hired_employees table if not exists
CREATE TABLE IF NOT EXISTS hired_employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  employee_id text NOT NULL,
  hired_at timestamptz DEFAULT now(),
  status text DEFAULT 'active' CHECK (status IN ('active', 'fired', 'suspended')),
  monthly_rate decimal(10,2),
  lock_in_expiry timestamptz DEFAULT (now() + INTERVAL '30 days'),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, employee_id)
);

CREATE INDEX IF NOT EXISTS idx_hired_employees_user ON hired_employees(user_id);
CREATE INDEX IF NOT EXISTS idx_hired_employees_status ON hired_employees(status);

-- Trigger for updated_at
CREATE TRIGGER set_hired_employees_updated_at 
BEFORE UPDATE ON hired_employees 
FOR EACH ROW EXECUTE FUNCTION trigger_set_updated_at();

-- Enhance profiles table if it exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'profiles' AND table_schema = 'public') THEN
    -- Add columns if they don't exist
    ALTER TABLE profiles
      ADD COLUMN IF NOT EXISTS subscription_tier text DEFAULT 'free',
      ADD COLUMN IF NOT EXISTS stripe_customer_id text,
      ADD COLUMN IF NOT EXISTS subscription_status text DEFAULT 'inactive',
      ADD COLUMN IF NOT EXISTS subscription_id text,
      ADD COLUMN IF NOT EXISTS is_owner boolean DEFAULT false,
      ADD COLUMN IF NOT EXISTS discount_code text,
      ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();
  END IF;
END $$;

-- Create profiles table if it doesn't exist
CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text,
  subscription_tier text DEFAULT 'free',
  stripe_customer_id text,
  subscription_status text DEFAULT 'inactive',
  subscription_id text,
  is_owner boolean DEFAULT false,
  discount_code text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- RLS policies for hired_employees
ALTER TABLE hired_employees ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own hired employees" ON hired_employees;
CREATE POLICY "Users can view their own hired employees" ON hired_employees
  FOR SELECT USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own hired employees" ON hired_employees;
CREATE POLICY "Users can insert their own hired employees" ON hired_employees
  FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own hired employees" ON hired_employees;
CREATE POLICY "Users can update their own hired employees" ON hired_employees
  FOR UPDATE USING (auth.uid() = user_id);

-- RLS policies for profiles
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view their own profile" ON profiles;
CREATE POLICY "Users can view their own profile" ON profiles
  FOR SELECT USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can update their own profile" ON profiles;
CREATE POLICY "Users can update their own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

DROP POLICY IF EXISTS "Users can insert their own profile" ON profiles;
CREATE POLICY "Users can insert their own profile" ON profiles
  FOR INSERT WITH CHECK (auth.uid() = id);

-- Discount codes table
CREATE TABLE IF NOT EXISTS discount_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text UNIQUE NOT NULL,
  discount_percent integer DEFAULT 100 CHECK (discount_percent >= 0 AND discount_percent <= 100),
  is_active boolean DEFAULT true,
  max_uses integer,
  current_uses integer DEFAULT 0,
  valid_until timestamptz,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz DEFAULT now()
);

-- Insert owner discount code (100% off for the platform owner)
INSERT INTO discount_codes (code, discount_percent, is_active, max_uses)
VALUES ('OWNER2024', 100, true, 1)
ON CONFLICT (code) DO NOTHING;

COMMENT ON TABLE hired_employees IS 'Tracks which AI employees each user has hired';
COMMENT ON TABLE discount_codes IS 'Promotional and owner discount codes';
