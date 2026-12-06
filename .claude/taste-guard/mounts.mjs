/*
  OpenGov.kz Taste Guard: mount points of protected sessions, Issue #70 CP-5.2B prototype.

  A mount is <worktree>/.taste-mount/<nonce>/ with
    .claude/skills/design-taste-frontend  a junction to the verified skill copy (never a real folder)
    guard.settings.json                   the session settings written by launch.mjs
    session.json                          {"pid": <launcher pid>, ...}
  inspect() only reads. unmount() removes one mount and never deletes through a link:
    - an active mount (its launcher pid is alive) is kept, unless own=true (the launcher ending its own session);
    - the junction is removed with unlink only when it is a link AND its stored target is the expected copy;
      a real folder or a link to anything else is left untouched and reported ("manual review");
    - then only the two known files are unlinked and the empty folders removed with rmdir (not recursive);
      anything unexpected stays and is reported;
    - the target must still exist after the unlink (checked and reported).
  Used by launch.mjs (--dry-run reads, --cleanup and the end of a session write).
*/
import fs from 'node:fs';
import path from 'node:path';

export const LINK_REL = ['.claude', 'skills', 'design-taste-frontend'];
const KNOWN_FILES = ['guard.settings.json', 'session.json'];
const strip = (p) => String(p).replace(/^\\\\\?\\/, '');
const key = (p) => path.resolve(strip(p)).toLowerCase();
const realOr = (p) => { try { return fs.realpathSync.native(p); } catch { return path.resolve(p); } };

// alive: the pid exists (EPERM means it exists but belongs to someone else). Pid reuse can only make a
// dead session look alive, so the error is on the safe side: the mount is kept, never removed wrongly.
export function alive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

export function inspect(dir, expectedTarget) {
  const link = path.join(dir, ...LINK_REL);
  let session = null;
  try { session = JSON.parse(fs.readFileSync(path.join(dir, 'session.json'), 'utf8')); } catch { /* none or broken */ }
  const pid = session && Number.isInteger(session.pid) ? session.pid : null;
  const r = { dir, link, pid, active: pid !== null && alive(pid), linkState: 'absent', target: null, extra: [] };
  let st = null;
  try { st = fs.lstatSync(link); } catch { /* absent */ }
  if (st) {
    if (st.isSymbolicLink()) {
      r.target = strip(fs.readlinkSync(link));
      const want = [key(expectedTarget), key(realOr(expectedTarget))];
      r.linkState = want.includes(key(r.target)) ? 'ours' : 'foreign';
    } else r.linkState = 'not-a-link';
  }
  const list = (d) => { try { return fs.readdirSync(d); } catch { return []; } };
  for (const n of list(dir)) if (n !== '.claude' && !KNOWN_FILES.includes(n)) r.extra.push(n);
  for (const n of list(path.join(dir, '.claude'))) if (n !== 'skills') r.extra.push(`.claude/${n}`);
  for (const n of list(path.join(dir, '.claude', 'skills'))) if (n !== LINK_REL[2]) r.extra.push(`.claude/skills/${n}`);
  return r;
}

export function listMounts(root, expectedTarget) {
  let names = [];
  try { names = fs.readdirSync(root, { withFileTypes: true }).filter((e) => e.isDirectory() || e.isSymbolicLink()).map((e) => e.name); } catch { /* no root */ }
  return names.sort().map((n) => {
    const p = path.join(root, n);
    // a link at the nonce level is not ours: never follow it
    if (fs.lstatSync(p).isSymbolicLink()) return { dir: p, link: p, pid: null, active: false, linkState: 'not-a-link', target: strip(fs.readlinkSync(p)), extra: ['(the mount folder itself is a link)'] };
    return inspect(p, expectedTarget);
  });
}

export function unmount(dir, expectedTarget, { own = false } = {}) {
  const i = inspect(dir, expectedTarget);
  const res = { dir, removed: [], kept: [], ok: false, reason: '' };
  if (i.active && !own) { res.reason = `active session (pid ${i.pid})`; res.kept.push(dir); return res; }
  if (i.linkState === 'not-a-link' || i.linkState === 'foreign') {
    res.reason = i.linkState === 'foreign' ? `junction leads to ${i.target}, not to the verified copy: manual review` : 'skill path is not a link: manual review';
    res.kept.push(dir);
    return res;
  }
  if (i.linkState === 'ours') {
    fs.unlinkSync(i.link);
    let still = true;
    try { fs.lstatSync(i.link); } catch { still = false; }
    if (still) { res.reason = 'junction still present after unlink'; res.kept.push(i.link); return res; }
    res.removed.push(i.link);
    res.targetIntact = fs.existsSync(expectedTarget) && fs.existsSync(path.join(expectedTarget, 'SKILL.md'));
  }
  for (const f of KNOWN_FILES) { const p = path.join(dir, f); try { fs.unlinkSync(p); res.removed.push(p); } catch { /* absent */ } }
  for (const d of [path.join(dir, '.claude', 'skills'), path.join(dir, '.claude'), dir]) {
    try { fs.rmdirSync(d); res.removed.push(d); } catch (e) { if (e.code !== 'ENOENT') res.kept.push(d); }
  }
  res.ok = res.kept.length === 0 && res.targetIntact !== false;
  if (!res.ok) res.reason = res.targetIntact === false ? 'target missing after unlink' : `unexpected content kept: ${i.extra.join(', ')}`;
  return res;
}
