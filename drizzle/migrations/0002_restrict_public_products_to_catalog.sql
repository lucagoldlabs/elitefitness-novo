CREATE OR REPLACE FUNCTION public.is_public_catalog_product(product_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.products p
    WHERE p.id = product_id
  ) AND NOT EXISTS (
    SELECT 1
    FROM public.store_settings s
    CROSS JOIN LATERAL jsonb_array_elements_text(
      CASE WHEN jsonb_typeof(s.data->'produtos_excluidos') = 'array'
        THEN s.data->'produtos_excluidos'
        ELSE '[]'::jsonb
      END
    ) AS excluded(product_id)
    WHERE s.id = 1 AND excluded.product_id = $1
  );
$function$;
REVOKE ALL ON FUNCTION public.is_public_catalog_product(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_public_catalog_product(text) TO anon, authenticated, service_role;
ALTER POLICY public_products ON public.products
  TO anon, authenticated
  USING (public.is_public_catalog_product(id));