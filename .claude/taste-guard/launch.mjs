#!/usr/bin/env node
/*
  OpenGov.kz Taste Guard: protected session launcher, Issue #70 CP-5.2C prototype.

  The only supported way to start a session with the Taste Skill. From the worktree root or any subfolder:
    bash:        node "$(git rev-parse --show-toplevel)/.claude/taste-guard/launch.mjs" [mode] [-- <claude args>]
    PowerShell:  node "$(git rev-parse --show-toplevel)/.claude/taste-guard/launch.mjs" [mode] [-- <claude args>]
  Modes:
    (none)      preflight, mount, run claude, unmount at the end
    --dry-run   preflight and a plan only: writes, creates and deletes nothing; exit 0 = a launch would start
    --cleanup   explicit removal of orphan mounts of ended sessions (mounts.mjs rules), nothing else
  There are no options that change paths, the browser or the configuration.

  Preflight, in this order, fail-closed (STOP, exit 1, nothing mounted):
    1. identity: this file is <worktree>/.claude/taste-guard/launch.mjs; the worktree is <main checkout>/
       .worktrees/ISSUE-<N> (N canonical: 1-999999, no leading zero, exact case), a real folder (no junction or
       symlink), registered in the main checkout on branch ISSUE-<N> with the same N (not detached, not the main
       checkout), of the repository with the configured origin URL and root commit; GIT_DIR, GIT_WORK_TREE and
       GIT_COMMON_DIR are not set; the current folder is inside the worktree, belongs to its Git repository (not a
       nested one) and is not inside .taste-mount. A worktree is not a Start Gate (CP-5.4D);
    2. guard files: launch.mjs, mounts.mjs, preload.cjs, pretool.mjs, config.json are committed and equal to HEAD;
    then for --dry-run and a launch:
    3. the source copy: lock commit and every file against the tracked SHA256SUMS (LF/CRLF the only allowed
       difference; no extra, missing or linked files);
    4. the browser: the pinned headless shell 1248 path pattern and SHA-256; its network protection
       (browserNetwork) is loopback-only, the only supported value (C1 in preload.cjs, CP-5.2C);
    5. .taste-mount/ is git-ignored;
    6. no orphan mounts (a launch STOPs and asks for --cleanup; active mounts of other sessions are left alone).
  Mount: .taste-mount/<nonce>/.claude/skills/design-taste-frontend, a junction to the verified copy.
  Settings: .taste-mount/<nonce>/guard.settings.json: env CHROME_PATH = CHROME = the approved headless shell,
  NODE_OPTIONS=--require preload.cjs, TASTE_GUARD_* (TASTE_GUARD_NET=loopback-only), and the PreToolUse hook.
  Runs: claude --add-dir <nonce dir> --settings <settings file> [claude args], stdio inherited; unmounts at exit.
  The nonce is not an access control: it only keeps mounts of different sessions apart.
  Global settings, ~/.agents and the upstream copy are only read.
*/
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { listMounts, unmount, LINK_REL } from './mounts.mjs';

const fail = (m) => { console.error(`taste-guard launch: STOP: ${m}`); process.exit(1); };
const say = (m) => console.error(`taste-guard launch: ${m}`);
const argv = process.argv.slice(2);
const dd = argv.indexOf('--');
const own = dd < 0 ? argv : argv.slice(0, dd);
const claudeArgs = dd < 0 ? [] : argv.slice(dd + 1);
for (const a of own) if (a !== '--dry-run' && a !== '--cleanup') fail(`unknown option ${a} (allowed: --dry-run, --cleanup, -- <claude args>)`);
if (own.includes('--dry-run') && own.includes('--cleanup')) fail('use either --dry-run or --cleanup');
const MODE = own.includes('--cleanup') ? 'cleanup' : own.includes('--dry-run') ? 'dry-run' : 'run';

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
const fwd = (p) => p.split(path.sep).join('/');
const real = (p) => { try { return fs.realpathSync.native(p); } catch { return path.resolve(p); } };
const key = (p) => path.resolve(p).toLowerCase();
const same = (a, b) => !!a && !!b && key(a) === key(b);
const inside = (p, dir) => same(p, dir) || key(p).startsWith(key(dir) + path.sep);
const git = (cwd, ...a) => { const r = spawnSync('git', ['-C', cwd, ...a], { encoding: 'utf8', windowsHide: true }); return r.status === 0 ? r.stdout.trim() : null; };
const expand = (p) => p.replace(/^~(?=[\\/])/, os.homedir()).replace('%LOCALAPPDATA%', process.env.LOCALAPPDATA || '%LOCALAPPDATA%');

const HERE = real(path.dirname(fileURLToPath(import.meta.url)));
const cfg = JSON.parse(fs.readFileSync(path.join(HERE, 'config.json'), 'utf8'));
const checks = [];
const ok = (c) => checks.push(c);

// 1. identity (CP-5.4D, Q-70-LAUNCHER-01=A): <main checkout>/.worktrees/ISSUE-<N> on branch ISSUE-<N>, one canonical N.
// A worktree is not a Start Gate: the launcher only checks where it runs, not whether the Issue allows the skill.
if (cfg.allowedWorktree !== '.worktrees/ISSUE-<N>' || cfg.allowedBranch !== 'ISSUE-<N>') fail('config.json: allowedWorktree/allowedBranch must be .worktrees/ISSUE-<N> and ISSUE-<N>');
for (const v of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR']) if (process.env[v] !== undefined) fail(`${v} is set: Git location overrides are not allowed`);
const wt = real(path.resolve(HERE, '..', '..'));
const top = git(HERE, 'rev-parse', '--show-toplevel');
if (!top || !same(real(top), wt) || path.basename(HERE) !== 'taste-guard') fail('the launcher is not at .claude/taste-guard of a Git worktree root');
const common = git(wt, 'rev-parse', '--path-format=absolute', '--git-common-dir');
const gitDir = git(wt, 'rev-parse', '--path-format=absolute', '--git-dir');
if (!common || !gitDir || path.basename(common).toLowerCase() !== '.git') fail('cannot find the main checkout of this repository');
const mainRoot = real(path.dirname(common));
if (same(real(gitDir), real(common))) fail(`the main checkout is not allowed; use ${cfg.allowedWorktree}`);
const num = /^ISSUE-([1-9][0-9]{0,5})$/.exec(path.basename(wt)); // wt is the on-disk spelling (realpath), compared case-sensitively
if (!num) fail(`only ${cfg.allowedWorktree} with a canonical Issue number is allowed; this is ${fwd(wt)}`);
const allowedWorktree = cfg.allowedWorktree.replace('<N>', num[1]);
const allowedBranch = cfg.allowedBranch.replace('<N>', num[1]);
const expected = path.join(mainRoot, allowedWorktree);
if (!same(wt, expected)) fail(`only ${cfg.allowedWorktree} of this repository is allowed; this is ${fwd(wt)}`);
for (const p of [path.dirname(expected), expected]) {
  let st = null;
  try { st = fs.lstatSync(p); } catch { /* missing */ }
  if (!st || st.isSymbolicLink() || !st.isDirectory()) fail(`${fwd(p)} must be a real folder, not a link (junction/symlink)`);
}
const branch = git(wt, 'symbolic-ref', '--short', '-q', 'HEAD');
if (branch !== allowedBranch) fail(`branch ${branch || '(detached)'} is not ${allowedBranch}`);
// registered: the main checkout lists exactly this folder with this branch, and its admin entry points back here
const entries = (git(mainRoot, 'worktree', 'list', '--porcelain') || '').split(/\r?\n\r?\n/).map((b) => Object.fromEntries(
  b.split(/\r?\n/).filter(Boolean).map((l) => { const i = l.indexOf(' '); return i < 0 ? [l, true] : [l.slice(0, i), l.slice(i + 1)]; })));
const reg = entries.filter((e) => typeof e.worktree === 'string' && same(real(e.worktree), wt));
let back = null;
try { back = real(path.dirname(path.resolve(fs.readFileSync(path.join(gitDir, 'gitdir'), 'utf8').trim()))); } catch { /* no admin entry */ }
if (reg.length !== 1 || reg[0].branch !== `refs/heads/${allowedBranch}` || reg[0].prunable !== undefined
  || !same(path.dirname(real(gitDir)), path.join(real(common), 'worktrees')) || !same(back, wt)) fail(`${fwd(wt)} is not a registered worktree of this repository on ${allowedBranch}`);
const origin = git(wt, 'remote', 'get-url', 'origin');
if (!cfg.repo.originUrls.includes(origin)) fail(`origin ${origin || '(none)'} is not the configured repository`);
const roots = (git(wt, 'rev-list', '--max-parents=0', 'HEAD') || '').split(/\s+/);
if (!roots.includes(cfg.repo.rootCommit)) fail('the root commit is not the configured repository');
const cwd = real(process.cwd());
if (!inside(cwd, wt)) fail(`start it from inside ${fwd(wt)}; the current folder is ${fwd(cwd)}`);
const ctop = git(cwd, 'rev-parse', '--show-toplevel');
if (!ctop || !same(real(ctop), wt)) fail('the current folder belongs to another Git repository');
const root = path.join(wt, '.taste-mount');
if (inside(cwd, root)) fail('do not start it from inside .taste-mount');
ok(`identity: ${fwd(wt)} = ${allowedWorktree}, branch ${branch}, registered worktree, origin and root commit, cwd ${fwd(path.relative(wt, cwd)) || '.'}`);

// 2. guard files committed and unchanged
for (const f of ['launch.mjs', 'mounts.mjs', 'preload.cjs', 'pretool.mjs', 'config.json']) {
  const rel = fwd(path.relative(wt, path.join(HERE, f)));
  const head = git(wt, 'rev-parse', '-q', '--verify', `HEAD:${rel}`);
  if (!head) fail(`guard file is not committed: ${rel}`);
  if (git(wt, 'hash-object', '--', rel) !== head) fail(`guard file differs from HEAD: ${rel}`);
}
ok('guard files committed and equal to HEAD');

const source = path.resolve(expand(cfg.source));
if (MODE === 'cleanup') {
  const found = listMounts(root, source).filter((m) => !m.active);
  if (!found.length) { say('cleanup: no orphan mounts'); process.exit(0); }
  let bad = 0;
  for (const m of found) {
    const r = unmount(m.dir, source);
    say(`cleanup: ${fwd(path.relative(wt, m.dir))}: ${r.ok ? 'removed' : `KEPT (${r.reason})`}${r.targetIntact === true ? ', target intact' : ''}`);
    if (!r.ok) bad++;
  }
  try { fs.rmdirSync(root); } catch { /* not empty (log, active or kept mounts) */ }
  process.exit(bad ? 1 : 0);
}

// 3. source copy
if (cfg.lockFile) {
  const lock = JSON.parse(fs.readFileSync(expand(cfg.lockFile), 'utf8')).skills?.[cfg.skillName];
  if (!lock || lock.commit !== cfg.lockCommit) fail(`lock commit is not ${cfg.lockCommit}`);
}
const want = new Map();
for (const l of fs.readFileSync(path.resolve(wt, cfg.manifest), 'utf8').split(/\r?\n/).filter(Boolean)) {
  const m = l.match(/^([0-9a-f]{64}) [ *](.+)$/);
  if (!m) fail(`bad manifest line: ${l}`);
  want.set(m[2], m[1]);
}
const seen = new Set();
const walk = (d) => {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    const rel = fwd(path.relative(source, p));
    if (e.isSymbolicLink()) fail(`link inside the copy: ${rel}`);
    if (e.isDirectory()) { walk(p); continue; }
    const h = want.get(rel);
    if (!h) fail(`extra file: ${rel}`);
    const buf = fs.readFileSync(p);
    if (sha(buf) !== h && (buf.includes(0) || sha(Buffer.from(buf.toString('latin1').replace(/\r\n/g, '\n'), 'latin1')) !== h)) fail(`file differs: ${rel}`);
    seen.add(rel);
  }
};
if (!fs.existsSync(source) || fs.lstatSync(source).isSymbolicLink()) fail('source copy missing or a link');
walk(source);
for (const k of want.keys()) if (!seen.has(k)) fail(`missing file: ${k}`);
ok(`source: lock ${cfg.lockCommit.slice(0, 12)}, ${seen.size} files = manifest`);

// 4. browser
const browser = path.resolve(expand(cfg.browser));
if (!new RegExp(cfg.browserPattern).test(fwd(browser).toLowerCase())) fail('browser path is not the pinned headless shell');
if (!fs.existsSync(browser)) fail('browser missing');
const bsha = sha(fs.readFileSync(browser));
if (bsha !== cfg.browserSha256) fail('browser SHA-256 differs from the pinned value');
if (cfg.browserNetwork !== 'loopback-only') fail(`browserNetwork must be loopback-only, not ${cfg.browserNetwork === undefined ? '(unset)' : cfg.browserNetwork}`);
ok(`browser: ${fwd(browser)} sha256 ${bsha.slice(0, 12)}, network ${cfg.browserNetwork}`);

// 5. the mount must be git-ignored: nested skill discovery was not observed for ignored folders (CP-5.2A P6)
if (spawnSync('git', ['-C', wt, 'check-ignore', '-q', `.taste-mount/x/${LINK_REL.join('/')}/SKILL.md`]).status !== 0) fail('.taste-mount/ is not git-ignored in this worktree');
ok('.taste-mount/ is git-ignored');

// 6. mounts of other sessions
const mounts = listMounts(root, source);
const orphans = mounts.filter((m) => !m.active);
const active = mounts.filter((m) => m.active);

if (MODE === 'dry-run') {
  console.log(JSON.stringify({
    mode: 'dry-run', wouldLaunch: orphans.length === 0, checks,
    wouldMount: fwd(path.join(root, '<nonce>', ...LINK_REL)) + ' -> ' + fwd(source),
    activeMounts: active.map((m) => ({ dir: fwd(m.dir), pid: m.pid })),
    orphanMounts: orphans.map((m) => ({ dir: fwd(m.dir), pid: m.pid, link: m.linkState, target: m.target && fwd(m.target), extra: m.extra })),
    claude: ['--add-dir', '<nonce dir>', '--settings', '<nonce dir>/guard.settings.json', ...claudeArgs],
  }, null, 1));
  if (orphans.length) say(`dry-run: a launch would STOP: ${orphans.length} orphan mount(s); run --cleanup`);
  process.exit(orphans.length ? 1 : 0);
}
if (orphans.length) fail(`${orphans.length} orphan mount(s) in .taste-mount from ended sessions; run the launcher with --cleanup first`);

// mount
const nonce = crypto.randomBytes(6).toString('hex');
const dir = path.join(root, nonce);
fs.mkdirSync(path.join(dir, ...LINK_REL.slice(0, 2)), { recursive: true });
fs.writeFileSync(path.join(dir, 'session.json'), JSON.stringify({ pid: process.pid, started: new Date().toISOString(), source: fwd(source), lockCommit: cfg.lockCommit }) + '\n');
fs.symlinkSync(source, path.join(dir, ...LINK_REL), 'junction');

// settings
const preload = path.join(HERE, 'preload.cjs');
const pretool = path.join(HERE, 'pretool.mjs');
const settings = {
  env: {
    CHROME_PATH: browser,
    CHROME: browser,
    // testPrerequire: lab only (a safety net loaded before the guard); absent from the real config
    NODE_OPTIONS: `${cfg.testPrerequire ? `--require "${fwd(path.resolve(cfg.testPrerequire))}" ` : ''}--require "${fwd(preload)}"`,
    TASTE_GUARD_ACTIVE: '1',
    TASTE_GUARD_SKILL_REAL: real(source),
    TASTE_GUARD_BROWSER: browser,
    TASTE_GUARD_BROWSER_SHA256: bsha,
    TASTE_GUARD_NET: cfg.browserNetwork,
    TASTE_GUARD_MOUNT: dir,
    TASTE_GUARD_DIR: HERE,
    TASTE_GUARD_PRELOAD_SHA256: sha(fs.readFileSync(preload)),
    TASTE_GUARD_MANIFEST: path.resolve(wt, cfg.manifest),
    ...(cfg.log ? { TASTE_GUARD_LOG: path.resolve(wt, cfg.log) } : {}),
  },
  hooks: { PreToolUse: [{ matcher: 'Skill|Bash|PowerShell|Write|Edit|MultiEdit|NotebookEdit', hooks: [{ type: 'command', command: `node "${fwd(pretool)}" || exit 2`, timeout: 60 }] }] },
};
const settingsFile = path.join(dir, 'guard.settings.json');
fs.writeFileSync(settingsFile, JSON.stringify(settings, null, 2) + '\n');
say(`preflight OK (${seen.size} files, browser ${bsha.slice(0, 12)}), mount ${fwd(path.relative(wt, dir))}`);

const end = (code) => {
  const r = unmount(dir, source, { own: true });
  if (!r.ok) say(`WARNING: mount not fully removed (${r.reason}); run --cleanup`);
  process.exit(code ?? 1);
};
const child = spawn('claude', ['--add-dir', dir, '--settings', settingsFile, ...claudeArgs], { stdio: 'inherit' });
child.on('exit', (code) => end(code));
child.on('error', (e) => { say(e.message); end(1); });
// Ctrl+C reaches claude directly; the launcher waits for it to end and then unmounts
for (const s of ['SIGINT', 'SIGTERM', 'SIGBREAK', 'SIGHUP']) process.on(s, () => {});
