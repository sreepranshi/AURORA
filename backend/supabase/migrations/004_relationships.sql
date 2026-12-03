-- 004_relationships.sql
-- Many-to-many relationships between threats and incidents, self-relations,
-- and normalized intelligence timeline entries.

CREATE TABLE IF NOT EXISTS public.threat_incidents (
  threat_id TEXT NOT NULL REFERENCES public.threats(id) ON DELETE CASCADE,
  incident_id TEXT NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  detail TEXT NOT NULL DEFAULT 'Linked via automated indicator correlation.',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (threat_id, incident_id)
);

CREATE INDEX IF NOT EXISTS idx_threat_incidents_incident ON public.threat_incidents(incident_id);

CREATE TABLE IF NOT EXISTS public.threat_relations (
  threat_id TEXT NOT NULL REFERENCES public.threats(id) ON DELETE CASCADE,
  related_threat_id TEXT NOT NULL REFERENCES public.threats(id) ON DELETE CASCADE,
  PRIMARY KEY (threat_id, related_threat_id),
  CHECK (threat_id <> related_threat_id)
);

CREATE TABLE IF NOT EXISTS public.incident_relations (
  incident_id TEXT NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  related_incident_id TEXT NOT NULL REFERENCES public.incidents(id) ON DELETE CASCADE,
  PRIMARY KEY (incident_id, related_incident_id),
  CHECK (incident_id <> related_incident_id)
);

CREATE TABLE IF NOT EXISTS public.record_timelines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_kind TEXT NOT NULL CHECK (entity_kind IN ('threat', 'incident')),
  entity_id TEXT NOT NULL,
  timestamp_label TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  tone TEXT NOT NULL DEFAULT 'info' CHECK (tone IN ('primary', 'success', 'warning', 'error', 'info', 'neutral')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_record_timelines_lookup
  ON public.record_timelines(entity_kind, entity_id, created_at DESC);
