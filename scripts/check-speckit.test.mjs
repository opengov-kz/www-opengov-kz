/*
  OpenGov.kz: tests of scripts/check-speckit.mjs (Issue #77).

    node --test scripts/check-speckit.test.mjs

  Every test copies the real installation (.specify/ and .claude/skills/speckit-*) to a new temporary folder, breaks the
  copy and runs the script there as a separate process. File counts and the version come from the copy, not from constants.
  If the installation in the working copy is itself damaged, the clean copy test fails: that is a real finding.
*/
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(REPO, 'scripts', 'check-speckit.mjs');
const INIT = '.specify/init-options.json';
const INTEGRATION = '.specify/integration.json';
const MANIFESTS = '.specify/integrations';
const CORE = `${MANIFESTS}/speckit.manifest.json`;
const CLAUDE = `${MANIFESTS}/claude.manifest.json`;

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

// a copy of the installation, removed after the test
function copyOf(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'check-speckit-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.cpSync(path.join(REPO, '.specify'), path.join(dir, '.specify'), { recursive: true });
  for (const name of fs.readdirSync(path.join(REPO, '.claude/skills'))) {
    if (name.startsWith('speckit-')) fs.cpSync(path.join(REPO, '.claude/skills', name), path.join(dir, '.claude/skills', name), { recursive: true });
  }
  const at = (p) => path.join(dir, p);
  const json = (p) => JSON.parse(fs.readFileSync(at(p), 'utf8'));
  return {
    dir,
    at,
    json,
    write: (p, text) => fs.writeFileSync(at(p), text),
    remove: (p) => fs.rmSync(at(p), { recursive: true }),
    edit: (p, change) => {
      const data = json(p);
      change(data);
      fs.writeFileSync(at(p), JSON.stringify(data, null, 2));
    },
    manifests: () => fs.readdirSync(at(MANIFESTS)).filter((n) => n.endsWith('.manifest.json')).map((n) => `${MANIFESTS}/${n}`),
  };
}

function run(copy, args = []) {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { cwd: copy.dir, encoding: 'utf8' });
  assert.ifError(r.error);
  return { code: r.status, out: r.stdout, err: r.stderr, all: `stdout:\n${r.stdout}\nstderr:\n${r.stderr}` };
}

// path -> SHA-256 of every file, plus the folders
function snapshot(dir) {
  const found = {};
  for (const e of fs.readdirSync(dir, { recursive: true, withFileTypes: true })) {
    const full = path.join(e.parentPath, e.name);
    found[path.relative(dir, full)] = e.isFile() ? sha(fs.readFileSync(full)) : 'folder';
  }
  return found;
}

const lines = (text) => text.split(/\r?\n/).filter(Boolean);

// exactly one line of the output starts with the label and contains every part
function hasLine(text, label, ...parts) {
  const hits = lines(text).filter((l) => l.startsWith(`check-speckit: ${label}`) && parts.every((p) => l.includes(p)));
  assert.equal(hits.length, 1, `expected one line "${label}" with ${JSON.stringify(parts)} in:\n${text}`);
}
const noLine = (text, label) => assert.ok(!lines(text).some((l) => l.startsWith(`check-speckit: ${label}`)), `unexpected line "${label}" in:\n${text}`);

function expectCode(r, code) {
  assert.equal(r.code, code, r.all);
  if (code === 0) {
    hasLine(r.out, 'OK');
    assert.equal(r.err, '');
  } else noLine(r.out, 'OK');
}

test('an unknown argument: exit 2', (t) => {
  const r = run(copyOf(t), ['--fix']);
  expectCode(r, 2);
  hasLine(r.err, 'CANNOT CHECK', '--fix');
});

// ---- files (US1) ----

const firstFiles = (copy, manifest) => Object.keys(copy.json(manifest).files);

test('files: a clean copy passes with the number of files and manifests', (t) => {
  const copy = copyOf(t);
  const manifests = copy.manifests();
  const files = new Set(manifests.flatMap((m) => firstFiles(copy, m)));
  assert.ok(files.size > 0);
  const r = run(copy);
  expectCode(r, 0);
  hasLine(r.out, 'files: OK', `${files.size} files in ${manifests.length} manifests`);
});

test('files: a modified file', (t) => {
  const copy = copyOf(t);
  const [file] = firstFiles(copy, CORE);
  fs.appendFileSync(copy.at(file), 'x');
  const r = run(copy);
  expectCode(r, 1);
  hasLine(r.err, 'files: FAIL', file, 'modified', CORE);
  noLine(r.out, 'files: OK');
});

test('files: only LF changed to CRLF is a modification', (t) => {
  const copy = copyOf(t);
  const [file] = firstFiles(copy, CLAUDE);
  const text = fs.readFileSync(copy.at(file), 'latin1');
  assert.ok(text.includes('\n') && !text.includes('\r\n'));
  fs.writeFileSync(copy.at(file), text.replace(/\n/g, '\r\n'), 'latin1');
  const r = run(copy);
  expectCode(r, 1);
  hasLine(r.err, 'files: FAIL', file, 'modified', CLAUDE);
});

test('files: a deleted file', (t) => {
  const copy = copyOf(t);
  const [file] = firstFiles(copy, CORE);
  copy.remove(file);
  const r = run(copy);
  expectCode(r, 1);
  hasLine(r.err, 'files: FAIL', file, 'missing', CORE);
});

test('files: a deleted folder of a managed file', (t) => {
  const copy = copyOf(t);
  const [file] = firstFiles(copy, CLAUDE);
  copy.remove(path.posix.dirname(file));
  const r = run(copy);
  expectCode(r, 1);
  hasLine(r.err, 'files: FAIL', file, 'missing', CLAUDE);
});

test('files: an empty list in a manifest', (t) => {
  const copy = copyOf(t);
  copy.edit(CLAUDE, (m) => { m.files = {}; });
  const r = run(copy);
  expectCode(r, 1);
  hasLine(r.err, 'files: FAIL', CLAUDE);
});

for (const manifest of [CLAUDE, CORE]) {
  test(`files: no ${path.posix.basename(manifest)}`, (t) => {
    const copy = copyOf(t);
    copy.remove(manifest);
    const r = run(copy);
    expectCode(r, 1);
    hasLine(r.err, 'files: FAIL', manifest);
    noLine(r.out, 'files: OK');
  });
}

test('files: no manifests at all, with and without their folder', (t) => {
  const copy = copyOf(t);
  for (const m of copy.manifests()) copy.remove(m);
  for (const step of ['empty folder', 'no folder']) {
    if (step === 'no folder') copy.remove(MANIFESTS);
    const r = run(copy);
    expectCode(r, 1);
    hasLine(r.err, 'files: FAIL', CORE);
    hasLine(r.err, 'files: FAIL', CLAUDE);
  }
});

test('files: an invalid SHA-256', (t) => {
  const copy = copyOf(t);
  const [file] = firstFiles(copy, CORE);
  for (const value of ['abc', 'g'.repeat(64), null]) {
    copy.edit(CORE, (m) => { m.files[file] = value; });
    const r = run(copy);
    expectCode(r, 1);
    hasLine(r.err, 'files: FAIL', file, 'SHA-256', CORE);
  }
});

test('files: unsafe paths are findings even when the file there has the recorded hash', (t) => {
  const outer = copyOf(t);
  // the installation lies one level deeper, so the outside file is still inside the temporary folder of the test
  const dir = outer.at('inner');
  fs.mkdirSync(dir);
  for (const name of ['.specify', '.claude']) fs.renameSync(outer.at(name), path.join(dir, name));
  const body = 'outside';
  fs.writeFileSync(outer.at('outside.txt'), body);
  fs.writeFileSync(path.join(dir, 'inside.txt'), body);
  const manifest = path.join(dir, CORE);
  const original = fs.readFileSync(manifest, 'utf8');
  const unsafe = [
    '../outside.txt',
    '.specify/../../outside.txt',
    outer.at('outside.txt').replace(/\\/g, '/'),
    '/outside.txt',
    '..\\outside.txt',
    'inside.txt:stream',
    './inside.txt',
    './/inside.txt',
    '',
  ];
  for (const key of unsafe) {
    const data = JSON.parse(original);
    data.files[key] = sha(body);
    fs.writeFileSync(manifest, JSON.stringify(data));
    const r = run({ dir });
    expectCode(r, 1);
    hasLine(r.err, 'files: FAIL', key, 'unsafe path', CORE);
  }
});

test('files: a folder in place of a file', (t) => {
  const copy = copyOf(t);
  const [file] = firstFiles(copy, CORE);
  copy.remove(file);
  fs.mkdirSync(copy.at(file));
  const r = run(copy);
  expectCode(r, 1);
  hasLine(r.err, 'files: FAIL', file, 'not a regular file', CORE);
});

test('files: a junction in the path is a finding even with the same contents', (t) => {
  const copy = copyOf(t);
  const [file] = firstFiles(copy, CLAUDE);
  const folder = path.posix.dirname(file);
  fs.renameSync(copy.at(folder), copy.at('moved'));
  fs.symlinkSync(copy.at('moved'), copy.at(folder), 'junction');
  assert.equal(sha(fs.readFileSync(copy.at(file))), copy.json(CLAUDE).files[file]);
  const r = run(copy);
  expectCode(r, 1);
  hasLine(r.err, 'files: FAIL', file, 'link', CLAUDE);
});

test('files: damaged service files cannot be checked', (t) => {
  const cases = [
    [CLAUDE, (c) => c.write(CLAUDE, '{')],
    [CLAUDE, (c) => c.write(CLAUDE, '[]')],
    [CLAUDE, (c) => c.edit(CLAUDE, (m) => { m.files = []; })],
    [CLAUDE, (c) => c.edit(CLAUDE, (m) => { delete m.files; })],
    [INTEGRATION, (c) => c.write(INTEGRATION, '{')],
    [INTEGRATION, (c) => c.remove(INTEGRATION)],
    [INTEGRATION, (c) => c.edit(INTEGRATION, (d) => { d.installed_integrations = 'claude'; })],
    [INTEGRATION, (c) => c.edit(INTEGRATION, (d) => { d.installed_integrations = ['../claude']; })],
  ];
  for (const [file, damage] of cases) {
    const copy = copyOf(t);
    damage(copy);
    const r = run(copy);
    expectCode(r, 2);
    hasLine(r.err, 'files: CANNOT CHECK', file);
    noLine(r.out, 'files: OK');
  }
});

// ---- events and settings (US2) ----

const SETTINGS = '.claude/settings.json';

test('events and settings: a clean copy passes', (t) => {
  const r = run(copyOf(t));
  expectCode(r, 0);
  hasLine(r.out, 'events: OK', 'claude');
  hasLine(r.out, 'settings: OK', SETTINGS);
});

test('events: enabled or not explicitly disabled', (t) => {
  const changes = [
    (d) => { d.integration_settings.claude.parsed_options.events = 'true'; },
    (d) => { d.integration_settings.claude.parsed_options.events = null; },
    (d) => { d.integration_settings.claude.parsed_options.events = ['false']; },
    (d) => { delete d.integration_settings.claude.parsed_options.events; },
    (d) => { delete d.integration_settings.claude; },
    (d) => { delete d.integration_settings; },
    (d) => { d.installed_integrations = []; },
  ];
  for (const change of changes) {
    const copy = copyOf(t);
    copy.edit(INTEGRATION, change);
    const r = run(copy);
    expectCode(r, 1);
    hasLine(r.err, 'events: FAIL', INTEGRATION);
    noLine(r.out, 'events: OK');
  }
});

test('events: every value Spec Kit reads as disabled passes', (t) => {
  const copy = copyOf(t);
  for (const value of [false, 'OFF', 'no', '0']) {
    copy.edit(INTEGRATION, (d) => { d.integration_settings.claude.parsed_options.events = value; });
    const r = run(copy);
    expectCode(r, 0);
    hasLine(r.out, 'events: OK', 'claude');
  }
});

test('events: a damaged integration.json cannot be checked', (t) => {
  const copy = copyOf(t);
  copy.write(INTEGRATION, '{');
  const r = run(copy);
  expectCode(r, 2);
  hasLine(r.err, 'events: CANNOT CHECK', INTEGRATION);
  noLine(r.out, 'events: OK');
});

test('settings: .claude/settings.json exists, whatever it is', (t) => {
  const create = [
    (c) => c.write(SETTINGS, '{}'),
    (c) => fs.mkdirSync(c.at(SETTINGS)),
    (c) => fs.symlinkSync(c.at('nowhere'), c.at(SETTINGS), 'junction'),
  ];
  for (const make of create) {
    const copy = copyOf(t);
    make(copy);
    const r = run(copy);
    expectCode(r, 1);
    hasLine(r.err, 'settings: FAIL', SETTINGS, 'Taste guard');
    noLine(r.out, 'settings: OK');
  }
});

test('settings: .claude/settings.local.json is not a finding', (t) => {
  const copy = copyOf(t);
  copy.write('.claude/settings.local.json', '{}');
  const r = run(copy);
  expectCode(r, 0);
  hasLine(r.out, 'settings: OK');
});

// ---- version (US3) ----

const versionFiles = (copy) => [INIT, INTEGRATION, ...copy.manifests()];
const versionKey = (file) => (file === INIT ? 'speckit_version' : 'version');

test('version: a clean copy passes with the version and the number of files', (t) => {
  const copy = copyOf(t);
  const r = run(copy);
  expectCode(r, 0);
  hasLine(r.out, 'version: OK', `${copy.json(INIT).speckit_version} in ${versionFiles(copy).length} files`);
});

test('version: different or not set in one file', (t) => {
  const original = copyOf(t).json(INIT).speckit_version;
  for (const changed of [INIT, INTEGRATION, CORE]) {
    for (const value of ['0.0.0-other', undefined, '', 151]) {
      const copy = copyOf(t);
      copy.edit(changed, (d) => { d[versionKey(changed)] = value; }); // undefined: JSON.stringify drops the key
      const r = run(copy);
      expectCode(r, 1);
      const shown = versionFiles(copy).map((f) => `${f}=${f !== changed ? original : value === '0.0.0-other' ? value : 'not set'}`);
      hasLine(r.err, 'version: FAIL', ...shown);
      noLine(r.out, 'version: OK');
    }
  }
});

test('version: not set in any file', (t) => {
  const copy = copyOf(t);
  for (const file of versionFiles(copy)) copy.edit(file, (d) => { delete d[versionKey(file)]; });
  const r = run(copy);
  expectCode(r, 1);
  hasLine(r.err, 'version: FAIL', ...versionFiles(copy).map((f) => `${f}=not set`));
});

test('version: an unreadable file, the other versions are the same', (t) => {
  for (const damage of [(c) => c.write(INIT, '{'), (c) => c.remove(INIT)]) {
    const copy = copyOf(t);
    damage(copy);
    const r = run(copy);
    expectCode(r, 2);
    hasLine(r.err, 'version: CANNOT CHECK', INIT);
    noLine(r.err, 'version: FAIL');
    noLine(r.out, 'version: OK');
  }
});

test('version: an unreadable file, the other versions differ', (t) => {
  const copy = copyOf(t);
  copy.write(INIT, '{');
  copy.edit(INTEGRATION, (d) => { d.version = '0.0.0-other'; });
  const r = run(copy);
  expectCode(r, 2);
  hasLine(r.err, 'version: FAIL', `${INIT}=unreadable`, `${INTEGRATION}=0.0.0-other`, CORE, CLAUDE);
  hasLine(r.err, 'version: CANNOT CHECK', INIT);
});

test('version: a missing required manifest is a finding of "files" only', (t) => {
  const copy = copyOf(t);
  copy.remove(CLAUDE);
  const r = run(copy);
  expectCode(r, 1);
  hasLine(r.err, 'files: FAIL', CLAUDE);
  hasLine(r.out, 'version: OK', `in ${versionFiles(copy).length} files`);
});

// ---- all checks together ----

test('all findings are listed in one run, also when a check cannot be done', (t) => {
  const copy = copyOf(t);
  const [modified, deleted] = firstFiles(copy, CORE);
  fs.appendFileSync(copy.at(modified), 'x');
  copy.remove(deleted);
  copy.write(CLAUDE, '{');
  copy.write(SETTINGS, '{}');
  copy.edit(INTEGRATION, (d) => {
    d.version = '0.0.0-other';
    d.integration_settings.claude.parsed_options.events = 'true';
  });
  const r = run(copy);
  expectCode(r, 2);
  hasLine(r.err, 'files: FAIL', modified, 'modified', CORE);
  hasLine(r.err, 'files: FAIL', deleted, 'missing', CORE);
  hasLine(r.err, 'files: CANNOT CHECK', CLAUDE);
  hasLine(r.err, 'events: FAIL', INTEGRATION);
  hasLine(r.err, 'settings: FAIL', SETTINGS);
  hasLine(r.err, 'version: FAIL', `${INTEGRATION}=0.0.0-other`, `${CLAUDE}=unreadable`);
  hasLine(r.err, 'version: CANNOT CHECK', CLAUDE);
  hasLine(r.err, 'FAILED', '5 finding(s), 2 check(s) not done');
  assert.equal(lines(r.err).length, 8, r.all);
  assert.equal(r.out, '');
});

test('the command changes nothing, passed or not', (t) => {
  const copy = copyOf(t);
  const clean = snapshot(copy.dir);
  expectCode(run(copy), 0);
  assert.deepEqual(snapshot(copy.dir), clean);
  const [modified, deleted] = firstFiles(copy, CORE);
  fs.appendFileSync(copy.at(modified), 'x');
  copy.remove(deleted);
  const broken = snapshot(copy.dir);
  expectCode(run(copy), 1);
  assert.deepEqual(snapshot(copy.dir), broken);
});
