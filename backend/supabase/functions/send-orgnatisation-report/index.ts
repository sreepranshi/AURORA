import {
  authenticateCaller,
  type CreateSupabaseClientFn,
  errorResponse,
  handleCorsPreflight,
  isValidEmail,
  jsonResponse,
  resolveCorsPolicy,
} from '../_shared/auth.ts';

interface LinkedThreat {
  id: string;
  name: string;
  category: string;
  severity: string;
  status: string;
}

interface LinkedIncident {
  id: string;
  title: string;
  severity: string;
  incident_date: string;
  status: string;
}

interface ReportFinding {
  title: string;
  description: string;
}

export interface SendReportDeps {
  createClient?: CreateSupabaseClientFn;
  fetchFn?: typeof fetch;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function buildReportMarkdown(
  org: Record<string, unknown>,
  threats: LinkedThreat[],
  incidents: LinkedIncident[],
): string {
  const findings = Array.isArray(org.report_findings)
    ? (org.report_findings as ReportFinding[])
    : [];

  const findingsBlock =
    findings.length > 0
      ? findings.map((f) => `- **${f.title}:** ${f.description}`).join('\n')
      : 'No analytical findings recorded.';

  const threatsBlock =
    threats.length > 0
      ? threats.map((t) => `| ${t.id} | ${t.name} | ${t.category} | ${t.severity} | ${t.status} |`).join('\n')
      : '| — | None | — | — | — |';

  const incidentsBlock =
    incidents.length > 0
      ? incidents
          .map((i) => `| ${i.id} | ${i.title} | ${i.severity} | ${i.incident_date} | ${i.status} |`)
          .join('\n')
      : '| — | None | — | — | — |';

  const reportId =
    typeof org.report_id === 'string' && org.report_id ? org.report_id : `RPT-2026-${org.id}-Q4`;

  return [
    `# ${reportId} — Intelligence Report: ${org.name}`,
    '',
    `- **Organisation ID:** ${org.id}`,
    `- **Sector Type:** ${org.type}`,
    `- **Location:** ${org.location_full ?? org.location}`,
    `- **Primary Domain:** ${org.domain}`,
    `- **Risk Assessment:** ${org.risk_score} / 100 (${org.risk_level} Exposure Tier)`,
    `- **Active Threat Profiles:** ${threats.length}`,
    `- **Recorded Incidents:** ${incidents.length}`,
    `- **Mitigation / Containment SLA:** ${org.mitigation_sla}`,
    `- **Security Contact:** ${org.ciso_name} (${org.contact_email})`,
    '',
    '## Key Analytical Findings',
    findingsBlock,
    '',
    '## Associated Threat Profiles',
    '| Threat ID | Threat Name | Category | Severity | Status |',
    '| --- | --- | --- | --- | --- |',
    threatsBlock,
    '',
    '## Associated Incidents',
    '| Incident ID | Incident Title | Severity | Date | Status |',
    '| --- | --- | --- | --- | --- |',
    incidentsBlock,
  ].join('\n');
}

function buildEmailHtml(
  org: Record<string, unknown>,
  threats: LinkedThreat[],
  incidents: LinkedIncident[],
  coverNote: string,
): string {
  const threatRows = threats
    .map(
      (t) =>
        `<tr>
          <td style="padding:8px;border-bottom:1px solid #263338;font-family:monospace;color:#5FF3EC;">${escapeHtml(t.id)}</td>
          <td style="padding:8px;border-bottom:1px solid #263338;">${escapeHtml(t.name)}</td>
          <td style="padding:8px;border-bottom:1px solid #263338;">${escapeHtml(t.severity)}</td>
          <td style="padding:8px;border-bottom:1px solid #263338;">${escapeHtml(t.status)}</td>
        </tr>`,
    )
    .join('');

  const incidentRows = incidents
    .map(
      (i) =>
        `<tr>
          <td style="padding:8px;border-bottom:1px solid #263338;font-family:monospace;color:#5FF3EC;">${escapeHtml(i.id)}</td>
          <td style="padding:8px;border-bottom:1px solid #263338;">${escapeHtml(i.title)}</td>
          <td style="padding:8px;border-bottom:1px solid #263338;">${escapeHtml(i.severity)}</td>
          <td style="padding:8px;border-bottom:1px solid #263338;">${escapeHtml(i.status)}</td>
        </tr>`,
    )
    .join('');

  return `
  <div style="background:#0B1417;color:#D7E5EC;font-family:Inter,Arial,sans-serif;padding:24px;line-height:1.5;">
    <div style="max-width:680px;margin:0 auto;background:#111C20;border:1px solid #263338;border-radius:8px;padding:24px;">
      <p style="font-family:monospace;font-size:12px;color:#5FF3EC;margin:0 0 8px;">AURORA THREAT DATABASE · ${escapeHtml(String(org.report_id ?? org.id))}</p>
      <h1 style="font-size:20px;margin:0 0 12px;color:#FFFFFF;">Intelligence Report — ${escapeHtml(String(org.name))}</h1>
      ${coverNote ? `<p style="background:#162328;border-left:3px solid #5FF3EC;padding:12px;border-radius:4px;margin:0 0 16px;">${escapeHtml(coverNote)}</p>` : ''}
      <table style="width:100%;border-collapse:collapse;margin-bottom:20px;font-size:14px;">
        <tr><td style="padding:6px 0;color:#859492;">Organisation ID</td><td style="padding:6px 0;font-family:monospace;">${escapeHtml(String(org.id))}</td></tr>
        <tr><td style="padding:6px 0;color:#859492;">Sector & Location</td><td style="padding:6px 0;">${escapeHtml(String(org.type))} · ${escapeHtml(String(org.location_full ?? org.location))}</td></tr>
        <tr><td style="padding:6px 0;color:#859492;">Risk Assessment</td><td style="padding:6px 0;"><strong>${escapeHtml(String(org.risk_score))} / 100</strong> (${escapeHtml(String(org.risk_level))})</td></tr>
        <tr><td style="padding:6px 0;color:#859492;">Mitigation SLA</td><td style="padding:6px 0;">${escapeHtml(String(org.mitigation_sla))}</td></tr>
      </table>

      <h2 style="font-size:16px;margin:16px 0 8px;color:#FFFFFF;">Associated Threat Profiles (${threats.length})</h2>
      <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:16px;">
        <thead>
          <tr style="text-align:left;color:#859492;border-bottom:1px solid #3C4948;">
            <th style="padding:8px;">ID</th><th style="padding:8px;">Name</th><th style="padding:8px;">Severity</th><th style="padding:8px;">Status</th>
          </tr>
        </thead>
        <tbody>${threatRows || '<tr><td colspan="4" style="padding:8px;color:#859492;">No associated threats.</td></tr>'}</tbody>
      </table>

      <h2 style="font-size:16px;margin:16px 0 8px;color:#FFFFFF;">Associated Incidents (${incidents.length})</h2>
      <table style="width:100%;border-collapse:collapse;font-size:13px;">
        <thead>
          <tr style="text-align:left;color:#859492;border-bottom:1px solid #3C4948;">
            <th style="padding:8px;">ID</th><th style="padding:8px;">Title</th><th style="padding:8px;">Severity</th><th style="padding:8px;">Status</th>
          </tr>
        </thead>
        <tbody>${incidentRows || '<tr><td colspan="4" style="padding:8px;color:#859492;">No associated incidents.</td></tr>'}</tbody>
      </table>
      <p style="font-size:12px;color:#859492;margin-top:20px;">Full Markdown briefing attached as ${escapeHtml(String(org.id))}-intelligence-report.md.</p>
    </div>
  </div>`;
}

export async function handleSendOrganisationReportRequest(
  req: Request,
  deps: SendReportDeps = {},
): Promise<Response> {
  const preflightOrCorsError = handleCorsPreflight(req);
  if (preflightOrCorsError) {
    return preflightOrCorsError;
  }

  const corsHeaders = resolveCorsPolicy(req).headers;

  if (req.method !== 'POST') {
    return errorResponse('Method not allowed. Use POST.', 405, corsHeaders);
  }

  const authResult = await authenticateCaller(req, corsHeaders, deps.createClient);
  if (!authResult.ok) {
    return authResult.response;
  }

  const { adminClient, caller } = authResult;

  // Strictly enforce Admin or Analyst role
  if (caller.role !== 'Admin' && caller.role !== 'Analyst') {
    return errorResponse(
      'Forbidden: Viewers cannot dispatch organisation intelligence reports.',
      403,
      corsHeaders,
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return errorResponse('Invalid JSON request payload.', 400, corsHeaders);
  }

  const organisationId = typeof body.organisationId === 'string' ? body.organisationId.trim() : '';
  const recipientEmail =
    typeof body.recipientEmail === 'string' ? body.recipientEmail.trim().toLowerCase() : '';
  const rawSubject =
    typeof body.subject === 'string' ? body.subject.replace(/[\r\n]+/g, ' ').trim() : '';
  const message = typeof body.message === 'string' ? body.message.trim() : '';

  if (!organisationId) {
    return errorResponse('organisationId is required.', 400, corsHeaders);
  }
  if (!recipientEmail || !isValidEmail(recipientEmail) || recipientEmail.length > 254) {
    return errorResponse('A valid recipient email address is required.', 400, corsHeaders);
  }
  if (rawSubject.length > 200) {
    return errorResponse('Subject must be 200 characters or fewer.', 400, corsHeaders);
  }
  if (message.length > 4000) {
    return errorResponse('Cover message must be 4000 characters or fewer.', 400, corsHeaders);
  }

  const fetchImpl = deps.fetchFn ?? fetch;

  try {
    // 1. Fetch authoritative organisation record
    const { data: org, error: orgError } = await adminClient
      .from('organisations')
      .select('*')
      .eq('id', organisationId)
      .maybeSingle();

    if (orgError) {
      console.error('Organisation query error:', orgError);
      return errorResponse('Failed to retrieve organisation record.', 500, corsHeaders);
    }
    if (!org) {
      return errorResponse(`Organisation ${organisationId} not found.`, 404, corsHeaders);
    }

    // 2. Fetch linked threats and incidents from relationship tables
    const [{ data: threatLinks, error: threatErr }, { data: incidentLinks, error: incidentErr }] =
      await Promise.all([
        adminClient
          .from('organisation_threats')
          .select('threats (id, name, category, severity, status)')
          .eq('organisation_id', organisationId),
        adminClient
          .from('organisation_incidents')
          .select('incidents (id, title, severity, incident_date, status)')
          .eq('organisation_id', organisationId),
      ]);

    if (threatErr || incidentErr) {
      console.error('Relationship query error:', threatErr ?? incidentErr);
      return errorResponse(
        'Failed to retrieve correlated threat and incident records.',
        500,
        corsHeaders,
      );
    }

    const threats: LinkedThreat[] = (threatLinks ?? [])
      .map((row: Record<string, unknown>) => row.threats as LinkedThreat | null)
      .filter((t): t is LinkedThreat => Boolean(t));

    const incidents: LinkedIncident[] = (incidentLinks ?? [])
      .map((row: Record<string, unknown>) => row.incidents as LinkedIncident | null)
      .filter((i): i is LinkedIncident => Boolean(i));

    const subject = rawSubject || `AURORA Intelligence Report — ${org.name} (${org.id})`;
    const reportMarkdown = buildReportMarkdown(org, threats, incidents);
    const reportHtml = buildEmailHtml(org, threats, incidents, message);
    const fullTextBody = message ? `${message}\n\n${reportMarkdown}` : reportMarkdown;

    // 3. Read Resend secrets strictly from Edge Function environment
    const resendApiKey = Deno.env.get('RESEND_API_KEY')?.trim();
    const resendFromEmail = Deno.env.get('RESEND_FROM_EMAIL')?.trim();

    if (!resendApiKey || !resendFromEmail) {
      await adminClient.from('report_dispatches').insert({
        organisation_id: org.id,
        organisation_name: org.name,
        recipient_email: recipientEmail,
        subject,
        message,
        bytes: reportMarkdown.length,
        delivery_status: 'failed',
        provider_event_type: 'config.missing',
        provider_error: 'Resend secrets not configured.',
        sent_by: caller.id,
      });

      await adminClient.from('activity_logs').insert({
        actor_profile_id: caller.id,
        user_name: caller.name,
        user_code: caller.user_code,
        action: `Failed report email dispatch to ${recipientEmail} (provider secret missing)`,
        record_ref: org.id,
        record_route: `/organisations/${org.id}/report`,
        activity_type: 'Export',
        tone: 'error',
      });

      return errorResponse(
        'Email provider is not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL as Supabase Edge Function secrets.',
        503,
        corsHeaders,
      );
    }

    // 4. Submit email to Resend API; HTTP 2xx only means 'accepted', NOT confirmed delivered ('sent')
    const resendResponse = await fetchImpl('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: resendFromEmail,
        to: [recipientEmail],
        subject,
        html: reportHtml,
        text: fullTextBody,
        attachments: [
          {
            filename: `${org.id}-intelligence-report.md`,
            content: utf8ToBase64(reportMarkdown),
          },
        ],
      }),
    });

    const resendPayload = await resendResponse.json().catch(() => null);
    const providerMessageId =
      resendPayload && typeof resendPayload.id === 'string' ? resendPayload.id : null;

    if (!resendResponse.ok || !providerMessageId) {
      const providerErrorMessage =
        (resendPayload && typeof resendPayload.message === 'string' && resendPayload.message) ||
        'Email provider rejected the dispatch request.';
      console.error('Resend API failure:', resendResponse.status, resendPayload);

      await adminClient.from('report_dispatches').insert({
        organisation_id: org.id,
        organisation_name: org.name,
        recipient_email: recipientEmail,
        subject,
        message,
        bytes: reportMarkdown.length,
        delivery_status: 'failed',
        provider_event_type: 'api.rejected',
        provider_error: providerErrorMessage,
        sent_by: caller.id,
      });

      await adminClient.from('activity_logs').insert({
        actor_profile_id: caller.id,
        user_name: caller.name,
        user_code: caller.user_code,
        action: `Failed report email dispatch to ${recipientEmail} (provider rejected)`,
        record_ref: org.id,
        record_route: `/organisations/${org.id}/report`,
        activity_type: 'Export',
        tone: 'error',
      });

      return errorResponse(providerErrorMessage, 502, corsHeaders);
    }

    // 5. Mark as 'accepted' (never 'sent') until Resend webhook confirms 'email.delivered'
    const { data: dispatchRecord, error: dispatchInsertError } = await adminClient
      .from('report_dispatches')
      .insert({
        organisation_id: org.id,
        organisation_name: org.name,
        recipient_email: recipientEmail,
        subject,
        message,
        bytes: reportMarkdown.length,
        delivery_status: 'accepted',
        provider_message_id: providerMessageId,
        provider_event_type: 'api.accepted',
        sent_by: caller.id,
      })
      .select('*')
      .single();

    if (dispatchInsertError || !dispatchRecord) {
      console.error('Dispatch record insert error:', dispatchInsertError);
      return errorResponse(
        'Email was accepted by provider, but dispatch persistence failed.',
        500,
        corsHeaders,
      );
    }

    const { error: auditError } = await adminClient.from('activity_logs').insert({
      actor_profile_id: caller.id,
      user_name: caller.name,
      user_code: caller.user_code,
      action: `Queued intelligence report email to ${recipientEmail} (awaiting delivery confirmation)`,
      record_ref: org.id,
      record_route: `/organisations/${org.id}/report`,
      activity_type: 'Export',
      tone: 'info',
    });

    if (auditError) {
      console.error('activity_logs insert error during report dispatch:', auditError);
      return errorResponse(
        'Dispatch persisted, but audit logging failed.',
        500,
        corsHeaders,
      );
    }

    return jsonResponse(
      {
        ok: true,
        record: dispatchRecord,
      },
      202,
      corsHeaders,
    );
  } catch (err) {
    console.error('send-organisation-report unexpected error:', err);
    return errorResponse(
      'An internal error occurred while dispatching the intelligence report.',
      500,
      corsHeaders,
    );
  }
}

if (typeof Deno !== 'undefined' && typeof Deno.serve === 'function') {
  Deno.serve((req: Request) => handleSendOrganisationReportRequest(req));
}
