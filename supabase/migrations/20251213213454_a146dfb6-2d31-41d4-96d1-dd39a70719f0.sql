-- Add UPDATE policy for product_analyses
CREATE POLICY "Users can update their own analyses"
ON public.product_analyses
FOR UPDATE
USING (profile_id IN (
  SELECT user_profiles.id
  FROM user_profiles
  WHERE user_profiles.user_id = auth.uid()
));

-- Add DELETE policy for product_analyses
CREATE POLICY "Users can delete their own analyses"
ON public.product_analyses
FOR DELETE
USING (profile_id IN (
  SELECT user_profiles.id
  FROM user_profiles
  WHERE user_profiles.user_id = auth.uid()
));