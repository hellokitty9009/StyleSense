-- Drop the existing check constraint
ALTER TABLE public.user_profiles DROP CONSTRAINT IF EXISTS user_profiles_gender_check;

-- Update existing gender values from 'men'/'women' to 'male'/'female'
UPDATE public.user_profiles 
SET gender = 'male' 
WHERE gender = 'men';

UPDATE public.user_profiles 
SET gender = 'female' 
WHERE gender = 'women';

-- Add new check constraint with updated values
ALTER TABLE public.user_profiles 
ADD CONSTRAINT user_profiles_gender_check 
CHECK (gender IN ('male', 'female'));