const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const active = (name) => fs.readFileSync(path.join(root, 'migrations', name), 'utf8');
const archived = (name) => fs.readFileSync(path.join(root, 'migration-archive', name), 'utf8');

const neutralized = [
  '20260930_foundation_core.sql',
  '20260930_meeting_realtime_authorization.sql',
  '20261001_production_rls_performance_hardening.sql',
  '20261005_resa_production_convergence.sql',
  '20261006200000_harden_resa_search_profiles.sql',
  '20261006204500_fix_resa_community_rls_recursion.sql',
  '20261008210000_resa_messaging_calling_convergence.sql',
  '20261207000100_resa_future_profile_cover.sql',
];

test('superseded historical migrations remain archived and cannot reintroduce old SQL', () => {
  for (const name of neutralized) {
    const current = active(name);
    const original = archived(name);
    assert.match(current, /select\s+1\s*;/i, name + ' must remain a harmless recorded no-op');
    const executable = current.replace(/--.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
    assert.ok(!/create\s+policy|create\s+or\s+replace\s+function|alter\s+publication|alter\s+table/i.test(executable), name + ' must not mutate the schema');
    assert.ok(original.length > current.length, name + ' original SQL must remain preserved');
  }
});

test('ministry reconciliation only adds validated data constraints', () => {
  const sql = active('20261009100000_reconcile_ministry_administration.sql');
  assert.match(sql, /ministry_programs_name_length_check/);
  assert.match(sql, /ministry_programs_date_range_check/);
  assert.match(sql, /ministry_reports_title_length_check/);
  assert.match(sql, /validate\s+constraint/i);
  assert.doesNotMatch(sql, /create\s+policy|drop\s+policy|grant\s+|revoke\s+/i);
});

test('Bible review schedule migration revokes unused authenticated DELETE privilege', () => {
  const sql = active('20261012173000_bible_review_schedule_sync.sql');
  assert.match(sql, /revoke\s+delete\s+on\s+public\.spiritual_bible_review_schedule\s+from\s+authenticated/i);
});


test('ministry profile migration is additive, idempotent and does not alter authorization', () => {
  const sql = active('20261011100000_ministry_profile_management.sql');
  for (const column of ['cover_image_url', 'focus_areas', 'age_range', 'official_url', 'source_label']) {
    assert.match(sql, new RegExp('add\\s+column\\s+if\\s+not\\s+exists\\s+' + column, 'i'), column + ' must be added idempotently');
  }
  assert.match(sql, /jsonb_typeof\s*\(\s*focus_areas\s*\)\s*=\s*'array'/i);
  assert.doesNotMatch(sql, /drop\\s+policy|create\\s+policy|grant\\s+|revoke\\s+/i);
});
