import { createRequire } from 'node:module';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const entry = require.resolve(process.env.PLAYWRIGHT_MODULE || '@playwright/test');
const cli = path.join(path.dirname(entry), 'cli.js');
const result = spawnSync(process.execPath, [cli, 'test', '--config', 'e2e/playwright.config.cjs',
  ...process.argv.slice(2)], { stdio: 'inherit', env: process.env });
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
