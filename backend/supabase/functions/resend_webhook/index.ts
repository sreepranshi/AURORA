import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import {
  type CreateSupabaseClientFn,
  errorResponse,
  jsonResponse,
} from '../_shared/auth.ts';

const WEBHOOK_TOLERANCE_SECONDS = 300;

export interface ResendWebhookDeps {
  createClient?: CreateSupabaseClientFn;
}

function decodeBase64ToBytes(base64: string): Uint8Array {
  const normalized = base64.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function encodeBytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function timingSafeEqualString(a: string, b: string): boolean {
  const aBytes = new TextEncoder().encode(a);
  const bBytes = new TextEncoder().encode(b);
  if (aBytes.length !== bBytes.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < aBytes.length; i += 1) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

export async function verifySvixSignature(
  rawBody: string,
  headers: Headers,
  webhookSecret: string,
  nowEpochSeconds = Math.floor(Date.now() / 1000),
): Promise<{ valid: boolean; reason?: string }> {
  const svixId = headers.get('svix-id')?.trim();
  const svixTimestamp = headers.get('svix-timestamp')?.trim();
  const svixSignature = headers.get('svix-signature')?.trim();

  if (!svixId || !svixTimestamp || !svixSignature) {
    return { valid: false, reason: 'Missing required Svix signature headers.' };
  }

  const parsedTimestamp = Number(svixTimestamp);
  if (!Number.isInteger(parsedTimestamp)) {
    return { valid: false, reason: 'Invalid svix-timestamp header.' };
  }

  if (Math.abs(nowEpochSeconds - parsedTimestamp) > WEBHOOK_TOLERANCE_SECONDS) {
    return { valid: false, reason: 'Webhook timestamp outside allowed tolerance window.' };
  }

  const secretBody = webhookSecret.startsWith('whsec_')
    ? webhookSecret.slice('whsec_'.length)
    : webhookSecret;

  let keyBytes: Uint8Array;
  try {
    keyBytes = decodeBase64ToBytes(secretBody);
  } catch {
    return { valid: false, reason: 'Malformed webhook secret.' };
  }

  const signedContent = new TextEncoder().encode(`${svixId}.${svixTimestamp}.${rawBody}`);
  const cryptoKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signatureBuffer = await crypto.subtle.sign('HMAC', cryptoKey, signedContent);
  const expectedSignature = encodeBytesToBase64(new Uint8Array(signatureBuffer));

  const signatures = svixSignature.split(/\s+/).filter(Boolean);
  for (const token of signatures) {
    const [version, candidate] = token.split(',', 2);
    if (version === 'v1' && candidate && timingSafeEqualString(candidate, expectedSignature)) {
      return { valid: true };
    }
  }

  return { valid: false, reason: 'Webhook signature verification failed.' };
}

interface MappedEventOutcome {
  deliveryStatus: 'queued' | 'sent' | 'delayed' | 'bounced' | 'failed';
  tone: 'info' | 'success' | 'warning' | 'error';
  actionVerb: string;
  errorDetail: string | null;
  setDeliveredAt: boolean;
}

function mapResendEvent(
  eventType: string,
  data: Record<string, unknown>,
): MappedEventOutcome | null {
  switch (eventType) {
    case 'email.sent':
      return {
        deliveryStatus: 'queued',
        tone: 'info',
        actionVerb: 'Resend queued report email for SMTP delivery',
        errorDetail: null,
        setDeliveredAt: false,
      };
    case 'email.delivered':
      return {
        deliveryStatus: 'sent',
        tone: 'success',
        actionVerb: 'Confirmed report email delivery',
        errorDetail: null,
        setDeliveredAt: true,
      };
    case 'email.delivery_delayed':
      return {
        deliveryStatus: 'delayed',
        tone: 'warning',
        actionVerb: 'Report email delivery delayed',
        errorDetail: 'Temporary delivery delay reported by recipient MX.',
        setDeliveredAt: false,
      };
    case 'email.bounced': {
      const bounce = data.bounce as Record<string, unknown> | undefined;
      const bounceMessage =
        (bounce && typeof bounce.message === 'string' && bounce.message) ||
        'Email bounced by recipient mail server.';
      return {
        deliveryStatus: 'bounced',
        tone: 'error',
        actionVerb: 'Report email bounced',
        errorDetail: bounceMessage,
        setDeliveredAt: false,
      };
    }
    case 'email.failed': {
      const failed = data.failed as Record<string, unknown> | undefined;
      const reason =
        (failed && typeof failed.reason === 'string' && failed.reason) ||
        'Email delivery failed at provider.';
      return {
        deliveryStatus: 'failed',
        tone: 'error',
        actionVerb: 'Report email delivery failed',
        errorDetail: reason,
        setDeliveredAt: false,
      };
    }
    case 'email.complained':
      return {
        deliveryStatus: 'failed',
        tone: 'error',
        actionVerb: 'Report email flagged with recipient complaint',
        errorDetail: 'Recipient reported spam complaint.',
        setDeliveredAt: false,
      };
    default:
      return null;
  }
}

export async function handleResendWebhookRequest(
  req: Request,
  deps: ResendWebhookDeps = {},
): Promise<Response> {
  if (req.method !== 'POST') {
    return errorResponse('Method not allowed. Use POST.', 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const webhookSecret = Deno.env.get('RESEND_WEBHOOK_SECRET')?.trim();

  if (!supabaseUrl || !serviceRoleKey || !webhookSecret) {
    console.error('Missing SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, or RESEND_WEBHOOK_SECRET.');
    return errorResponse('Webhook verification is not configured on the server.', 500);
  }

  const rawBody = await req.text();
  const verification = await verifySvixSignature(rawBody, req.headers, webhookSecret);
  if (!verification.valid) {
    return errorResponse(verification.reason ?? 'Unauthorized webhook signature.', 401);
  }

  let event: { type?: unknown; created_at?: unknown; data?: unknown };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return errorResponse('Invalid JSON webhook payload.', 400);
  }

  const eventType = typeof event.type === 'string' ? event.type.trim() : '';
  const data =
    event.data && typeof event.data === 'object'
      ? (event.data as Record<string, unknown>)
      : null;

  if (!eventType || !data) {
    return errorResponse('Malformed Resend webhook event structure.', 400);
  }

  const emailId = typeof data.email_id === 'string' ? data.email_id.trim() : '';
  if (!emailId) {
    return errorResponse('Webhook data.email_id is required.', 400);
  }

  const mapped = mapResendEvent(eventType, data);
  if (!mapped) {
    return jsonResponse({ ok: true, ignored: eventType }, 200);
  }

  const createClientFn =
    deps.createClient ?? (createClient as unknown as CreateSupabaseClientFn);
  const adminClient = createClientFn(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const { data: existingDispatch, error: fetchError } = await adminClient
    .from('report_dispatches')
    .select('id, organisation_id, recipient_email, delivery_status, sent_by')
    .eq('provider_message_id', emailId)
    .maybeSingle();

  if (fetchError) {
    console.error('Failed to query report_dispatches:', fetchError);
    return errorResponse('Database error looking up dispatch record.', 500);
  }

  if (!existingDispatch) {
    return jsonResponse({ ok: true, ignored: 'unknown_provider_message_id' }, 200);
  }

  // Prevent out-of-order 'email.sent' ('queued') from downgrading an already-delivered 'sent' record
  if (mapped.deliveryStatus === 'queued' && existingDispatch.delivery_status === 'sent') {
    return jsonResponse(
      { ok: true, unchanged: true, delivery_status: existingDispatch.delivery_status },
      200,
    );
  }

  const updateFields: Record<string, unknown> = {
    delivery_status: mapped.deliveryStatus,
    provider_event_type: eventType,
    provider_error: mapped.errorDetail,
  };

  if (mapped.setDeliveredAt) {
    updateFields.delivered_at =
      typeof event.created_at === 'string' ? event.created_at : new Date().toISOString();
  }

  const { data: updatedDispatch, error: updateError } = await adminClient
    .from('report_dispatches')
    .update(updateFields)
    .eq('id', existingDispatch.id)
    .select('*')
    .single();

  if (updateError || !updatedDispatch) {
    console.error('Failed to update report_dispatches:', updateError);
    return errorResponse('Failed to persist delivery status update.', 500);
  }

  const { error: auditError } = await adminClient.from('activity_logs').insert({
    actor_profile_id: existingDispatch.sent_by,
    user_name: 'Resend Delivery Webhook',
    user_code: 'WEBHOOK',
    action: `${mapped.actionVerb} (${existingDispatch.recipient_email})`,
    record_ref: existingDispatch.organisation_id,
    record_route: `/organisations/${existingDispatch.organisation_id}/report`,
    activity_type: 'Export',
    tone: mapped.tone,
  });

  if (auditError) {
    console.error('Failed to record webhook audit log:', auditError);
    return errorResponse('Delivery status updated, but audit log persistence failed.', 500);
  }

  return jsonResponse({ ok: true, record: updatedDispatch }, 200);
}

if (typeof Deno !== 'undefined' && typeof Deno.serve === 'function') {
  Deno.serve((req: Request) => handleResendWebhookRequest(req));
}
