-- Add name column to user_profiles table
ALTER TABLE user_profiles ADD COLUMN IF NOT EXISTS name TEXT;