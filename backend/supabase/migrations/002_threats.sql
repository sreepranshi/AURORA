-- 002_threats.sql
-- Threat Profiles catalog table and ID generation.

CREATE SEQUENCE IF NOT EXISTS public.threat_id_seq START WITH 42;

CREATE TABLE IF NOT EXISTS public.threats (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (char_length(btrim(name)) > 0),
  entity_type TEXT NOT NULL DEFAULT 'Malware'
    CHECK (entity_type IN (
      'Malware',
      'Infrastructure',
      'Attack Technique',
      'Threat Actor',
      'Vulnerability',
      'Campaign'
    )),
  category TEXT NOT NULL
    CHECK (category IN (
      'Credential Access',
      'Ransomware',
      'Supply Chain',
      'Zero-Day',
      'Command & Control',
      'Exfiltration'
    )),
  classification TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('Critical', 'High', 'Medium', 'Low')),
  status TEXT NOT NULL DEFAULT 'Active'
    CHECK (status IN ('Active', 'Monitoring', 'Investigating', 'Mitigated')),
  confidence_index INT NOT NULL DEFAULT 88 CHECK (confidence_index BETWEEN 1 AND 100),
  tlp TEXT NOT NULL DEFAULT 'TLP:AMBER',
  mitre_attack TEXT NOT NULL DEFAULT 'T1078 · T1190',
  first_observed TEXT,
  lead_analyst TEXT NOT NULL DEFAULT 'Elena Rostova (USR-ADM-014)',
  vector TEXT NOT NULL DEFAULT 'Under triage analysis',
  indicators TEXT NOT NULL DEFAULT 'Pending IOC enrichment',
  summary TEXT NOT NULL DEFAULT 'Newly cataloged adversary profile awaiting full indicator enrichment.',
  operational_mechanics TEXT,
  controls JSONB NOT NULL DEFAULT '[
    {"code":"01 · Containment","title":"Access Isolation","description":"Revoke active tokens and isolate affected host or identity principals."},
    {"code":"02 · Hardening","title":"Policy Enforcement","description":"Apply least-privilege conditional access and egress allow-listing."},
    {"code":"03 · Telemetry","title":"Continuous Detection","description":"Monitor SIEM correlation alerts for matching IOCs and behavioral signatures."}
  ]'::jsonb,
  last_updated TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI'),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_threats_category ON public.threats(category);
CREATE INDEX IF NOT EXISTS idx_threats_severity ON public.threats(severity);
CREATE INDEX IF NOT EXISTS idx_threats_status ON public.threats(status);
CREATE INDEX IF NOT EXISTS idx_threats_entity_type ON public.threats(entity_type);
CREATE INDEX IF NOT EXISTS idx_threats_updated_at ON public.threats(updated_at DESC);

CREATE OR REPLACE FUNCTION public.prepare_threat_row()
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
        v_candidate := format('THR-2026-%s', lpad(nextval('public.threat_id_seq')::TEXT, 3, '0'));
        EXIT WHEN NOT EXISTS (SELECT 1 FROM public.threats WHERE id = v_candidate);
      END LOOP;
      NEW.id := v_candidate;
    END IF;

    IF NEW.first_observed IS NULL OR btrim(NEW.first_observed) = '' THEN
      NEW.first_observed := to_char(v_now AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI "UTC"');
    END IF;

    IF NEW.operational_mechanics IS NULL OR btrim(NEW.operational_mechanics) = '' THEN
      NEW.operational_mechanics := NEW.summary;
    END IF;

    IF NEW.created_by IS NULL THEN
      NEW.created_by := auth.uid();
    END IF;
  END IF;

  NEW.name := btrim(NEW.name);
  IF NEW.classification IS NULL OR btrim(NEW.classification) = '' THEN
    NEW.classification := NEW.category;
  END IF;

  IF TG_OP = 'UPDATE' OR NEW.last_updated IS NULL OR btrim(NEW.last_updated) = '' THEN
    NEW.last_updated := to_char(v_now AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI');
  END IF;

  NEW.updated_at := v_now;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_threats_prepare ON public.threats;
CREATE TRIGGER trg_threats_prepare
  BEFORE INSERT OR UPDATE ON public.threats
  FOR EACH ROW
  EXECUTE FUNCTION public.prepare_threat_row();
