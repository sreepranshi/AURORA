import { requireSupabase } from './supabaseClient';

export async function sendOrganisationReportEmail({
  organisationId,
  recipientEmail,
  subject,
  message,
}) {
  const trimmedRecipient = String(recipientEmail ?? '').trim();
  if (!trimmedRecipient || !trimmedRecipient.includes('@')) {
    return { ok: false, error: 'A valid recipient email address is required.' };
  }

  try {
    const supabase = requireSupabase();
    const { data, error } = await supabase.functions.invoke('send-organisation-report', {
      body: {
        organisationId,
        recipientEmail: trimmedRecipient,
        subject: subject?.trim() || '',
        message: message?.trim() || '',
      },
    });

    if (error) {
      let msg = error.message || 'Failed to dispatch intelligence report.';
      if (error.context && typeof error.context.json === 'function') {
        try {
          const parsed = await error.context.json();
          if (parsed?.error) msg = parsed.error;
        } catch {
          // Keep fallback message
        }
      }
      return { ok: false, error: msg };
    }

    if (!data?.ok) {
      return { ok: false, error: data?.error || 'Email dispatch was not accepted.' };
    }

    return { ok: true, record: data.record };
  } catch (err) {
    return { ok: false, error: err?.message || 'Unexpected error dispatching email.' };
  }
}

export async function getOrganisationReportDispatches(organisationId) {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from('report_dispatches')
    .select('id, recipient_email, subject, delivery_status, provider_event_type, provider_error, sent_at, delivered_at')
    .eq('organisation_id', organisationId)
    .order('sent_at', { ascending: false })
    .limit(5);

  if (error) {
    return [];
  }
  return data ?? [];
}
