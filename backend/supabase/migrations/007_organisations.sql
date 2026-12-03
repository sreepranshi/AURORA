-- 007_organisations.sql
-- Monitored Organisations table, report dispatches table, ID generation, and audit triggers.

CREATE SEQUENCE IF NOT EXISTS public.organisation_id_seq START WITH 1043;

CREATE TABLE IF NOT EXISTS public.organisations (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL CHECK (char_length(btrim(name)) > 0),
  domain TEXT NOT NULL DEFAULT 'unassigned.local',
  location TEXT NOT NULL DEFAULT 'Global',
  location_full TEXT,
  type TEXT NOT NULL
    CHECK (type IN (
      'Financial Services',
      'Critical Infrastructure',
      'Healthcare & Bio',
      'Cloud & SaaS',
      'Logistics',
      'Defense & Aerospace',
      'Telecommunications'
    )),
  risk_level TEXT NOT NULL DEFAULT 'Medium'
    CHECK (risk_level IN ('Critical', 'High', 'Medium', 'Low')),
  risk_score INT NOT NULL DEFAULT 50 CHECK (risk_score BETWEEN 0 AND 100),
  status TEXT NOT NULL DEFAULT 'Monitored'
    CHECK (status IN ('Monitored', 'Under Review', 'Archived')),
  mitigation_sla TEXT NOT NULL DEFAULT '91.2%',
  mean_containment TEXT NOT NULL DEFAULT 'Mean containment 3.4h',
  ciso_name TEXT NOT NULL DEFAULT 'Security Lead Assigned',
  contact_email TEXT NOT NULL,
  escalation_line TEXT NOT NULL DEFAULT '+1 800 555 0199',
  assigned_analyst TEXT NOT NULL DEFAULT 'Elena Rostova',
  report_id TEXT,
  report_date TEXT,
  report_findings JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary TEXT NOT NULL DEFAULT 'Newly onboarded enterprise entity awaiting initial threat correlation.',
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_organisations_type ON public.organisations(type);
CREATE INDEX IF NOT EXISTS idx_organisations_risk_level ON public.organisations(risk_level);
CREATE INDEX IF NOT EXISTS idx_organisations_status ON public.organisations(status);

CREATE TABLE IF NOT EXISTS public.report_dispatches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id TEXT NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  organisation_name TEXT NOT NULL,
  recipient_email TEXT NOT NULL CHECK (position('@' IN recipient_email) > 1),
  subject TEXT NOT NULL,
  message TEXT NOT NULL DEFAULT '',
  bytes INT NOT NULL DEFAULT 0,
  delivery_status TEXT NOT NULL DEFAULT 'sent' CHECK (delivery_status IN ('sent', 'logged_fallback', 'failed')),
  provider_message_id TEXT,
  sent_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  sent_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_report_dispatches_org ON public.report_dispatches(organisation_id, sent_at DESC);

CREATE OR REPLACE FUNCTION public.prepare_organisation_row()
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
        v_candidate := format('ORG-%s', nextval('public.organisation_id_seq')::TEXT);
        EXIT WHEN NOT EXISTS (SELECT 1 FROM public.organisations WHERE id = v_candidate);
      END LOOP;
      NEW.id := v_candidate;
    END IF;

    IF NEW.created_by IS NULL THEN
      NEW.created_by := auth.uid();
    END IF;
  END IF;

  NEW.name := btrim(NEW.name);
  NEW.domain := COALESCE(NULLIF(btrim(NEW.domain), ''), 'unassigned.local');
  NEW.location := COALESCE(NULLIF(btrim(NEW.location), ''), 'Global');
  NEW.location_full := COALESCE(NULLIF(btrim(NEW.location_full), ''), NEW.location);
  NEW.contact_email := COALESCE(
    NULLIF(btrim(NEW.contact_email), ''),
    'security@' || NEW.domain
  );
  NEW.risk_score := LEAST(100, GREATEST(0, COALESCE(NEW.risk_score, 50)));
  NEW.report_id := COALESCE(
    NULLIF(btrim(NEW.report_id), ''),
    format('RPT-2026-%s-Q4', replace(NEW.id, '-', ''))
  );
  NEW.report_date := COALESCE(
    NULLIF(btrim(NEW.report_date), ''),
    'Generated ' || to_char(v_now AT TIME ZONE 'UTC', 'Mon DD, YYYY')
  );

  IF jsonb_array_length(COALESCE(NEW.report_findings, '[]'::jsonb)) = 0 THEN
    NEW.report_findings := jsonb_build_array(
      jsonb_build_object(
        'tone', 'warning',
        'icon', 'security',
        'title', 'Monitoring Posture',
        'description', NEW.summary
      )
    );
  END IF;

  NEW.updated_at := v_now;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_organisations_prepare ON public.organisations;
CREATE TRIGGER trg_organisations_prepare
  BEFORE INSERT OR UPDATE ON public.organisations
  FOR EACH ROW
  EXECUTE FUNCTION public.prepare_organisation_row();

CREATE OR REPLACE FUNCTION public.audit_organisation_mutation()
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
      format('Added monitored organisation "%s"', NEW.name),
      NEW.id,
      '/organisations/' || NEW.id,
      'Record Update',
      'info'
    );
    RETURN NEW;
  ELSIF TG_OP = 'UPDATE' THEN
    PERFORM public.write_activity_log(
      format('Updated organisation "%s" (%s · Score %s)', NEW.name, NEW.risk_level, NEW.risk_score),
      NEW.id,
      '/organisations/' || NEW.id,
      'Record Update',
      'info'
    );
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM public.write_activity_log(
      format('Deleted monitored organisation "%s"', OLD.name),
      OLD.id,
      NULL,
      'Record Update',
      'warning'
    );
    RETURN OLD;
  END IF;

  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_organisations ON public.organisations;
CREATE TRIGGER trg_audit_organisations
  AFTER INSERT OR UPDATE OR DELETE ON public.organisations
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_organisation_mutation();
