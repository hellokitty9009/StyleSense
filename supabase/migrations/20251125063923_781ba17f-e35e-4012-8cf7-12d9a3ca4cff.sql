-- Revoke all public access from user_profiles table to prevent unauthorized access
-- This ensures that only authenticated users with proper RLS policies can access the data
REVOKE ALL ON user_profiles FROM anon, public;

-- Explicitly verify RLS is enabled (this is idempotent)
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;

-- Add a comment to document the security fix
COMMENT ON TABLE user_profiles IS 'Contains sensitive user data (weight, height, body type, gender, shopping preferences). Access restricted to authenticated users only via RLS policies.';