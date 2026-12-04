import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';

const buildDir = process.env.AURORA_EF_BUILD_DIR;
assert.ok(buildDir, 'AURORA_EF_BUILD_DIR must be set by run-edge-function-tests.mjs');

// Install minimal Deno.env shim before importing compiled Edge Function modules
const envStore = new Map();
globalThis.Deno = {
  env: {
    get(key) {
      return envStore.get(key);
    },
  },
};

function setEnv(overrides = {}) {
  envStore.clear();
  envStore.set('SUPABASE_URL', 'https://project-ref.supabase.co');
  envStore.set('SUPABASE_SERVICE_ROLE_KEY', 'test-service-role-key');
  envStore.set('ENVIRONMENT', 'production');
  envStore.set('ALLOWED_ORIGIN', 'https://aurora.example.com');
  envStore.set('RESEND_API_KEY', 're_test_key');
  envStore.set('RESEND_FROM_EMAIL', 'AURORA <reports@aurora.example.com>');
  envStore.set('RESEND_WEBHOOK_SECRET', 'whsec_' + Buffer.from('super-secret-webhook-key-32bytes').toString('base64'));
  for (const [k, v] of Object.entries(overrides)) {
    if (v === undefined) envStore.delete(k);
    else envStore.set(k, v);
  }
}

// Re-route esm.sh import in Node ESM via module loader hook? Even simpler:
// bundle with `--external` was only needed if static import fails; let's check if Node fails on https:// import.
// Wait: we can register a tiny loader or intercept via node:module registerHooks if needed.
// Let's check Node 24's built-in module.registerHooks!
import module from 'node:module';
if (typeof module.registerHooks === 'function') {
  module.registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier.startsWith('https://esm.sh/@supabase/supabase-js')) {
        return { shortCircuit: true, url: 'data:text/javascript,export function createClient(){ throw new Error("Use DI createClient in tests"); }' };
      }
      return nextResolve(specifier, context);
    },
  });
}

const { handleManageUsersRequest } = await import(
  pathToFileURL(join(buildDir, 'manage-users/index.js')).href
);
const { handleSendOrganisationReportRequest } = await import(
  pathToFileURL(join(buildDir, 'send-organisation-report/index.js')).href
);
const { handleResendWebhookRequest, verifySvixSignature } = await import(
  pathToFileURL(join(buildDir, 'resend-webhook/index.js')).href
);

function createMockSupabase(initialState = {}, failures = {}) {
  const state = {
    authUsers: new Map(initialState.authUsers ?? []),
    profiles: [...(initialState.profiles ?? [])],
    user_settings: [...(initialState.user_settings ?? [])],
    activity_logs: [...(initialState.activity_logs ?? [])],
    organisations: [...(initialState.organisations ?? [])],
    organisation_threats: [...(initialState.organisation_threats ?? [])],
    organisation_incidents: [...(initialState.organisation_incidents ?? [])],
    report_dispatches: [...(initialState.report_dispatches ?? [])],
    revokedSessions: [],
    deletedAuthUsers: [],
    updatedAuthUsers: [],
  };

  let userSeq = 30;

  function makeQuery(table) {
    let op = 'select';
    let payload = null;
    const filters = [];

    const builder = {
      select() {
        return builder;
      },
      eq(col, val) {
        filters.push((row) => row[col] === val);
        return builder;
      },
      insert(data) {
        op = 'insert';
        payload = data;
        return builder;
      },
      upsert(data) {
        op = 'upsert';
        payload = data;
        return builder;
      },
      update(data) {
        op = 'update';
        payload = data;
        return builder;
      },
      async maybeSingle() {
        const res = await exec();
        if (res.error) return { data: null, error: res.error };
        return { data: res.data[0] ?? null, error: null };
      },
      async single() {
        const res = await exec();
        if (res.error) return { data: null, error: res.error };
        if (!res.data[0]) return { data: null, error: { message: 'No row returned' } };
        return { data: res.data[0], error: null };
      },
      then(resolvePromise, rejectPromise) {
        return exec().then(resolvePromise, rejectPromise);
      },
    };

    async function exec() {
      if (failures[`${table}:${op}`]) {
        return { data: null, error: { message: `Simulated ${table}:${op} failure` } };
      }

      const rows = state[table];
      const matches = (r) => filters.every((fn) => fn(r));

      if (op === 'select') {
        return { data: rows.filter(matches), error: null };
      }
      if (op === 'insert') {
        const item = { ...payload };
        if (table === 'profiles' && (!item.user_code || !item.user_code.trim())) {
          const prefix = item.role === 'Admin' ? 'ADM' : item.role === 'Analyst' ? 'ANL' : 'VWR';
          item.user_code = `USR-${prefix}-${String(userSeq++).padStart(3, '0')}`;
          item.initials = 'AU';
          item.status_detail = 'Active · MFA Enforced';
        }
        if (table === 'report_dispatches' && !item.id) {
          item.id = `disp-${rows.length + 1}`;
        }
        rows.push(item);
        return { data: [item], error: null };
      }
      if (op === 'upsert') {
        rows.push({ ...payload });
        return { data: [{ ...payload }], error: null };
      }
      if (op === 'update') {
        const updated = [];
        for (let i = 0; i < rows.length; i += 1) {
          if (matches(rows[i])) {
            rows[i] = { ...rows[i], ...payload };
            updated.push(rows[i]);
          }
        }
        return { data: updated, error: null };
      }
      return { data: [], error: null };
    }

    return builder;
  }

  const client = {
    state,
    auth: {
      async getUser(jwt) {
        const user = state.authUsers.get(jwt);
        if (!user) return { data: { user: null }, error: { message: 'Invalid token' } };
        return { data: { user }, error: null };
      },
      admin: {
        async createUser({ email, user_metadata }) {
          if (failures['auth:createUser']) {
            return { data: null, error: { message: 'Auth create failed' } };
          }
          const id = `new-user-${userSeq}`;
          const created = { id, email, user_metadata };
          state.authUsers.set(`jwt-${id}`, created);
          return { data: { user: created }, error: null };
        },
        async deleteUser(id) {
          state.deletedAuthUsers.push(id);
          const idx = state.profiles.findIndex((p) => p.id === id);
          if (idx >= 0) state.profiles.splice(idx, 1);
          return { data: {}, error: null };
        },
        async updateUserById(id, attrs) {
          if (failures['auth:updateUserById']) {
            return { data: null, error: { message: 'Auth update failed' } };
          }
          state.updatedAuthUsers.push({ id, attrs });
          return { data: { user: { id, ...attrs } }, error: null };
        },
      },
    },
    from(table) {
      return makeQuery(table);
    },
    async rpc(fnName, args) {
      if (failures[`rpc:${fnName}`]) {
        return { data: null, error: { message: `RPC ${fnName} failed` } };
      }
      if (fnName === 'revoke_user_sessions') {
        state.revokedSessions.push(args.p_user_id);
      }
      return { data: null, error: null };
    },
  };

  return { createClient: () => client, client };
}

const IDS = {
  ADM1: '11111111-1111-4111-8111-111111111014',
  ADM2: '11111111-1111-4111-8111-111111111015',
  ANL1: '22222222-2222-4222-8222-222222222006',
  VWR1: '33333333-3333-4333-8333-333333333019',
  DEC1: '44444444-4444-4444-8444-444444444003',
};

function baseState() {
  return {
    authUsers: [
      ['jwt-admin', { id: IDS.ADM1, email: 'admin@aurora-intel.org' }],
      ['jwt-analyst', { id: IDS.ANL1, email: 'analyst@aurora-intel.org' }],
      ['jwt-viewer', { id: IDS.VWR1, email: 'viewer@aurora-intel.org' }],
      ['jwt-deactivated', { id: IDS.DEC1, email: 'deactivated@aurora-intel.org' }],
      ['jwt-banned', { id: IDS.ANL1, email: 'analyst@aurora-intel.org', banned_until: '2099-01-01T00:00:00Z' }],
    ],
    profiles: [
      { id: IDS.ADM1, user_code: 'USR-ADM-014', name: 'Elena Rostova', email: 'admin@aurora-intel.org', role: 'Admin', status: 'Active' },
      { id: IDS.ADM2, user_code: 'USR-ADM-015', name: 'Other Admin', email: 'admin2@aurora-intel.org', role: 'Admin', status: 'Active' },
      { id: IDS.ANL1, user_code: 'USR-ANL-006', name: 'Marcus Vance', email: 'analyst@aurora-intel.org', role: 'Analyst', status: 'Active' },
      { id: IDS.VWR1, user_code: 'USR-VWR-019', name: 'Sora Takahashi', email: 'viewer@aurora-intel.org', role: 'Viewer', status: 'Active' },
      { id: IDS.DEC1, user_code: 'USR-ANL-003', name: 'Devon Kestrel', email: 'deactivated@aurora-intel.org', role: 'Analyst', status: 'Deactivated' },
    ],
    organisations: [
      {
        id: 'ORG-1042',
        name: 'Helios Financial Group',
        domain: 'helios-fin.org',
        location: 'Zurich, CH',
        type: 'Financial Services',
        risk_level: 'Critical',
        risk_score: 88,
        mitigation_sla: '89.5%',
        ciso_name: 'Henrik Lindholm',
        contact_email: 'soc@helios-fin.org',
        report_findings: [],
      },
    ],
  };
}

function signSvix(rawBody, secret, id = 'msg_1', ts = Math.floor(Date.now() / 1000)) {
  const keyBytes = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  const sig = crypto
    .createHmac('sha256', keyBytes)
    .update(`${id}.${ts}.${rawBody}`)
    .digest('base64');
  return {
    'svix-id': id,
    'svix-timestamp': String(ts),
    'svix-signature': `v1,${sig}`,
  };
}

test('CORS: production fails closed when ALLOWED_ORIGIN is missing or wildcard, and blocks foreign origins', async () => {
  const { createClient } = createMockSupabase(baseState());

  setEnv({ ALLOWED_ORIGIN: undefined, ENVIRONMENT: 'production' });
  const missingResp = await handleManageUsersRequest(
    new Request('https://fn.test/manage-users', {
      method: 'OPTIONS',
      headers: { Origin: 'https://aurora.example.com' },
    }),
    { createClient },
  );
  assert.equal(missingResp.status, 500);
  assert.equal(missingResp.headers.get('Access-Control-Allow-Origin'), null);

  setEnv({ ALLOWED_ORIGIN: '*', ENVIRONMENT: 'production' });
  const wildcardResp = await handleManageUsersRequest(
    new Request('https://fn.test/manage-users', {
      method: 'OPTIONS',
      headers: { Origin: 'https://aurora.example.com' },
    }),
    { createClient },
  );
  assert.equal(wildcardResp.status, 500);
  assert.equal(wildcardResp.headers.get('Access-Control-Allow-Origin'), null);

  setEnv({ ALLOWED_ORIGIN: 'https://aurora.example.com', ENVIRONMENT: 'production' });
  const foreignResp = await handleManageUsersRequest(
    new Request('https://fn.test/manage-users', {
      method: 'POST',
      headers: { Origin: 'https://evil.example.net', Authorization: 'Bearer jwt-admin' },
      body: JSON.stringify({ action: 'create' }),
    }),
    { createClient },
  );
  assert.equal(foreignResp.status, 403);
  assert.equal(foreignResp.headers.get('Access-Control-Allow-Origin'), null);

  const allowedResp = await handleManageUsersRequest(
    new Request('https://fn.test/manage-users', {
      method: 'OPTIONS',
      headers: { Origin: 'https://aurora.example.com' },
    }),
    { createClient },
  );
  assert.equal(allowedResp.status, 200);
  assert.equal(allowedResp.headers.get('Access-Control-Allow-Origin'), 'https://aurora.example.com');
});

test('Session security: deactivated or banned users are rejected even with valid JWTs', async () => {
  setEnv();
  const { createClient } = createMockSupabase(baseState());

  const decUserRes = await handleSendOrganisationReportRequest(
    new Request('https://fn.test/send-organisation-report', {
      method: 'POST',
      headers: { Authorization: 'Bearer jwt-deactivated', 'Content-Type': 'application/json' },
      body: JSON.stringify({ organisationId: 'ORG-1042', recipientEmail: 'soc@helios-fin.org' }),
    }),
    { createClient },
  );
  assert.equal(decUserRes.status, 403);

  const bannedRes = await handleSendOrganisationReportRequest(
    new Request('https://fn.test/send-organisation-report', {
      method: 'POST',
      headers: { Authorization: 'Bearer jwt-banned', 'Content-Type': 'application/json' },
      body: JSON.stringify({ organisationId: 'ORG-1042', recipientEmail: 'soc@helios-fin.org' }),
    }),
    { createClient },
  );
  assert.equal(bannedRes.status, 403);
});

test('manage-users: enforces Admin-only, Admin-role lock, self-role lock, and revokes sessions on deactivation', async () => {
  setEnv();
  const { createClient, client } = createMockSupabase(baseState());

  // Analyst cannot manage users
  const analystRes = await handleManageUsersRequest(
    new Request('https://fn.test/manage-users', {
      method: 'POST',
      headers: { Authorization: 'Bearer jwt-analyst', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_status', targetUserId: IDS.VWR1 }),
    }),
    { createClient },
  );
  assert.equal(analystRes.status, 403);

  // Admin cannot modify own role
  const selfRoleRes = await handleManageUsersRequest(
    new Request('https://fn.test/manage-users', {
      method: 'POST',
      headers: { Authorization: 'Bearer jwt-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_role', targetUserId: IDS.ADM1, role: 'Analyst' }),
    }),
    { createClient },
  );
  assert.equal(selfRoleRes.status, 403);

  // Admin cannot modify another Admin's role
  const otherAdminRes = await handleManageUsersRequest(
    new Request('https://fn.test/manage-users', {
      method: 'POST',
      headers: { Authorization: 'Bearer jwt-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'update_role', targetUserId: IDS.ADM2, role: 'Viewer' }),
    }),
    { createClient },
  );
  assert.equal(otherAdminRes.status, 403);

  // Deactivating Analyst bans user AND revokes active sessions
  const deactivateRes = await handleManageUsersRequest(
    new Request('https://fn.test/manage-users', {
      method: 'POST',
      headers: { Authorization: 'Bearer jwt-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'toggle_status', targetUserId: IDS.ANL1 }),
    }),
    { createClient },
  );
  assert.equal(deactivateRes.status, 200);
  assert.deepEqual(client.state.revokedSessions, [IDS.ANL1]);
  assert.equal(client.state.profiles.find((p) => p.id === IDS.ANL1).status, 'Deactivated');
});

test('manage-users: rolls back created user when user_settings or activity_logs fails', async () => {
  setEnv();

  // Case A: user_settings failure rolls back Auth user & profile
  const mockSettingsFail = createMockSupabase(baseState(), { 'user_settings:upsert': true });
  const resA = await handleManageUsersRequest(
    new Request('https://fn.test/manage-users', {
      method: 'POST',
      headers: { Authorization: 'Bearer jwt-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create',
        name: 'Aria Lindqvist',
        email: 'a.lindqvist@aurora-intel.org',
        password: 'StrongPassword#2026',
        role: 'Analyst',
      }),
    }),
    { createClient: mockSettingsFail.createClient },
  );
  assert.equal(resA.status, 500);
  assert.equal(mockSettingsFail.client.state.deletedAuthUsers.length, 1);

  // Case B: activity_logs failure rolls back Auth user & profile
  const mockAuditFail = createMockSupabase(baseState(), { 'activity_logs:insert': true });
  const resB = await handleManageUsersRequest(
    new Request('https://fn.test/manage-users', {
      method: 'POST',
      headers: { Authorization: 'Bearer jwt-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create',
        name: 'Aria Lindqvist',
        email: 'a.lindqvist@aurora-intel.org',
        password: 'StrongPassword#2026',
        role: 'Analyst',
      }),
    }),
    { createClient: mockAuditFail.createClient },
  );
  assert.equal(resB.status, 500);
  assert.equal(mockAuditFail.client.state.deletedAuthUsers.length, 1);

  // Case C: update_role rolls back profile and auth metadata when activity_logs fails
  const mockRoleAuditFail = createMockSupabase(baseState(), { 'activity_logs:insert': true });
  const resC = await handleManageUsersRequest(
    new Request('https://fn.test/manage-users', {
      method: 'POST',
      headers: { Authorization: 'Bearer jwt-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'update_role',
        targetUserId: IDS.ANL1,
        role: 'Viewer',
      }),
    }),
    { createClient: mockRoleAuditFail.createClient },
  );
  assert.equal(resC.status, 500);
  assert.equal(mockRoleAuditFail.client.state.profiles.find((p) => p.id === IDS.ANL1).role, 'Analyst');

  // Case D: toggle_status rolls back profile and session state when activity_logs fails
  const mockStatusAuditFail = createMockSupabase(baseState(), { 'activity_logs:insert': true });
  const resD = await handleManageUsersRequest(
    new Request('https://fn.test/manage-users', {
      method: 'POST',
      headers: { Authorization: 'Bearer jwt-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'toggle_status',
        targetUserId: IDS.ANL1,
      }),
    }),
    { createClient: mockStatusAuditFail.createClient },
  );
  assert.equal(resD.status, 500);
  assert.equal(mockStatusAuditFail.client.state.profiles.find((p) => p.id === IDS.ANL1).status, 'Active');

  // Case E: successful create generates user_code and records user_settings + activity_logs
  const mockCreateOk = createMockSupabase(baseState());
  const resE = await handleManageUsersRequest(
    new Request('https://fn.test/manage-users', {
      method: 'POST',
      headers: { Authorization: 'Bearer jwt-admin', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create',
        name: 'Aria Lindqvist',
        email: 'a.lindqvist@aurora-intel.org',
        password: 'StrongPassword#2026',
        role: 'Analyst',
      }),
    }),
    { createClient: mockCreateOk.createClient },
  );
  assert.equal(resE.status, 201);
  const resEBody = await resE.json();
  assert.match(resEBody.user.user_code, /^USR-ANL-\d{3,}$/);
  assert.equal(mockCreateOk.client.state.user_settings.length, 1);
  assert.equal(mockCreateOk.client.state.activity_logs.length, 1);
});

test('Email lifecycle: send-organisation-report marks accepted (never sent), and resend-webhook verifies signature & transitions status', async () => {
  setEnv();
  const { createClient, client } = createMockSupabase(baseState());

  // Viewer cannot send reports
  const viewerSend = await handleSendOrganisationReportRequest(
    new Request('https://fn.test/send-organisation-report', {
      method: 'POST',
      headers: { Authorization: 'Bearer jwt-viewer', 'Content-Type': 'application/json' },
      body: JSON.stringify({ organisationId: 'ORG-1042', recipientEmail: 'soc@helios-fin.org' }),
    }),
    { createClient },
  );
  assert.equal(viewerSend.status, 403);

  // Analyst sends report -> Resend returns 200 { id: 're_msg_999' } -> stored as 'accepted', HTTP 202
  const sendOk = await handleSendOrganisationReportRequest(
    new Request('https://fn.test/send-organisation-report', {
      method: 'POST',
      headers: { Authorization: 'Bearer jwt-analyst', 'Content-Type': 'application/json' },
      body: JSON.stringify({ organisationId: 'ORG-1042', recipientEmail: 'soc@helios-fin.org' }),
    }),
    {
      createClient,
      fetchFn: async () =>
        new Response(JSON.stringify({ id: 're_msg_999' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    },
  );
  assert.equal(sendOk.status, 202);
  const sendBody = await sendOk.json();
  assert.equal(sendBody.record.delivery_status, 'accepted');
  assert.equal(client.state.report_dispatches[0].delivery_status, 'accepted');

  // Webhook with invalid signature is rejected with 401
  const secret = envStore.get('RESEND_WEBHOOK_SECRET');
  const deliveredPayload = JSON.stringify({
    type: 'email.delivered',
    created_at: '2026-12-04T03:00:00.000Z',
    data: { email_id: 're_msg_999' },
  });
  const badSigRes = await handleResendWebhookRequest(
    new Request('https://fn.test/resend-webhook', {
      method: 'POST',
      headers: {
        'svix-id': 'msg_bad',
        'svix-timestamp': String(Math.floor(Date.now() / 1000)),
        'svix-signature': 'v1,invalidSignatureBase64==',
      },
      body: deliveredPayload,
    }),
    { createClient },
  );
  assert.equal(badSigRes.status, 401);
  assert.equal(client.state.report_dispatches[0].delivery_status, 'accepted');

  // Webhook with valid signature & email.delivery_delayed -> 'delayed'
  const delayedBody = JSON.stringify({
    type: 'email.delivery_delayed',
    data: { email_id: 're_msg_999' },
  });
  const delayedRes = await handleResendWebhookRequest(
    new Request('https://fn.test/resend-webhook', {
      method: 'POST',
      headers: signSvix(delayedBody, secret, 'msg_delay'),
      body: delayedBody,
    }),
    { createClient },
  );
  assert.equal(delayedRes.status, 200);
  assert.equal(client.state.report_dispatches[0].delivery_status, 'delayed');

  // Webhook with valid signature & email.delivered -> 'sent'
  const deliveredRes = await handleResendWebhookRequest(
    new Request('https://fn.test/resend-webhook', {
      method: 'POST',
      headers: signSvix(deliveredPayload, secret, 'msg_deliv'),
      body: deliveredPayload,
    }),
    { createClient },
  );
  assert.equal(deliveredRes.status, 200);
  assert.equal(client.state.report_dispatches[0].delivery_status, 'sent');
  assert.equal(client.state.report_dispatches[0].delivered_at, '2026-12-04T03:00:00.000Z');

  // Out-of-order email.sent after email.delivered does NOT downgrade 'sent' to 'queued'
  const lateSentBody = JSON.stringify({ type: 'email.sent', data: { email_id: 're_msg_999' } });
  const lateSentRes = await handleResendWebhookRequest(
    new Request('https://fn.test/resend-webhook', {
      method: 'POST',
      headers: signSvix(lateSentBody, secret, 'msg_late'),
      body: lateSentBody,
    }),
    { createClient },
  );
  assert.equal(lateSentRes.status, 200);
  assert.equal(client.state.report_dispatches[0].delivery_status, 'sent');

  // Webhook email.bounced -> 'bounced'
  const bouncedBody = JSON.stringify({
    type: 'email.bounced',
    data: { email_id: 're_msg_999', bounce: { message: '550 User unknown' } },
  });
  const bouncedRes = await handleResendWebhookRequest(
    new Request('https://fn.test/resend-webhook', {
      method: 'POST',
      headers: signSvix(bouncedBody, secret, 'msg_bounce'),
      body: bouncedBody,
    }),
    { createClient },
  );
  assert.equal(bouncedRes.status, 200);
  assert.equal(client.state.report_dispatches[0].delivery_status, 'bounced');
  assert.equal(client.state.report_dispatches[0].provider_error, '550 User unknown');

  // Expired timestamp rejected (replay protection)
  const expiredCheck = await verifySvixSignature(
    deliveredPayload,
    new Headers(signSvix(deliveredPayload, secret, 'msg_old', 1000000)),
    secret,
  );
  assert.equal(expiredCheck.valid, false);
});
