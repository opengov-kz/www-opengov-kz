#!/usr/bin/env node
/*
  OpenGov.kz: check of the files a push would publish (Issue #70, CP-5.4D, Q-70-GIT-PROTECTION-01=A).

    node scripts/check-publish.mjs                  before every push: index, HEAD and every commit not yet on a remote
    node scripts/check-publish.mjs --base origin/main   CI: index, HEAD and every commit reachable from HEAD, not from the base

  Exit 0: nothing forbidden. Exit 1: forbidden paths or contents (listed). Exit 2: the check could not be done
  (no repository, unknown base, missing manifest, a Git error): treat as a failure (fail-closed).

  Checked: the index, the HEAD tree, and the paths every new commit adds or changes (renames and copies as delete plus
  add, merges against every parent), so a file that a later commit deletes is still found. Paths are compared with
  Windows rules: "\" as "/", case-insensitive, trailing dots and spaces of a segment ignored.
  Forbidden:
    - the Taste Skill copy or mount: a "design-taste-frontend" folder anywhere (the provenance files
      .claude/skills/design-taste-frontend.LICENSE, .SHA256SUMS and .UPSTREAM.md are allowed), .agents/, .taste-mount/,
      .taste-skill/, .taste-lab/;
    - local results and settings: .evidence/, .worktrees/, .claude/settings.local.json, .env and .env.* (not
      .env.example), .vercel/, test-results/, playwright-report/, blob-report/, graphify-out/;
    - font files (.woff2, .woff, .ttf, .otf, .eot) outside public/ and src/ (site fonts there are allowed);
    - symbolic links and submodules (a mount is a link);
    - any added or changed file whose SHA-256 (also with CRLF read as LF) equals a file of the pinned upstream manifest
      .claude/skills/design-taste-frontend.SHA256SUMS (the copy or kit under another name). Empty files are skipped.
  The script does not stop a push by itself: it is run by hand before a push and in CI after it (CI cannot prevent the
  first publication). git add -f of ignored paths is still possible; this check and review catch it, Git does not.
*/
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

const MANIFEST = '.claude/skills/design-taste-frontend.SHA256SUMS';
const ALLOWED = new Set(['.claude/skills/design-taste-frontend.license', '.claude/skills/design-taste-frontend.sha256sums', '.claude/skills/design-taste-frontend.upstream.md']);
const RULES = [
  [/(^|\/)design-taste-frontend(\/|$)/, 'Taste Skill copy or mount (design-taste-frontend/)'],
  [/(^|\/)\.agents(\/|$)/, 'local skills folder (.agents/)'],
  [/(^|\/)\.taste-mount(\/|$)/, 'guard mount (.taste-mount/)'],
  [/(^|\/)\.taste-skill(\/|$)/, 'skill build state (.taste-skill/)'],
  [/(^|\/)\.taste-lab(\/|$)/, 'skill demo (.taste-lab/)'],
  [/(^|\/)\.evidence(\/|$)/, 'local evidence (.evidence/)'],
  [/(^|\/)\.worktrees(\/|$)/, 'Issue worktrees (.worktrees/)'],
  [/(^|\/)\.claude\/settings\.local\.json$/, 'local Claude Code settings'],
  [/(^|\/)\.env(\.(?!example$)[^/]*)?$/, 'environment file (.env)'],
  [/(^|\/)\.vercel(\/|$)/, 'Vercel project link (.vercel/)'],
  [/(^|\/)(test-results|playwright-report|blob-report|graphify-out)(\/|$)/, 'local test or tool output'],
  [/^(?!(public|src)\/).*\.(woff2?|ttf|otf|eot)$/, 'font file outside public/ and src/'],
];
const stop = (m) => { console.error(`check-publish: CANNOT CHECK: ${m}`); process.exit(2); };
process.on('uncaughtException', (e) => stop(`internal error: ${e && e.message}`)); // never exit 0 or 1 on a crash
const args = process.argv.slice(2);
let BASE = null;
if (args.length === 2 && args[0] === '--base' && args[1] && !args[1].startsWith('-')) BASE = args[1];
else if (args.length) stop(`unknown arguments ${args.join(' ')} (allowed: none, or --base <ref>)`);

const git = (a, opts = {}) => {
  const r = spawnSync('git', ['-c', 'core.quotepath=false', ...a], { encoding: opts.buffer ? undefined : 'utf8', maxBuffer: 1 << 30, input: opts.input });
  if (r.error || r.status !== 0) stop(`git ${a.join(' ')}: ${r.error ? r.error.message : String(r.stderr).trim()}`);
  return r.stdout;
};
const norm = (p) => p.replace(/\\/g, '/').split('/').map((s) => s.replace(/[. ]+$/, '')).join('/').toLowerCase();
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

if (git(['rev-parse', '--is-inside-work-tree']).trim() !== 'true') stop('not inside a Git work tree');
const head = git(['rev-parse', '--verify', 'HEAD^{commit}']).trim();
const upstream = new Map();
for (const l of git(['show', `HEAD:${MANIFEST}`]).split(/\r?\n/).filter(Boolean)) {
  const m = /^([0-9a-f]{64}) [ *](.+)$/.exec(l);
  if (!m) stop(`bad manifest line in ${MANIFEST}: ${l}`);
  upstream.set(m[1], m[2]);
}
if (!upstream.size) stop(`${MANIFEST} is empty`);

let range;
if (BASE) {
  const base = git(['rev-parse', '--verify', `${BASE}^{commit}`]).trim();
  range = git(['rev-list', head, `^${base}`]);
} else range = git(['rev-list', head, '--not', '--remotes']);
const commits = range.split(/\s+/).filter(Boolean);

// entries: { mode, oid, path, where }
const entries = [];
const z = (s) => s.split('\0');
for (const l of z(git(['ls-files', '--cached', '--stage', '-z']))) {
  const m = /^(\d{6}) ([0-9a-f]{40,64}) \d\t(.+)$/s.exec(l);
  if (m) entries.push({ mode: m[1], oid: m[2], path: m[3], where: 'index' });
}
for (const l of z(git(['ls-tree', '-r', '-z', '--full-tree', head]))) {
  const m = /^(\d{6}) (\w+) ([0-9a-f]{40,64})\t(.+)$/s.exec(l);
  if (m) entries.push({ mode: m[1], oid: m[3], path: m[4], where: 'HEAD' });
}
for (const c of commits) {
  // -m: a merge against each parent; --no-renames: a rename is a delete plus an add of the new path
  const f = z(git(['diff-tree', '-r', '-m', '--root', '--no-renames', '--no-commit-id', '-z', c]));
  for (let i = 0; i + 1 < f.length; i += 2) {
    const m = /^:(\d{6}) (\d{6}) [0-9a-f]+ ([0-9a-f]+) ([A-Z])/.exec(f[i]);
    if (!m) continue;
    if (m[4] === 'D') continue; // deleted here: its addition is checked in the commit that added it, or was already published
    entries.push({ mode: m[2], oid: m[3], path: f[i + 1], where: `commit ${c.slice(0, 12)}` });
  }
}

const found = new Map();
const add = (e, why) => { const k = `${e.where}\0${e.path}\0${why}`; if (!found.has(k)) found.set(k, { ...e, why }); };
const blobs = new Map();
for (const e of entries) {
  const n = norm(e.path);
  if (e.mode === '120000') add(e, 'symbolic link');
  else if (e.mode === '160000') add(e, 'submodule');
  if (ALLOWED.has(n)) continue;
  for (const [rx, why] of RULES) if (rx.test(n)) add(e, why);
  if (e.mode !== '160000' && e.mode !== '120000') (blobs.get(e.oid) || blobs.set(e.oid, []).get(e.oid)).push(e);
}
// contents: one cat-file --batch for all distinct blobs
const oids = [...blobs.keys()];
if (oids.length) {
  const out = git(['cat-file', '--batch'], { buffer: true, input: oids.join('\n') + '\n' });
  let pos = 0;
  for (const oid of oids) {
    const nl = out.indexOf(10, pos);
    const hdr = out.subarray(pos, nl).toString();
    const m = /^([0-9a-f]+) blob (\d+)$/.exec(hdr);
    if (!m || m[1] !== oid) stop(`cat-file: unexpected answer for ${oid}: ${hdr}`);
    const size = Number(m[2]);
    const body = out.subarray(nl + 1, nl + 1 + size);
    pos = nl + 1 + size + 1;
    if (!size) continue;
    const hit = upstream.get(sha(body)) || (body.includes(0) ? null : upstream.get(sha(Buffer.from(body.toString('latin1').replace(/\r\n/g, '\n'), 'latin1'))));
    if (hit) for (const e of blobs.get(oid)) if (!ALLOWED.has(norm(e.path))) add(e, `same content as upstream ${hit}`);
  }
}

const scope = BASE ? `${BASE}..HEAD` : 'HEAD --not --remotes';
if (found.size) {
  console.error(`check-publish: FORBIDDEN (${found.size}) in the index, HEAD ${head.slice(0, 12)} or ${commits.length} new commit(s) (${scope}):`);
  for (const f of found.values()) console.error(`  ${f.where}: ${JSON.stringify(f.path)}: ${f.why}`);
  console.error('Remove them from the index and from every new commit before a push (history rewrite only by a PO decision); do not push.');
  process.exit(1);
}
console.log(`check-publish: OK: index, HEAD ${head.slice(0, 12)} and ${commits.length} new commit(s) (${scope}); ${blobs.size} blobs against ${upstream.size} upstream hashes`);
