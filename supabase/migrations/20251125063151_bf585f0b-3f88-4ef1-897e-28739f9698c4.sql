-- Add material_preferences column to user_profiles table
ALTER TABLE user_profiles 
ADD COLUMN IF NOT EXISTS material_preferences text[] DEFAULT '{}';