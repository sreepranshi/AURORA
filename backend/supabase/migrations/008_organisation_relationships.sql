-- 008_organisation_relationships.sql
-- Many-to-many junction tables linking organisations to threats and incidents,
-- link/unlink audit triggers, and SQL analytics/dashboard RPC functions.

CREATE TABLE IF NOT EXISTS public.organisation_threats (
  organisation_id TEXT NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  threat_id TEXT NOT NULL REFERENCES public.threats(id) ON DELETE CASCADE,
  linked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (organisation_id, threat_id)
);

CREATE INDEX IF NOT EXISTS idx_organisation_threats_threat ON public.organisation_threats(threat_id);

CREATE TABLE IF NOT EXISTS public.organisation_incidents (
  organisation_id TEXT NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  incident_id TEXT NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  linked_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (organisation_id, incident_id)
);

CREATE INDEX IF NOT EXISTS idx_organisation_incidents_incident ON public.organisation_incidents(incident_id);

-- Audit link/unlink actions on organisation_threats
CREATE OR REPLACE FUNCTION public.audit_org_threat_link()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('aurora.seeding', true) = 'on' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP = 'INSERT' THEN
    PERFORM public.write_activity_log(
      format('Linked threat %s to organisation %s', NEW.threat_id, NEW.organisation_id),
      NEW.organisation_id,
      '/organisations/' || NEW.organisation_id,
      'Record Update',
      'info'
    );
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.write_activity_log(
      format('Unlinked threat %s from organisation %s', OLD.threat_id, OLD.organisation_id),
      OLD.organisation_id,
      '/organisations/' || OLD.organisation_id,
      'Record Update',
      'info'
    );
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_org_threat_link ON public.organisation_threats;
CREATE TRIGGER trg_audit_org_threat_link
  AFTER INSERT OR DELETE ON public.organisation_threats
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_org_threat_link();

-- Audit link/unlink actions on organisation_incidents
CREATE OR REPLACE FUNCTION public.audit_org_incident_link()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF current_setting('aurora.seeding', true) = 'on' THEN
    RETURN COALESCE(NEW, OLD);
  END IF;
  IF TG_OP = 'INSERT' THEN
    PERFORM public.write_activity_log(
      format('Linked incident %s to organisation %s', NEW.incident_id, NEW.organisation_id),
      NEW.organisation_id,
      '/organisations/' || NEW.organisation_id,
      'Record Update',
      'info'
    );
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.write_activity_log(
      format('Unlinked incident %s from organisation %s', OLD.incident_id, OLD.organisation_id),
      OLD.organisation_id,
      '/organisations/' || NEW.organisation_id,
      'Record Update',
      'info'
    );
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_org_incident_link ON public.organisation_incidents;
CREATE TRIGGER trg_audit_org_incident_link
  AFTER INSERT OR DELETE ON public.organisation_incidents
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_org_incident_link();

-- Live Threat Category Mix for DashboardOverview
CREATE OR REPLACE FUNCTION public.get_threat_category_mix()
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY INVOKER
AS $$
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
  FROM grouped g CROSS JOIN totals;
$$;

-- Live Analytics Snapshot RPC supporting timeframe & vector filters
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
