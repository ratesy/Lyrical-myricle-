
-- 1. Fix mutable search_path on SECURITY DEFINER functions
ALTER FUNCTION public.delete_email(text, bigint) SET search_path = public;
ALTER FUNCTION public.enqueue_email(text, jsonb) SET search_path = public;
ALTER FUNCTION public.read_email_batch(text, integer, integer) SET search_path = public;
ALTER FUNCTION public.move_to_dlq(text, text, bigint, jsonb) SET search_path = public;

-- 2. Revoke EXECUTE on internal email queue SECURITY DEFINER functions from
--    signed-in users. These should only be callable by trusted server-side
--    code using the service role key.
REVOKE EXECUTE ON FUNCTION public.delete_email(text, bigint) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enqueue_email(text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.read_email_batch(text, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) FROM PUBLIC, anon, authenticated;

-- 3. Public storage bucket — drop the broad SELECT policy so anonymous
--    clients can no longer LIST every file in the bucket. Direct public
--    URLs continue to work because the bucket is marked public.
DROP POLICY IF EXISTS "Beats publicly readable" ON storage.objects;
