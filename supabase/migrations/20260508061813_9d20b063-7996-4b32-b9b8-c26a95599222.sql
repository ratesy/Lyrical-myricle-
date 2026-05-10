-- Beats table: catalog of uploaded instrumentals
CREATE TABLE public.beats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  uploaded_by uuid NOT NULL,
  title text NOT NULL,
  storage_path text NOT NULL,
  duration_seconds numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.beats ENABLE ROW LEVEL SECURITY;

-- Helper: is the given user the main profile?
CREATE OR REPLACE FUNCTION public.is_main_profile(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = _user_id AND is_main = true
  )
$$;

CREATE POLICY "Beats viewable by everyone"
ON public.beats FOR SELECT
USING (true);

CREATE POLICY "Main profile inserts beats"
ON public.beats FOR INSERT
WITH CHECK (auth.uid() = uploaded_by AND public.is_main_profile(auth.uid()));

CREATE POLICY "Main profile deletes beats"
ON public.beats FOR DELETE
USING (public.is_main_profile(auth.uid()));

-- Storage bucket for instrumental files
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'beats',
  'beats',
  true,
  52428800, -- 50 MB
  ARRAY['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/webm', 'audio/aac', 'audio/mp4']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Beats publicly readable"
ON storage.objects FOR SELECT
USING (bucket_id = 'beats');

CREATE POLICY "Main profile uploads beats"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'beats' AND public.is_main_profile(auth.uid()));

CREATE POLICY "Main profile deletes beat files"
ON storage.objects FOR DELETE
USING (bucket_id = 'beats' AND public.is_main_profile(auth.uid()));