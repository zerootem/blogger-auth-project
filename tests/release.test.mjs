import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = process.cwd();
const assets = resolve(root, 'dist/assets');

test('build output contains stable Blogger entrypoints and version marker', async () => {
  const required = ['auth.js', 'auth.css', 'toast.js', 'toast.css', 'fab.js', 'version.json'];
  for (const file of required) {
    await assert.doesNotReject(readFile(resolve(assets, file)), `missing dist/assets/${file}`);
  }
  const version = JSON.parse(await readFile(resolve(assets, 'version.json'), 'utf8'));
  assert.equal(typeof version.buildId, 'string');
  assert.ok(Number.isFinite(Date.parse(version.buildId)), 'buildId must be a parseable timestamp');
});

test('toast updater bundle embeds the same build ID and no unresolved placeholder', async () => {
  const version = JSON.parse(await readFile(resolve(assets, 'version.json'), 'utf8'));
  const toast = await readFile(resolve(assets, 'toast.js'), 'utf8');
  assert.doesNotMatch(toast, /__BUILD_ID__/);
  assert.ok(toast.includes(version.buildId), 'toast bundle build ID must match version.json');
});

test('version marker is configured not to be cached by Cloudflare Pages', async () => {
  const headers = await readFile(resolve(root, 'dist/_headers'), 'utf8');
  assert.match(headers, /\/assets\/version\.json[\s\S]*?Cache-Control:\s*no-store/);
});

test('migration enables RLS and avoids unconditional authenticated policies', async () => {
  const sql = await readFile(resolve(root, 'supabase/migrations/20261211005713_auth_and_community.sql'), 'utf8');
  for (const table of ['member_profiles', 'community_members', 'community_messages', 'member_login_events']) {
    assert.match(sql, new RegExp(`ALTER TABLE public\\.${table} ENABLE ROW LEVEL SECURITY`, 'i'));
  }
  assert.match(sql, /WITH CHECK \(user_id = \(SELECT auth\.uid\(\)\)\)/i);
  assert.match(sql, /WITH CHECK \(sender_id = \(SELECT auth\.uid\(\)\)\)/i);
  assert.doesNotMatch(sql, /USING\s*\(\s*true\s*\)/i);
  assert.match(sql, /FROM PUBLIC, anon, authenticated/i);
  assert.match(sql, /ALTER TABLE public\.profiles ENABLE ROW LEVEL SECURITY/i);
  assert.match(sql, /ALTER TABLE public\.sessions ENABLE ROW LEVEL SECURITY/i);
});

test('legacy RLS event function is not executable by API roles', async () => {
  const sql = await readFile(resolve(root, 'supabase/migrations/20261211010009_revoke_legacy_rls_autofunc_exec.sql'), 'utf8');
  assert.match(sql, /REVOKE EXECUTE ON FUNCTION public\.rls_auto_enable\(\) FROM PUBLIC, anon, authenticated/i);
});
