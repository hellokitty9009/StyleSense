-- Update the height_unit check constraint to allow both 'ft', 'ft-in', and 'cm' values
ALTER TABLE user_profiles DROP CONSTRAINT IF EXISTS user_profiles_height_unit_check;

ALTER TABLE user_profiles ADD CONSTRAINT user_profiles_height_unit_check 
CHECK (height_unit IN ('cm', 'ft', 'ft-in'));