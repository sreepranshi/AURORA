import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const __dirname = dirname(fileURLToPath(import.meta.url));
const FUNCTIONS_DIR = resolve(__dirname, '../functions');
const ESBUILD_BIN = resolve(
  __dirname,
  '../../../frontend/node_modules/.bin/esbuild' + (process.platform === 'win32' ? '.cmd' : ''),
);

const tempOutDir = mkdtempSync(join(tmpdir(), 'aurora-ef-tests-'));

// Bundle the actual TypeScript Edge Functions into ESM modules for Node 24 test execution
const build = spawnSync(
  ESBUILD_BIN,
  [
    join(FUNCTIONS_DIR, '_shared/auth.ts'),
    join(FUNCTIONS_DIR, 'manage-users/index.ts'),
    join(FUNCTIONS_DIR, 'send-organisation-report/index.ts'),
    join(FUNCTIONS_DIR, 'resend-webhook/index.ts'),
    '--bundle',
    '--format=esm',
    '--platform=neutral',
    '--main-fields=module,main',
    '--external:https://esm.sh/@supabase/supabase-js@2.49.1',
    `--outdir=${tempOutDir}`,
  ],
  { stdio: 'pipe', shell: process.platform === 'win32' },
);

if (build.status !== 0) {
  console.error(build.stderr.toString());
  console.error(build.stdout.toString());
  rmSync(tempOutDir, { recursive: true, force: true });
  process.exit(1);
}

// Create a stub module for https://esm.sh/@supabase/supabase-js@2.49.1 so Node ESM resolution succeeds
// while actual tests pass mock createClient via dependency injection.
process.env.AURORA_EF_BUILD_DIR = tempOutDir;

const testRunner = spawnSync(
  process.execPath,
  ['--test', join(__dirname, 'edge-functions.test.mjs')],
  { stdio: 'inherit', env: process.env },
);

rmSync(tempOutDir, { recursive: true, force: true });
process.exit(testRunner.status ?? 1);
