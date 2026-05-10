CREATE POLICY "Main profile can update beats"
ON storage.objects
FOR UPDATE
TO authenticated
USING (bucket_id = 'beats' AND public.is_main_profile(auth.uid()))
WITH CHECK (bucket_id = 'beats' AND public.is_main_profile(auth.uid()));