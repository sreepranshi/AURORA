-- rls_security_checks.sql
-- PostgreSQL RLS, trigger, deletion matrix, and user_code verification script.
-- Run inside a rolled-back transaction against a seeded database:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/supabase/tests/rls_security_checks.sql

BEGIN;

-- 1. Verify empty user_code triggers USR-XXX-NNN generation on INSERT
INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, confirmation_token, recovery_token, email_change_token_new, email_change, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
VALUES (
  '99999999-9999-4999-8999-999999999001',
  '00000000-0000-0000-0000-000000000000',
  'authenticated', 'authenticated',
  'test.trigger@aurora-intel.org',
  crypt('AuroraSec#2026', gen_salt('bf')),
  now(), '', '', '', '',
  '{"provider":"email","providers":["email"]}'::jsonb,
  '{}'::jsonb,
  now(), now()
);

INSERT INTO public.profiles (id, user_code, name, initials, email, role, status, department)
VALUES (
  '99999999-9999-4999-8999-999999999001',
  '',
  'Test Trigger User',
  'TT',
  'test.trigger@aurora-intel.org',
  'Analyst',
  'Active',
  'Threat Hunting'
);

DO $$
DECLARE
  v_code TEXT;
  v_settings_count INT;
BEGIN
  SELECT user_code INTO v_code FROM public.profiles WHERE id = '99999999-9999-4999-8999-999999999001';
  IF v_code IS NULL OR v_code !~ '^USR-ANL-\d{3,}$' THEN
    RAISE EXCEPTION 'Expected generated USR-ANL-NNN user_code, got: %', v_code;
  END IF;

  SELECT COUNT(*) INTO v_settings_count FROM public.user_settings WHERE user_id = '99999999-9999-4999-8999-999999999001';
  IF v_settings_count <> 1 THEN
    RAISE EXCEPTION 'Expected automatic user_settings row, found %', v_settings_count;
  END IF;
END $$;

-- 2. Verify deactivated user (USR-ANL-003) is blocked by RLS & analytics RPCs even with valid JWT claims
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '44444444-4444-4444-8444-444444444003', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);

DO $$
DECLARE
  v_threat_count INT;
  v_denied BOOLEAN := false;
BEGIN
  SELECT COUNT(*) INTO v_threat_count FROM public.threats;
  IF v_threat_count <> 0 THEN
    RAISE EXCEPTION 'Deactivated user should see 0 threats via RLS, saw %', v_threat_count;
  END IF;

  BEGIN
    PERFORM public.get_analytics_snapshot('30d', 'All Threat Vectors');
  EXCEPTION WHEN OTHERS THEN
    v_denied := true;
  END;

  IF NOT v_denied THEN
    RAISE EXCEPTION 'Expected deactivated user call to get_analytics_snapshot to be rejected';
  END IF;
END $$;

RESET ROLE;

-- 3. Verify Viewer cannot read activity_logs or delete any record
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '33333333-3333-4333-8333-333333333019', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);

DO $$
DECLARE
  v_log_count INT;
  v_deleted INT;
BEGIN
  SELECT COUNT(*) INTO v_log_count FROM public.activity_logs;
  IF v_log_count <> 0 THEN
    RAISE EXCEPTION 'Viewer should see 0 activity_logs, saw %', v_log_count;
  END IF;

  DELETE FROM public.threats WHERE id = 'THR-2026-0412';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  IF v_deleted <> 0 THEN
    RAISE EXCEPTION 'Viewer deleted % threat rows (expected 0)', v_deleted;
  END IF;
END $$;

RESET ROLE;

-- 4. Verify Analyst can delete a threat/incident, but CANNOT delete an organisation
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '22222222-2222-4222-8222-222222222006', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);

DO $$
DECLARE
  v_deleted INT;
BEGIN
  DELETE FROM public.organisations WHERE id = 'ORG-1042';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  IF v_deleted <> 0 THEN
    RAISE EXCEPTION 'Analyst must not delete organisations, deleted %', v_deleted;
  END IF;

  DELETE FROM public.threats WHERE id = 'THR-2026-028';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  IF v_deleted <> 1 THEN
    RAISE EXCEPTION 'Analyst should be able to delete threat, deleted %', v_deleted;
  END IF;
END $$;

RESET ROLE;

-- 5. Verify Admin CAN delete an organisation, CANNOT modify another Admin's role, and CANNOT mutate activity_logs
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '11111111-1111-4111-8111-111111111014', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);

DO $$
DECLARE
  v_deleted INT;
  v_locked BOOLEAN := false;
  v_immutable BOOLEAN := false;
BEGIN
  DELETE FROM public.organisations WHERE id = 'ORG-1002';
  GET DIAGNOSTICS v_deleted = ROW_COUNT;
  IF v_deleted <> 1 THEN
    RAISE EXCEPTION 'Admin should be able to delete organisation, deleted %', v_deleted;
  END IF;

  BEGIN
    UPDATE public.profiles SET role = 'Viewer' WHERE id = '11111111-1111-4111-8111-111111111014';
  EXCEPTION WHEN OTHERS THEN
    v_locked := true;
  END;
  IF NOT v_locked THEN
    RAISE EXCEPTION 'Expected Admin role modification to raise exception';
  END IF;

  BEGIN
    UPDATE public.activity_logs SET action = 'tampered' WHERE id = 'LOG-2026-1294';
  EXCEPTION WHEN OTHERS THEN
    v_immutable := true;
  END;
  IF NOT v_immutable THEN
    RAISE EXCEPTION 'Expected activity_logs UPDATE to raise exception';
  END IF;
END $$;

ROLLBACK;
