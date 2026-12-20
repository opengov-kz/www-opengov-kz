#!/usr/bin/env node
/*
  OpenGov.kz: integrity of the local GitHub Spec Kit installation (Issue #77). Read-only, no network.

    npm run check:speckit            from the root of the working copy; no arguments

  Exit 0: every check is done and passed. Exit 1: every check is done, there are findings (listed). Exit 2: a check could
  not be done (a missing or damaged service file, a read error, an unknown argument): treat as a failure (fail-closed).
  Findings are listed in that case too.

  Checked:
    files     every file of every .specify/integrations/*.manifest.json has the recorded SHA-256 (exact bytes, so CRLF
              instead of LF is a change); the core manifest and one per installed integration exist
    events    runtime events are explicitly disabled for every installed integration
    settings  there is no .claude/settings.json (it would change the configuration of Taste guard sessions)
    version   the Spec Kit version is set and the same in the service files and in all manifests
  The manifests are the reference: a file changed together with its manifest is found by a review of the Git diff, not here.
*/
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const INIT = '.specify/init-options.json';
const INTEGRATION = '.specify/integration.json';
const MANIFESTS = '.specify/integrations';
const SUFFIX = '.manifest.json';
const SETTINGS = '.claude/settings.json';

process.on('uncaughtException', (e) => { // never exit 0 or 1 on a crash
  console.error(`check-speckit: CANNOT CHECK: internal error: ${e && e.message}`);
  process.exitCode = 2;
});

const ROOT = process.cwd();
const at = (p) => path.join(ROOT, p);
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const own = (o, k) => (isObject(o) && Object.hasOwn(o, k) ? o[k] : undefined);
const absent = (e) => e.code === 'ENOENT' || e.code === 'ENOTDIR';
// names come from JSON: keep each result on one line
const show = (s) => (s === '' || /\p{Cc}/u.test(s) ? JSON.stringify(s) : s);

// results: { check, kind: 'FAIL' | 'CANNOT CHECK', file, source, reason }
const results = [];
const passed = new Map();
const finding = (check, file, reason, source) => results.push({ check, kind: 'FAIL', file, reason, source });
const cannot = (check, file, reason, source) => results.push({ check, kind: 'CANNOT CHECK', file, reason, source });
// a check is passed only if it has no result of either kind
const pass = (check, text) => { if (!results.some((r) => r.check === check)) passed.set(check, text); };

// { file, data } or { file, error }
function load(file) {
  let text;
  try {
    text = fs.readFileSync(at(file), 'utf8');
  } catch (e) {
    return { file, error: absent(e) ? 'file not found' : `cannot read (${e.code})` };
  }
  try {
    const data = JSON.parse(text);
    return isObject(data) ? { file, data } : { file, error: 'not a JSON object' };
  } catch {
    return { file, error: 'invalid JSON' };
  }
}

function loadManifests() {
  try {
    const names = fs.readdirSync(at(MANIFESTS)).filter((n) => n.endsWith(SUFFIX)).sort();
    return { list: names.map((n) => load(`${MANIFESTS}/${n}`)) };
  } catch (e) {
    return absent(e) ? { list: [] } : { list: [], error: `cannot read (${e.code})` };
  }
}

// the keys of the installed integrations, or the reason why they are unknown
function installedIntegrations(integration) {
  if (integration.error) return { error: integration.error };
  const keys = own(integration.data, 'installed_integrations');
  if (!Array.isArray(keys) || !keys.every((k) => typeof k === 'string' && /^[a-z0-9-]+$/.test(k))) {
    return { error: 'installed_integrations is not a list of integration keys' };
  }
  return { keys: [...new Set(keys)] };
}

// a relative path with "/", without empty, "." and ".." segments, "\", ":" (drives, NTFS streams) and NUL
const isSafePath = (p) => !/[\\:\0]/.test(p) && p.split('/').every((s) => s !== '' && s !== '.' && s !== '..');

function checkFile(file, hash, source) {
  if (!isSafePath(file)) return finding('files', file, 'unsafe path, not read', source);
  if (typeof hash !== 'string' || !/^[0-9a-f]{64}$/i.test(hash)) return finding('files', file, 'invalid SHA-256 in the manifest', source);
  try {
    const parts = file.split('/');
    let stat;
    for (let i = 1; i <= parts.length; i++) {
      stat = fs.lstatSync(at(parts.slice(0, i).join('/')));
      if (stat.isSymbolicLink()) return finding('files', file, 'symbolic link or junction in the path, not read', source);
    }
    if (!stat.isFile()) return finding('files', file, 'not a regular file', source);
    const actual = crypto.createHash('sha256').update(fs.readFileSync(at(file))).digest('hex');
    if (actual !== hash.toLowerCase()) finding('files', file, 'modified', source);
  } catch (e) {
    if (absent(e)) finding('files', file, 'missing', source);
    else cannot('files', file, `cannot read (${e.code})`, source);
  }
}

function checkFiles(manifests, installed) {
  if (manifests.error) cannot('files', MANIFESTS, manifests.error);
  if (installed.error) cannot('files', INTEGRATION, installed.error);
  if (!manifests.error) {
    const found = new Set(manifests.list.map((m) => m.file));
    for (const key of new Set(['speckit', ...(installed.keys || [])])) {
      const file = `${MANIFESTS}/${key}${SUFFIX}`;
      if (!found.has(file)) finding('files', file, 'required manifest is missing');
    }
  }
  const checked = new Set();
  for (const m of manifests.list) {
    const files = own(m.data, 'files');
    if (m.error) cannot('files', m.file, m.error);
    else if (!isObject(files)) cannot('files', m.file, '"files" is not an object');
    else if (!Object.keys(files).length) finding('files', m.file, 'the list of files is empty');
    else {
      for (const [file, hash] of Object.entries(files)) {
        checkFile(file, hash, m.file);
        checked.add(file);
      }
    }
  }
  pass('files', `${checked.size} files in ${manifests.list.length} manifests`);
}

// the values Spec Kit itself reads as "events are off"; without a value it turns them on
const isOff = (v) => v === false || v === 0 || (typeof v === 'string' && /^(false|0|no|off)$/i.test(v));

function checkEvents(integration, installed) {
  if (installed.error) return cannot('events', INTEGRATION, installed.error);
  if (!installed.keys.length) finding('events', INTEGRATION, 'installed_integrations is empty');
  const settings = own(integration.data, 'integration_settings');
  for (const key of installed.keys) {
    const events = own(own(own(settings, key), 'parsed_options'), 'events');
    if (!isOff(events)) finding('events', INTEGRATION, `runtime events are not explicitly disabled for ${key}`);
  }
  pass('events', `disabled for ${installed.keys.join(', ')}`);
}

function checkSettings() {
  try {
    fs.lstatSync(at(SETTINGS)); // any object with this name, also a broken link; the contents are not read
    finding('settings', SETTINGS, 'exists; it changes the configuration of Taste guard sessions');
  } catch (e) {
    if (absent(e)) pass('settings', `no ${SETTINGS}`);
    else cannot('settings', SETTINGS, `cannot check (${e.code})`);
  }
}

function checkVersion(init, integration, manifests) {
  const read = (loaded, key) => {
    if (loaded.error) return { file: loaded.file, error: loaded.error };
    const value = own(loaded.data, key);
    return { file: loaded.file, value: typeof value === 'string' && value ? value : null };
  };
  const all = [read(init, 'speckit_version'), read(integration, 'version'), ...manifests.list.map((m) => read(m, 'version'))];
  const known = all.filter((v) => !v.error);
  if (known.some((v) => v.value === null || v.value !== known[0].value)) {
    const values = all.map((v) => `${v.file}=${v.error ? 'unreadable' : v.value === null ? 'not set' : show(v.value)}`);
    finding('version', undefined, `versions differ or are not set: ${values.join(', ')}`);
  }
  if (manifests.error) cannot('version', MANIFESTS, manifests.error);
  for (const v of all) if (v.error) cannot('version', v.file, v.error);
  pass('version', `${show(known[0]?.value ?? '')} in ${all.length} files`);
}

function report() {
  for (const [check, text] of passed) console.log(`check-speckit: ${check}: OK: ${text}`);
  for (const r of results) {
    const file = r.file === undefined ? '' : `${show(r.file)}: `;
    const source = r.source ? ` (${r.source})` : '';
    console.error(`check-speckit: ${r.check}: ${r.kind}: ${file}${r.reason}${source}`);
  }
  const undone = results.filter((r) => r.kind === 'CANNOT CHECK').length;
  if (!results.length) console.log('check-speckit: OK');
  else console.error(`check-speckit: FAILED: ${results.length - undone} finding(s), ${undone} check(s) not done`);
  process.exitCode = undone ? 2 : results.length ? 1 : 0;
}

function main() {
  const init = load(INIT);
  const integration = load(INTEGRATION);
  const manifests = loadManifests();
  const installed = installedIntegrations(integration);
  checkFiles(manifests, installed);
  checkEvents(integration, installed);
  checkSettings();
  checkVersion(init, integration, manifests);
  report();
}

const args = process.argv.slice(2);
if (args.length) {
  console.error(`check-speckit: CANNOT CHECK: unknown arguments ${args.join(' ')} (none are allowed)`);
  process.exitCode = 2;
} else main();
