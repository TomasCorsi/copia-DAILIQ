ALTER TABLE public.push_subscriptions
ADD COLUMN IF NOT EXISTS expiration_time TIMESTAMP WITH TIME ZONE;

REVOKE EXECUTE ON FUNCTION public.get_partner_id(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_partner_id(UUID) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.accept_couple_invitation(TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.accept_couple_invitation(TEXT) TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.is_allowed_user() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_allowed_user() TO authenticated, service_role;

REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO service_role;

REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_updated_at() TO service_role;