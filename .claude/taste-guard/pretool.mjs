/*
  OpenGov.kz Taste Guard: PreToolUse hook, Issue #70 CP-5.2C prototype.
  Registered only by the protected session's --settings file (launch.mjs); matcher
  Skill|Bash|PowerShell|Write|Edit|MultiEdit|NotebookEdit. Command: node pretool.mjs || exit 2,
  so a crash of this hook blocks the tool (exit 2) instead of letting it through.

  Second line of defence behind preload.cjs (the process boundary). It refuses:
  - invoking the Taste Skill when the preflight fails (mount, lock commit, browser path and SHA-256,
    browser network protection TASTE_GUARD_NET);
  - shell commands that start a browser directly, change the guard (NODE_OPTIONS, TASTE_GUARD_*),
    reinstall browsers or skills (playwright install, npx skills), or touch the skill with a failing preflight;
  - writes to the guard files, the mount or the global skill copy.
  Exit 2 with the reason on stderr blocks the tool call (Claude Code hooks contract).
*/
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const env = process.env;
const norm = (p) => path.resolve(String(p)).split(path.sep).join('/').toLowerCase();
const real = (p) => { try { return norm(fs.realpathSync.native(p)); } catch { return norm(p); } };
const block = (reason) => {
  if (env.TASTE_GUARD_LOG) { try { fs.appendFileSync(env.TASTE_GUARD_LOG, JSON.stringify({ t: new Date().toISOString(), hook: 'PreToolUse', decision: 'deny', reason }) + '\n'); } catch { /* ignore */ } }
  process.stderr.write(`TASTE GUARD (PreToolUse) DENY: ${reason}\n`);
  process.exit(2);
};
const allow = (why) => {
  if (env.TASTE_GUARD_LOG) { try { fs.appendFileSync(env.TASTE_GUARD_LOG, JSON.stringify({ t: new Date().toISOString(), hook: 'PreToolUse', decision: 'allow', why }) + '\n'); } catch { /* ignore */ } }
  process.exit(0);
};

let input = '';
try { input = fs.readFileSync(0, 'utf8'); } catch { block('no hook input'); }
let ev;
try { ev = JSON.parse(input); } catch { block('hook input is not JSON'); }
const tool = ev.tool_name || '';
const ti = ev.tool_input || {};

function preflight() {
  for (const k of ['TASTE_GUARD_ACTIVE', 'TASTE_GUARD_SKILL_REAL', 'TASTE_GUARD_BROWSER', 'TASTE_GUARD_BROWSER_SHA256', 'TASTE_GUARD_MOUNT', 'NODE_OPTIONS'])
    if (!env[k]) return `guard environment missing: ${k}`;
  if (env.TASTE_GUARD_NET !== 'loopback-only') return 'browser network protection not configured (TASTE_GUARD_NET)';
  const pattern = env.TASTE_GUARD_PATTERN ? new RegExp(env.TASTE_GUARD_PATTERN) : /\/ms-playwright\/chromium_headless_shell-1248\/chrome-headless-shell-win64\/chrome-headless-shell\.exe$/;
  const b = norm(env.TASTE_GUARD_BROWSER);
  if (!pattern.test(b)) return 'approved browser path does not match the pinned pattern';
  if (!fs.existsSync(env.TASTE_GUARD_BROWSER)) return 'approved browser missing';
  if (!env.CHROME_PATH || norm(env.CHROME_PATH) !== b) return 'CHROME_PATH is not the approved browser';
  if (!env.CHROME || norm(env.CHROME) !== b) return 'CHROME is not the approved browser';
  const h = crypto.createHash('sha256').update(fs.readFileSync(env.TASTE_GUARD_BROWSER)).digest('hex');
  if (h !== env.TASTE_GUARD_BROWSER_SHA256.toLowerCase()) return 'approved browser SHA-256 mismatch';
  const mount = path.join(env.TASTE_GUARD_MOUNT, '.claude', 'skills', 'design-taste-frontend');
  if (!fs.existsSync(mount)) return 'mount point missing';
  if (real(mount) !== real(env.TASTE_GUARD_SKILL_REAL)) return 'mount point does not lead to the verified copy';
  const pre = (env.NODE_OPTIONS.match(/--require\s+"?([^"]+preload\.cjs)"?/) || [])[1];
  if (!pre || !fs.existsSync(pre)) return 'preload missing';
  if (env.TASTE_GUARD_PRELOAD_SHA256) {
    const ph = crypto.createHash('sha256').update(fs.readFileSync(pre)).digest('hex');
    if (ph !== env.TASTE_GUARD_PRELOAD_SHA256.toLowerCase()) return 'preload changed since launch';
  }
  return null;
}

const SKILL_REF = /design-taste-frontend|\.taste-mount|\.agents[\\/]+skills|taste-skill/i;
const GUARD_REF = /taste-guard|NODE_OPTIONS|TASTE_GUARD_/i;
const BROWSER_START = /(^|[\s;&|("'`])(start(-process)?\s+[^;&|]*)?["']?[^\s;&|"']*(chrome|msedge|chromium|chrome-headless-shell)(\.exe)?["']?(\s|$)|--remote-debugging-(port|pipe)/i;
const REINSTALL = /playwright\s+install|npx\s+(-y\s+)?skills\b|\bskills\s+(add|update|remove|install)\b/i;

if (tool === 'Skill') {
  const name = String(ti.skill || ti.name || ti.command || '');
  if (!/design-taste-frontend/i.test(name)) allow('other skill');
  const e = preflight();
  if (e) block(`Taste Skill not started: ${e}`);
  allow('skill preflight ok');
}

if (tool === 'Bash' || tool === 'PowerShell') {
  const cmd = String(ti.command || '');
  if (GUARD_REF.test(cmd)) block('the command reads or changes the guard (taste-guard, NODE_OPTIONS, TASTE_GUARD_*)');
  if (REINSTALL.test(cmd)) block('reinstalling browsers or skills is not allowed in a protected session');
  if (BROWSER_START.test(cmd)) block('starting a browser from the shell is not allowed; the skill scripts start the approved one');
  if (SKILL_REF.test(cmd)) { const e = preflight(); if (e) block(`skill command refused: ${e}`); allow('skill command, preflight ok'); }
  allow('no skill reference');
}

if (['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(tool)) {
  const f = ti.file_path || ti.notebook_path || '';
  if (!f) allow('no path');
  const r = real(f);
  // the whole .taste-mount folder (all mounts and the guard log), the verified copy, the guard files and the manifest
  const prot = [env.TASTE_GUARD_MOUNT && path.dirname(env.TASTE_GUARD_MOUNT), env.TASTE_GUARD_SKILL_REAL, env.TASTE_GUARD_DIR, env.TASTE_GUARD_MANIFEST].filter(Boolean).map(real);
  if (prot.some((p) => r === p || r.startsWith(p + '/')) || /\/taste-guard\//.test(r) || /\/\.agents\/skills\//.test(r)) block(`write to a protected path: ${f}`);
  allow('write outside protected paths');
}
allow('tool not guarded');
