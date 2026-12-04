import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

export interface CallerProfile {
  id: string;
  user_code: string;
  name: string;
  email: string;
  role: 'Admin' | 'Analyst' | 'Viewer';
  status: 'Active' | 'Deactivated';
}

export type CreateSupabaseClientFn = (
  url: string,
  key: string,
  options?: Record<string, unknown>,
) => SupabaseClient;

const LOCAL_DEV_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];

export function isProductionEnvironment(): boolean {
  const appEnv = (Deno.env.get('ENVIRONMENT') ?? Deno.env.get('APP_ENV') ?? '').trim().toLowerCase();
  if (appEnv === 'production') return true;
  if (appEnv === 'development' || appEnv === 'local' || appEnv === 'test') return false;

  const deploymentId = (Deno.env.get('DENO_DEPLOYMENT_ID') ?? '').trim();
  if (deploymentId) return true;

  const supabaseUrl = (Deno.env.get('SUPABASE_URL') ?? '').trim().toLowerCase();
  return supabaseUrl.startsWith('https://');
}

export function resolveCorsPolicy(req: Request): {
  allowed: boolean;
  misconfigured: boolean;
  headers: Record<string, string>;
} {
  const rawAllowed = (Deno.env.get('ALLOWED_ORIGIN') ?? '').trim();
  const isProd = isProductionEnvironment();

  const parsedOrigins = rawAllowed
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  // Never allow wildcard or missing ALLOWED_ORIGIN in production
  if (isProd && (parsedOrigins.length === 0 || parsedOrigins.includes('*'))) {
    return {
      allowed: false,
      misconfigured: true,
      headers: { Vary: 'Origin' },
    };
  }

  // In local dev only, default to explicit localhost Vite origins (never wildcard '*')
  const effectiveOrigins =
    parsedOrigins.length > 0 && !parsedOrigins.includes('*') ? parsedOrigins : LOCAL_DEV_ORIGINS;

  const requestOrigin = (req.headers.get('Origin') ?? '').trim();
  if (!requestOrigin) {
    // Server-to-server or same-origin non-CORS request
    return {
      allowed: true,
      misconfigured: false,
      headers: { Vary: 'Origin' },
    };
  }

  if (!effectiveOrigins.includes(requestOrigin)) {
    return {
      allowed: false,
      misconfigured: false,
      headers: { Vary: 'Origin' },
    };
  }

  return {
    allowed: true,
    misconfigured: false,
    headers: {
      'Access-Control-Allow-Origin': requestOrigin,
      'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      Vary: 'Origin',
    },
  };
}

export function handleCorsPreflight(req: Request): Response | null {
  const policy = resolveCorsPolicy(req);
  if (policy.misconfigured) {
    console.error('CORS misconfiguration: ALLOWED_ORIGIN must be explicitly set in production.');
    return new Response(
      JSON.stringify({ ok: false, error: 'Server CORS configuration error.' }),
      {
        status: 500,
        headers: { ...policy.headers, 'Content-Type': 'application/json; charset=utf-8' },
      },
    );
  }

  if (!policy.allowed) {
    return new Response(
      JSON.stringify({ ok: false, error: 'Origin not allowed by CORS policy.' }),
      {
        status: 403,
        headers: { ...policy.headers, 'Content-Type': 'application/json; charset=utf-8' },
      },
    );
  }

  if (req.method === 'OPTIONS') {
    return new Response('ok', { status: 200, headers: policy.headers });
  }

  return null;
}

export function jsonResponse(
  body: unknown,
  status = 200,
  corsHeaders: Record<string, string> = { Vary: 'Origin' },
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
}

export function errorResponse(
  message: string,
  status = 400,
  corsHeaders: Record<string, string> = { Vary: 'Origin' },
): Response {
  return jsonResponse({ ok: false, error: message }, status, corsHeaders);
}

export async function authenticateCaller(
  req: Request,
  corsHeaders: Record<string, string>,
  createClientFn: CreateSupabaseClientFn = createClient as unknown as CreateSupabaseClientFn,
): Promise<
  | { ok: true; adminClient: SupabaseClient; caller: CallerProfile }
  | { ok: false; response: Response }
> {
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variable.');
    return { ok: false, response: errorResponse('Server configuration error.', 500, corsHeaders) };
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  if (!match) {
    return {
      ok: false,
      response: errorResponse('Missing or invalid Authorization header.', 401, corsHeaders),
    };
  }

  const jwt = match[1];
  const adminClient = createClientFn(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  // Cryptographically verify JWT via Supabase Auth
  const { data: userData, error: userError } = await adminClient.auth.getUser(jwt);
  if (userError || !userData?.user) {
    return {
      ok: false,
      response: errorResponse('Invalid or expired authentication token.', 401, corsHeaders),
    };
  }

  // Reject banned auth users even before profile lookup
  const bannedUntil = (userData.user as { banned_until?: string | null }).banned_until;
  if (bannedUntil && new Date(bannedUntil).getTime() > Date.now()) {
    return {
      ok: false,
      response: errorResponse('Account is deactivated. Session rejected.', 403, corsHeaders),
    };
  }

  // Fetch authoritative role and account status from public.profiles
  const { data: profile, error: profileError } = await adminClient
    .from('profiles')
    .select('id, user_code, name, email, role, status')
    .eq('id', userData.user.id)
    .maybeSingle();

  if (profileError || !profile) {
    return {
      ok: false,
      response: errorResponse('Authenticated operator profile not found.', 403, corsHeaders),
    };
  }

  if (profile.status !== 'Active') {
    return {
      ok: false,
      response: errorResponse('Account is deactivated. Administrative access denied.', 403, corsHeaders),
    };
  }

  return {
    ok: true,
    adminClient,
    caller: profile as CallerProfile,
  };
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}
