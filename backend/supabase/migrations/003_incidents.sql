-- 003_incidents.sql
-- Security Incident Archive table and ID generation.

CREATE SEQUENCE IF NOT EXISTS public.incident_id_seq START WITH 119;

CREATE TABLE IF NOT EXISTS public.incidents (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK (char_length(btrim(title)) > 0),
  entity_type TEXT NOT NULL DEFAULT 'Infrastructure'
    CHECK (entity_type IN (
      'Infrastructure',
      'Identity & Session',
      'Cloud & SaaS',
      'Endpoint',
      'Supply Chain',
      'Malware'
    )),
  classification TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('Critical', 'High', 'Medium', 'Low')),
  status TEXT NOT NULL DEFAULT 'Investigating'
    CHECK (status IN ('Investigating', 'Contained', 'Resolved', 'Mitigated')),
  incident_date DATE NOT NULL DEFAULT CURRENT_DATE,
  date_time TEXT,
  location TEXT NOT NULL DEFAULT 'Global · Unassigned',
  location_detail TEXT,
  affected_scope TEXT NOT NULL DEFAULT '1 Production Cluster',
  commander TEXT NOT NULL DEFAULT 'Elena Rostova',
  response_sla TEXT,
  lead_analyst TEXT NOT NULL DEFAULT 'Elena Rostova (USR-ADM-014)',
  source_ip TEXT NOT NULL DEFAULT 'Pending edge telemetry correlation',
  containment_action TEXT,
  summary TEXT NOT NULL DEFAULT 'Newly logged security incident awaiting initial forensic triage.',
  findings TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_incidents_severity ON public.incidents(severity);
CREATE INDEX IF NOT EXISTS idx_incidents_status ON public.incidents(status);
CREATE INDEX IF NOT EXISTS idx_incidents_entity_type ON public.incidents(entity_type);
CREATE INDEX IF NOT EXISTS idx_incidents_date ON public.incidents(incident_date DESC);

CREATE OR REPLACE FUNCTION public.prepare_incident_row()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  v_candidate TEXT;
  v_now TIMESTAMPTZ := now();
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.id IS NULL OR btrim(NEW.id) = '' THEN
      LOOP
        v_candidate := format('INC-2026-%s', lpad(nextval('public.incident_id_seq')::TEXT, 3, '0'));
        EXIT WHEN NOT EXISTS (SELECT 1 FROM public.incidents WHERE id = v_candidate);
      END LOOP;
      NEW.id := v_candidate;
    END IF;

    IF NEW.created_by IS NULL THEN
      NEW.created_by := auth.uid();
    END IF;
  END IF;

  NEW.title := btrim(NEW.title);

  IF NEW.location IS NULL OR btrim(NEW.location) = '' THEN
    NEW.location := 'Global · Unassigned';
  END IF;

  IF NEW.location_detail IS NULL OR btrim(NEW.location_detail) = '' THEN
    NEW.location_detail := NEW.location;
  END IF;

  IF NEW.date_time IS NULL OR btrim(NEW.date_time) = '' THEN
    NEW.date_time := to_char(NEW.incident_date, 'YYYY-MM-DD') || ' ' || to_char(v_now AT TIME ZONE 'UTC', 'HH24:MI "UTC"');
  END IF;

  IF NEW.response_sla IS NULL OR btrim(NEW.response_sla) = '' THEN
    NEW.response_sla := CASE
      WHEN NEW.status IN ('Resolved', 'Mitigated') THEN 'Response SLA: Met (Closed)'
      ELSE 'Response SLA: 04h 00m remaining'
    END;
  END IF;

  IF NEW.containment_action IS NULL OR btrim(NEW.containment_action) = '' THEN
    NEW.containment_action := CASE
      WHEN NEW.status IN ('Resolved', 'Mitigated') THEN 'Remediation verified · Policies updated'
      ELSE 'Host/session isolation enforced'
    END;
  END IF;

  IF NEW.findings IS NULL OR btrim(NEW.findings) = '' THEN
    NEW.findings := NEW.summary;
  END IF;

  NEW.updated_at := v_now;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_incidents_prepare ON public.incidents;
CREATE TRIGGER trg_incidents_prepare
  BEFORE INSERT OR UPDATE ON public.incidents
  FOR EACH ROW
  EXECUTE FUNCTION public.prepare_incident_row();
