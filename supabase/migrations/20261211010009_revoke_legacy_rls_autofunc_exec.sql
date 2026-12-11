-- Restrict the DDL event-trigger function from client-callable API roles.
-- The postgres-owned event trigger continues to execute it for DDL commands.
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
