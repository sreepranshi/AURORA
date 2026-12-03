-- 005_activity_logs.sql
-- Immutable system audit trail, live security notifications feed,
-- and automated audit triggers for Threat and Incident mutations.

CREATE SEQUENCE IF NOT EXISTS public.activity_log_seq START WITH 1295;

CREATE TABLE IF NOT EXISTS public.activity_logs (
  id TEXT PRIMARY KEY,
  actor_profile_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  user_name TEXT NOT NULL,
  user_code TEXT NOT NULL,
  action TEXT NOT NULL,
  record_ref TEXT NOT NULL,
  record_route TEXT,
  activity_type TEXT NOT NULL
    CHECK (activity_type IN ('Record Update', 'User Admin', 'Authentication', 'Export')),
  tone TEXT NOT NULL DEFAULT 'info'
    CHECK (tone IN ('info', 'warning', 'success', 'neutral', 'error')),
  timestamp_label TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_activity_logs_created_at ON public.activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_activity_logs_type ON public.activity_logs(activity_type);
CREATE INDEX IF NOT EXISTS idx_activity_logs_actor ON public.activity_logs(actor_profile_id);

CREATE OR REPLACE FUNCTION public.prepare_activity_log_row()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_candidate TEXT;
BEGIN
  IF NEW.id IS NULL OR btrim(NEW.id) = '' THEN
    LOOP
      v_candidate := format('LOG-2026-%s', nextval('public.activity_log_seq')::TEXT);
      EXIT WHEN NOT EXISTS (SELECT 1 FROM public.activity_logs WHERE id = v_candidate);
    END LOOP;
    NEW.id := v_candidate;
  END IF;

  IF NEW.timestamp_label IS NULL OR btrim(NEW.timestamp_label) = '' THEN
    NEW.timestamp_label := to_char(COALESCE(NEW.created_at, now()) AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS');
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_activity_logs_prepare ON public.activity_logs;
CREATE TRIGGER trg_activity_logs_prepare
  BEFORE INSERT ON public.activity_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.prepare_activity_log_row();

-- Security alerts shown in the top Navbar notifications popover
CREATE TABLE IF NOT EXISTS public.security_notifications (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  tone TEXT NOT NULL DEFAULT 'info' CHECK (tone IN ('error', 'warning', 'info')),
  record_route TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_security_notifications_created_at
  ON public.security_notifications(created_at DESC);

-- Helper to insert an activity log entry using the current authenticated actor (or system fallback)
CREATE OR REPLACE FUNCTION public.write_activity_log(
  p_action TEXT,
  p_record_ref TEXT,
  p_record_route TEXT,
  p_activity_type TEXT,
  p_tone TEXT DEFAULT 'info'
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_name TEXT := 'System Automation';
  v_code TEXT := 'SYSTEM';
BEGIN
  IF v_uid IS NOT NULL THEN
    SELECT p.name, p.user_code
    INTO v_name, v_code
    FROM public.profiles p
    WHERE p.id = v_uid;

    v_name := COALESCE(v_name, 'Authenticated Operator');
    v_code := COALESCE(v_code, 'USR-OP');
  END IF;

  INSERT INTO public.activity_logs (
    actor_profile_id,
    user_name,
    user_code,
    action,
    record_ref,
    record_route,
    activity_type,
    tone
  )
  VALUES (
    v_uid,
    v_name,
    v_code,
    p_action,
    p_record_ref,
    p_record_route,
    p_activity_type,
    p_tone
  );
END;
$$;

REVOKE ALL ON FUNCTION public.write_activity_log(TEXT, TEXT, TEXT, TEXT, TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.write_activity_log(TEXT, TEXT, TEXT, TEXT, TEXT) TO authenticated;

-- Automatic audit & timeline logging for threats
CREATE OR REPLACE FUNCTION public.audit_threat_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_name TEXT := 'System Automation';
  v_uid UUID := auth.uid();
BEGIN
  IF current_setting('aurora.seeding', true) = 'on' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF v_uid IS NOT NULL THEN
    SELECT name INTO v_actor_name FROM public.profiles WHERE id = v_uid;
    v_actor_name := COALESCE(v_actor_name, 'AURORA Operator');
  END IF;

  IF TG_OP = 'INSERT' THEN
    PERFORM public.write_activity_log(
      format('Created threat profile "%s"', NEW.name),
      NEW.id,
      '/threat-profiles/' || NEW.id,
      'Record Update',
      CASE WHEN NEW.severity = 'Critical' THEN 'warning' ELSE 'info' END
    );

    INSERT INTO public.record_timelines (entity_kind, entity_id, timestamp_label, title, detail, tone)
    VALUES (
      'threat',
      NEW.id,
      to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI "UTC"'),
      'Profile Created',
      format('Initial catalog registration by %s.', v_actor_name),
      'info'
    );

    IF NEW.severity = 'Critical' THEN
      INSERT INTO public.security_notifications (id, title, detail, tone, record_route)
      VALUES (
        'NTF-' || extract(epoch FROM clock_timestamp())::BIGINT::TEXT || '-' || substr(md5(random()::TEXT), 1, 4),
        'Critical Threat Profile Logged',
        format('%s %s flagged %s.', NEW.id, NEW.name, NEW.status),
        'error',
        '/threat-profiles/' || NEW.id
      );
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    PERFORM public.write_activity_log(
      format('Updated threat profile "%s" (%s · %s)', NEW.name, NEW.severity, NEW.status),
      NEW.id,
      '/threat-profiles/' || NEW.id,
      'Record Update',
      'info'
    );

    INSERT INTO public.record_timelines (entity_kind, entity_id, timestamp_label, title, detail, tone)
    VALUES (
      'threat',
      NEW.id,
      to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI "UTC"'),
      'Profile Updated',
      format('Updated by %s (Severity: %s, Status: %s).', v_actor_name, NEW.severity, NEW.status),
      'primary'
    );
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.write_activity_log(
      format('Deleted threat profile "%s"', OLD.name),
      OLD.id,
      NULL,
      'Record Update',
      'warning'
    );
    DELETE FROM public.record_timelines WHERE entity_kind = 'threat' AND entity_id = OLD.id;
    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_threats ON public.threats;
CREATE TRIGGER trg_audit_threats
  AFTER INSERT OR UPDATE OR DELETE ON public.threats
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_threat_mutation();

-- Automatic audit & timeline logging for incidents
CREATE OR REPLACE FUNCTION public.audit_incident_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_name TEXT := 'System Automation';
  v_uid UUID := auth.uid();
BEGIN
  IF current_setting('aurora.seeding', true) = 'on' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF v_uid IS NOT NULL THEN
    SELECT name INTO v_actor_name FROM public.profiles WHERE id = v_uid;
    v_actor_name := COALESCE(v_actor_name, 'AURORA Operator');
  END IF;

  IF TG_OP = 'INSERT' THEN
    PERFORM public.write_activity_log(
      format('Logged incident "%s"', NEW.title),
      NEW.id,
      '/incident-archive/' || NEW.id,
      'Record Update',
      CASE WHEN NEW.severity IN ('Critical', 'High') THEN 'warning' ELSE 'info' END
    );

    INSERT INTO public.record_timelines (entity_kind, entity_id, timestamp_label, title, detail, tone)
    VALUES (
      'incident',
      NEW.id,
      to_char(now() AT TIME ZONE 'UTC', 'HH24:MI "UTC"'),
      'Incident Logged',
      format('Initial triage opened by %s.', v_actor_name),
      'warning'
    );

    IF NEW.severity IN ('Critical', 'High') THEN
      INSERT INTO public.security_notifications (id, title, detail, tone, record_route)
      VALUES (
        'NTF-' || extract(epoch FROM clock_timestamp())::BIGINT::TEXT || '-' || substr(md5(random()::TEXT), 1, 4),
        'Incident Escalation',
        format('%s %s (%s).', NEW.id, NEW.title, NEW.status),
        CASE WHEN NEW.severity = 'Critical' THEN 'error' ELSE 'warning' END,
        '/incident-archive/' || NEW.id
      );
    END IF;
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    PERFORM public.write_activity_log(
      format('Updated incident "%s" (%s · %s)', NEW.title, NEW.severity, NEW.status),
      NEW.id,
      '/incident-archive/' || NEW.id,
      'Record Update',
      CASE WHEN NEW.status IN ('Resolved', 'Mitigated', 'Contained') THEN 'success' ELSE 'warning' END
    );

    INSERT INTO public.record_timelines (entity_kind, entity_id, timestamp_label, title, detail, tone)
    VALUES (
      'incident',
      NEW.id,
      to_char(now() AT TIME ZONE 'UTC', 'HH24:MI "UTC"'),
      format('Status: %s', NEW.status),
      format('Updated by %s (%s).', v_actor_name, NEW.containment_action),
      CASE WHEN NEW.status IN ('Resolved', 'Mitigated', 'Contained') THEN 'success' ELSE 'primary' END
    );
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.write_activity_log(
      format('Deleted incident "%s"', OLD.title),
      OLD.id,
      NULL,
      'Record Update',
      'warning'
    );
    DELETE FROM public.record_timelines WHERE entity_kind = 'incident' AND entity_id = OLD.id;
    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_incidents ON public.incidents;
CREATE TRIGGER trg_audit_incidents
  AFTER INSERT OR UPDATE OR DELETE ON public.incidents
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_incident_mutation();
