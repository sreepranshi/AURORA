-- 011_phase2_security_and_webhook_fixes.sql
-- 1. Support full Resend email delivery lifecycle on report_dispatches
--    ('accepted', 'queued', 'sent', 'delayed', 'bounced', 'failed')
-- 2. Harden user_code auto-generation on profiles INSERT with collision-safe loop
-- 3. Add server-side session revocation RPC for deactivated users
-- 4. Enforce active-user status inside analytics & login RPCs

-- 1. Update report_dispatches schema & status constraint
ALTER TABLE public.report_dispatches
  DROP CONSTRAINT IF EXISTS report_dispatches_delivery_status_check;

ALTER TABLE public.report_dispatches
  ADD COLUMN IF NOT EXISTS provider_event_type TEXT,
  ADD COLUMN IF NOT EXISTS provider_error TEXT,
  ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

ALTER TABLE public.report_dispatches
  ALTER COLUMN delivery_status SET DEFAULT 'accepted';

ALTER TABLE public.report_dispatches
  ADD CONSTRAINT report_dispatches_delivery_status_check
  CHECK (delivery_status IN ('accepted', 'queued', 'sent', 'delayed', 'bounced', 'failed'));

CREATE INDEX IF NOT EXISTS idx_report_dispatches_provider_message_id
  ON public.report_dispatches(provider_message_id)
  WHERE provider_message_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_report_dispatches_updated_at ON public.report_dispatches;
CREATE TRIGGER trg_report_dispatches_updated_at
  BEFORE UPDATE ON public.report_dispatches
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 2. Harden profiles.user_code auto-generation on INSERT (empty/NULL user_code -> unique USR-XXX-NNN)
ALTER TABLE public.profiles
  ALTER COLUMN user_code SET DEFAULT '';

CREATE OR REPLACE FUNCTION public.sync_profile_derived_fields()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_prefix TEXT;
  v_candidate TEXT;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.user_code IS NULL OR btrim(NEW.user_code) = '' THEN
      v_prefix := CASE NEW.role
        WHEN 'Admin' THEN 'ADM'
        WHEN 'Analyst' THEN 'ANL'
        ELSE 'VWR'
      END;
      LOOP
        v_candidate := format('USR-%s-%s', v_prefix, lpad(nextval('public.user_code_seq')::TEXT, 3, '0'));
        EXIT WHEN NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_code = v_candidate);
      END LOOP;
      NEW.user_code := v_candidate;
    ELSE
      NEW.user_code := upper(btrim(NEW.user_code));
    END IF;
  ELSE
    NEW.user_code := OLD.user_code;
  END IF;

  NEW.name := btrim(NEW.name);
  NEW.email := lower(btrim(NEW.email));
  NEW.initials := public.compute_initials(NEW.name);

  IF NEW.status = 'Deactivated' THEN
    NEW.status_detail := 'Deactivated · Access Revoked';
  ELSIF NEW.status = 'Active' AND (NEW.status_detail IS NULL OR NEW.status_detail LIKE 'Deactivated%') THEN
    NEW.status_detail := CASE NEW.role
      WHEN 'Viewer' THEN 'Active · SSO Verified'
      ELSE 'Active · MFA Enforced'
    END;
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- 3. Immediately revoke existing Supabase Auth sessions & refresh tokens for a user
CREATE OR REPLACE FUNCTION public.revoke_user_sessions(p_user_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  IF p_user_id IS NULL THEN
    RETURN;
  END IF;

  DELETE FROM auth.refresh_tokens
  WHERE user_id = p_user_id::TEXT;

  DELETE FROM auth.sessions
  WHERE user_id = p_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.revoke_user_sessions(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.revoke_user_sessions(UUID) TO service_role;

-- 4. Enforce active status explicitly in record_user_login and analytics RPCs
CREATE OR REPLACE FUNCTION public.record_user_login()
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_now TIMESTAMPTZ := now();
  v_profile public.profiles;
BEGIN
  UPDATE public.profiles
  SET last_login = v_now,
      last_login_label = to_char(v_now AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI "UTC"')
  WHERE id = auth.uid()
    AND status = 'Active'
  RETURNING * INTO v_profile;

  IF v_profile.id IS NULL THEN
    RAISE EXCEPTION 'Authenticated session rejected: account is deactivated or missing.';
  END IF;

  RETURN v_profile;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_threat_category_mix()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
AS $$
BEGIN
  IF NOT public.is_active_user() THEN
    RAISE EXCEPTION 'Access denied: account is deactivated or unauthorized.';
  END IF;

  RETURN (
    WITH totals AS (
      SELECT COUNT(*)::NUMERIC AS total_count FROM public.threats
    ),
    grouped AS (
      SELECT
        t.category,
        COUNT(*)::INT AS cnt,
        CASE t.category
          WHEN 'Credential Access' THEN 1
          WHEN 'Ransomware' THEN 2
          WHEN 'Supply Chain' THEN 3
          WHEN 'Zero-Day' THEN 4
          WHEN 'Command & Control' THEN 5
          ELSE 6
        END AS sort_order
      FROM public.threats t
      GROUP BY t.category
      ORDER BY cnt DESC, sort_order ASC
      LIMIT 4
    )
    SELECT COALESCE(
      jsonb_agg(
        jsonb_build_object(
          'label', g.category,
          'count', g.cnt,
          'percent', CASE WHEN totals.total_count > 0 THEN ROUND((g.cnt / totals.total_count) * 100)::INT ELSE 0 END,
          'barClass', CASE g.category
            WHEN 'Credential Access' THEN 'bg-primary'
            WHEN 'Ransomware' THEN 'bg-secondary'
            WHEN 'Supply Chain' THEN 'bg-warning'
            WHEN 'Zero-Day' THEN 'bg-error'
            WHEN 'Command & Control' THEN 'bg-info'
            ELSE 'bg-tertiary'
          END,
          'textClass', CASE g.category
            WHEN 'Credential Access' THEN 'text-primary'
            WHEN 'Ransomware' THEN 'text-secondary'
            WHEN 'Supply Chain' THEN 'text-warning'
            WHEN 'Zero-Day' THEN 'text-error'
            WHEN 'Command & Control' THEN 'text-info'
            ELSE 'text-tertiary'
          END
        )
      ),
      '[]'::jsonb
    )
    FROM grouped g CROSS JOIN totals
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_analytics_snapshot(
  p_timeframe TEXT DEFAULT '30d',
  p_vector TEXT DEFAULT 'All Threat Vectors'
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
AS $$
DECLARE
  v_total_threats INT;
  v_critical_threats INT;
  v_total_incidents INT;
  v_resolved_incidents INT;
  v_active_threats INT;
  v_investigating INT;
  v_mitigated INT;
  v_archived_orgs INT;
  v_cutoff DATE;
  v_resolution_pct NUMERIC;
  v_critical_pct NUMERIC;
  v_trends JSONB;
  v_severity JSONB;
  v_categories JSONB;
  v_statuses JSONB;
BEGIN
  IF NOT public.is_active_user() THEN
    RAISE EXCEPTION 'Access denied: account is deactivated or unauthorized.';
  END IF;

  v_cutoff := CASE p_timeframe
    WHEN '30d' THEN DATE '2026-11-01'
    WHEN '90d' THEN DATE '2026-09-01'
    WHEN '6m' THEN DATE '2026-06-01'
    ELSE DATE '2026-01-01'
  END;

  SELECT
    COUNT(*)::INT,
    COUNT(*) FILTER (WHERE severity = 'Critical')::INT,
    COUNT(*) FILTER (WHERE status IN ('Active', 'Monitoring'))::INT,
    COUNT(*) FILTER (WHERE status = 'Investigating')::INT,
    COUNT(*) FILTER (WHERE status = 'Mitigated')::INT
  INTO
    v_total_threats,
    v_critical_threats,
    v_active_threats,
    v_investigating,
    v_mitigated
  FROM public.threats
  WHERE p_vector = 'All Threat Vectors' OR category = p_vector;

  SELECT
    COUNT(*)::INT,
    COUNT(*) FILTER (WHERE i.status IN ('Resolved', 'Mitigated', 'Contained'))::INT
  INTO
    v_total_incidents,
    v_resolved_incidents
  FROM public.incidents i
  WHERE i.incident_date >= v_cutoff
    AND (
      p_vector = 'All Threat Vectors'
      OR i.classification ILIKE '%' || p_vector || '%'
      OR EXISTS (
        SELECT 1
        FROM public.threat_incidents ti
        JOIN public.threats t ON t.id = ti.threat_id
        WHERE ti.incident_id = i.id AND t.category = p_vector
      )
    );

  SELECT COUNT(*)::INT INTO v_archived_orgs FROM public.organisations WHERE status = 'Archived';

  v_resolution_pct := CASE
    WHEN v_total_incidents > 0 THEN ROUND((v_resolved_incidents::NUMERIC / v_total_incidents) * 100, 1)
    ELSE 0
  END;

  v_critical_pct := CASE
    WHEN v_total_threats > 0 THEN ROUND((v_critical_threats::NUMERIC / v_total_threats) * 100, 1)
    ELSE 0
  END;

  SELECT jsonb_build_array(
    jsonb_build_object(
      'label', 'Critical',
      'count', COUNT(*) FILTER (WHERE severity = 'Critical')::INT,
      'color', '#FFB3B0',
      'labelClass', 'text-error'
    ),
    jsonb_build_object(
      'label', 'High',
      'count', COUNT(*) FILTER (WHERE severity = 'High')::INT,
      'color', '#FFB778',
      'labelClass', 'text-warning'
    ),
    jsonb_build_object(
      'label', 'Medium',
      'count', COUNT(*) FILTER (WHERE severity = 'Medium')::INT,
      'color', '#98CBFF',
      'labelClass', 'text-info'
    ),
    jsonb_build_object(
      'label', 'Low',
      'count', COUNT(*) FILTER (WHERE severity = 'Low')::INT,
      'color', '#6DDBA4',
      'labelClass', 'text-success'
    )
  )
  INTO v_severity
  FROM public.threats
  WHERE p_vector = 'All Threat Vectors' OR category = p_vector;

  SELECT jsonb_build_array(
    jsonb_build_object(
      'label', 'Credential Access',
      'count', COUNT(*) FILTER (WHERE category = 'Credential Access')::INT,
      'barClass', 'bg-primary'
    ),
    jsonb_build_object(
      'label', 'Ransomware',
      'count', COUNT(*) FILTER (WHERE category = 'Ransomware')::INT,
      'barClass', 'bg-secondary'
    ),
    jsonb_build_object(
      'label', 'Supply Chain',
      'count', COUNT(*) FILTER (WHERE category = 'Supply Chain')::INT,
      'barClass', 'bg-warning'
    ),
    jsonb_build_object(
      'label', 'Zero-Day',
      'count', COUNT(*) FILTER (WHERE category = 'Zero-Day')::INT,
      'barClass', 'bg-error'
    )
  )
  INTO v_categories
  FROM public.threats
  WHERE p_vector = 'All Threat Vectors' OR category = p_vector;

  v_statuses := jsonb_build_array(
    jsonb_build_object('label', 'Active Monitoring', 'count', v_active_threats, 'labelClass', 'text-primary'),
    jsonb_build_object('label', 'Under Investigation', 'count', v_investigating, 'labelClass', 'text-warning'),
    jsonb_build_object('label', 'Mitigated / Resolved', 'count', v_mitigated + v_resolved_incidents, 'labelClass', 'text-success'),
    jsonb_build_object('label', 'Archived Entities', 'count', v_archived_orgs, 'labelClass', 'text-on-surface-variant')
  );

  WITH months AS (
    SELECT m_idx, m_label, m_start, (m_start + INTERVAL '1 month - 1 day')::DATE AS m_end
    FROM (
      VALUES
        (1, 'Jun', DATE '2026-06-01'),
        (2, 'Jul', DATE '2026-07-01'),
        (3, 'Aug', DATE '2026-08-01'),
        (4, 'Sep', DATE '2026-09-01'),
        (5, 'Oct', DATE '2026-10-01'),
        (6, 'Nov', DATE '2026-11-01')
    ) AS t(m_idx, m_label, m_start)
  ),
  counts AS (
    SELECT
      m.m_idx,
      m.m_label AS month,
      COUNT(i.id)::INT AS total,
      COUNT(i.id) FILTER (WHERE i.status IN ('Resolved', 'Mitigated', 'Contained'))::INT AS resolved
    FROM months m
    LEFT JOIN public.incidents i
      ON i.incident_date BETWEEN m.m_start AND m.m_end
     AND (
       p_vector = 'All Threat Vectors'
       OR i.classification ILIKE '%' || p_vector || '%'
       OR EXISTS (
         SELECT 1
         FROM public.threat_incidents ti
         JOIN public.threats th ON th.id = ti.threat_id
         WHERE ti.incident_id = i.id AND th.category = p_vector
       )
     )
    GROUP BY m.m_idx, m.m_label
    ORDER BY m.m_idx
  )
  SELECT jsonb_agg(jsonb_build_object('month', month, 'total', total, 'resolved', resolved))
  INTO v_trends
  FROM counts;

  RETURN jsonb_build_object(
    'totalProfiles', v_total_threats,
    'severity', v_severity,
    'categories', v_categories,
    'statuses', v_statuses,
    'trends', COALESCE(v_trends, '[]'::jsonb),
    'kpis', jsonb_build_array(
      jsonb_build_object(
        'label', 'Mean Time to Contain',
        'value', '1.8h',
        'valueClass', 'text-primary',
        'detail', format('%s resolved in window', v_resolved_incidents),
        'detailClass', 'text-success'
      ),
      jsonb_build_object(
        'label', 'Incident Volume',
        'value', v_total_incidents::TEXT,
        'valueClass', 'text-on-surface',
        'detail', format('Window since %s', to_char(v_cutoff, 'Mon DD')),
        'detailClass', 'text-warning'
      ),
      jsonb_build_object(
        'label', 'Critical Threat Ratio',
        'value', format('%s%%', v_critical_pct),
        'valueClass', 'text-error',
        'detail', format('%s of %s profiles', v_critical_threats, v_total_threats),
        'detailClass', 'text-on-surface-variant'
      ),
      jsonb_build_object(
        'label', 'Resolution Rate',
        'value', format('%s%%', v_resolution_pct),
        'valueClass', 'text-success',
        'detail', CASE WHEN v_resolution_pct >= 80 THEN 'Target SLA met' ELSE 'Active triage' END,
        'detailClass', 'text-success'
      )
    )
  );
END;
$$;
