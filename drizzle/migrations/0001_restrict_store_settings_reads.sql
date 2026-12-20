DROP POLICY IF EXISTS public_settings ON public.store_settings;
REVOKE SELECT ON public.store_settings FROM anon;