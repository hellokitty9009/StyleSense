-- Add new columns for top and bottom wear sizes
ALTER TABLE public.user_profiles 
  ADD COLUMN top_wear_size text,
  ADD COLUMN bottom_wear_size text;

-- Copy existing usual_size to top_wear_size for backward compatibility
UPDATE public.user_profiles 
SET top_wear_size = usual_size, 
    bottom_wear_size = usual_size 
WHERE usual_size IS NOT NULL;

-- Make new columns required after data migration
ALTER TABLE public.user_profiles 
  ALTER COLUMN top_wear_size SET NOT NULL,
  ALTER COLUMN bottom_wear_size SET NOT NULL;

-- Drop old column
ALTER TABLE public.user_profiles DROP COLUMN usual_size;