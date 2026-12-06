'use strict';
/*
  OpenGov.kz Taste Guard: process-level guard (preload), Issue #70 CP-5.2C prototype.

  Loaded into every Node process of a protected session through NODE_OPTIONS=--require.
  It does nothing unless the process runs a script of the Taste Skill: its entry file lies in
  TASTE_GUARD_SKILL_REAL or under a "design-taste-frontend" folder, or its content (as is or LF-normalised)
  has the SHA-256 of a script in the tracked manifest TASTE_GUARD_MANIFEST (a copy run from elsewhere,
  CP-5.2B). In such a process it:
    1. checks the configuration at start: TASTE_GUARD_* present, TASTE_GUARD_NET = loopback-only, CHROME_PATH
       and CHROME both set and equal to the approved Playwright headless shell, the file exists and matches the
       pinned path pattern; refuses the scripts that PO decisions F-02 and F-04 exclude (EXCEPTIONS);
    2. allows child processes only from an allowlist: node (process.execPath or "node"), taskkill,
       ffmpeg and the approved browser (SHA-256 checked before its first start). Shell commands
       (exec, execSync, shell: true) are refused. Node children get the guard's environment back;
    3. allows network connections of Node itself only to loopback (fetch, http, https, net, tls, WebSocket);
    4. refuses worker threads (they would run without this preload; upstream does not use them);
    5. network of the browser (PO decision Q-70-NET-01=N-A, mechanism C1, CP-5.2C): every start of the approved
       browser gets the arguments of BROWSER_NET (all requests except loopback go to a refusing proxy of this
       process, host names other than localhost do not resolve, WebRTC uses no UDP that bypasses the proxy, no
       QUIC, no mDNS responder of WebRTC (its multicast sockets bypass the proxy and the NetLog) and no Media
       Router discovery: these features are merged into the start's single --disable-features). A start whose own
       arguments touch proxy, resolver, WebRTC, QUIC or remote-debugging-address settings, or enable a feature of
       DISABLED_FEATURES, is refused (CONFLICTS), and so is a CDP message that sets proxyServer or proxyBypassList.
       The refusing proxy listens on 127.0.0.1 only, answers 403 and never opens a connection; it starts with
       the process and ends with it. The browser has no fallback to a direct connection: if the proxy is gone,
       requests fail. A browser this process started and that still runs when the process exits is ended.
  Any violation writes "TASTE GUARD DENY" to stderr and ends the process (exit 87) before the
  forbidden call runs; refused browser requests are only logged. It is a safety boundary for reviewed
  upstream code, not a sandbox: see the threat model in the CP-5.2A/B/C reports. Upstream files are unchanged.
*/
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DENY_EXIT = 87;
const BROWSER_PATTERN = /\/ms-playwright\/chromium_headless_shell-1248\/chrome-headless-shell-win64\/chrome-headless-shell\.exe$/;
const LOOPBACK = new Set(['127.0.0.1', 'localhost', '::1', '[::1]']);
const NET_POLICY = 'loopback-only';
// C1: added in front of the browser's own arguments. "<-loopback>" removes Chromium's implicit proxy bypass
// (localhost, loopback and link-local addresses); loopback is then bypassed explicitly, link-local is not.
const BROWSER_NET = (port) => [
  `--proxy-server=http://127.0.0.1:${port}`,
  '--proxy-bypass-list=<-loopback>;localhost;127.0.0.1;[::1]',
  '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost , EXCLUDE 127.0.0.1',
  '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
  '--disable-quic',
];
// features C1 turns off; merged with the start's own --disable-features (Chromium keeps only the last value of a switch)
const DISABLED_FEATURES = ['WebRtcHideLocalIpsWithMdns', 'MediaRouter'];
const ENABLES_DISABLED = new RegExp(`(^|,)\\s*\\*?(${DISABLED_FEATURES.join('|')})\\s*(,|<|:|$)`);
// browser switches that would override C1 (Chromium on Windows: prefix --, - or /, case-insensitive)
const CONFLICTS = new Set(['proxy-server', 'no-proxy-server', 'proxy-pac-url', 'proxy-auto-detect', 'proxy-bypass-list',
  'winhttp-proxy-resolver', 'host-resolver-rules', 'host-rules', 'force-webrtc-ip-handling-policy',
  'webrtc-ip-handling-policy', 'enable-quic', 'origin-to-force-quic-on', 'remote-debugging-address']);
// PO decisions F-02=A and F-04=A (04.12.2026): not available in a protected session; the files stay unchanged
const EXCEPTIONS = {
  'assets/backgrounds/check.mjs': 'F-02 (picks a system Chrome before CHROME_PATH)',
  'scripts/photos.mjs': 'F-04 (external downloads)',
  'scripts/icons.mjs': 'F-04 (external downloads)',
  'assets/components/fx-map/bake.mjs': 'F-04 (external downloads)',
};
const GUARD_KEYS = ['NODE_OPTIONS', 'TASTE_GUARD_ACTIVE', 'TASTE_GUARD_SKILL_REAL', 'TASTE_GUARD_BROWSER',
  'TASTE_GUARD_BROWSER_SHA256', 'TASTE_GUARD_LOG', 'TASTE_GUARD_PATTERN', 'TASTE_GUARD_MANIFEST', 'TASTE_GUARD_NET'];

const norm = (p) => path.resolve(String(p)).split(path.sep).join('/').toLowerCase();
const real = (p) => { try { return norm(fs.realpathSync.native(p)); } catch { return norm(p); } };

function log(event) {
  const f = process.env.TASTE_GUARD_LOG;
  if (!f) return;
  try { fs.appendFileSync(f, JSON.stringify({ t: new Date().toISOString(), pid: process.pid, entry: process.argv[1] || null, ...event }) + '\n'); } catch { /* best effort */ }
}
function deny(reason, detail) {
  log({ decision: 'deny', reason, detail });
  try { process.stderr.write(`TASTE GUARD DENY: ${reason}${detail ? ' (' + detail + ')' : ''}\n`); } catch { /* ignore */ }
  process.exit(DENY_EXIT);
}

const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
// the manifest path of the entry when its content is an upstream script (null otherwise)
function manifestRel(entry) {
  const m = process.env.TASTE_GUARD_MANIFEST;
  if (!m || !/\.(c|m)?js$/i.test(entry) || !fs.existsSync(entry)) return null;
  const buf = fs.readFileSync(entry);
  const hs = new Set([sha(buf), sha(Buffer.from(buf.toString('latin1').replace(/\r\n/g, '\n'), 'latin1'))]);
  for (const l of fs.readFileSync(m, 'utf8').split(/\r?\n/)) {
    const x = l.match(/^([0-9a-f]{64}) [ *](.+)$/);
    if (x && hs.has(x[1])) return x[2].toLowerCase();
  }
  return null;
}
let entryRel = null; // path of the entry inside the skill, for EXCEPTIONS
function isSkillEntry() {
  const entry = process.argv[1];
  if (!entry) return false;
  const e = real(entry);
  const skill = process.env.TASTE_GUARD_SKILL_REAL ? real(process.env.TASTE_GUARD_SKILL_REAL) : null;
  if (skill && e.startsWith(skill + '/')) { entryRel = e.slice(skill.length + 1); return true; }
  if (e.includes('/design-taste-frontend/')) return true;
  entryRel = manifestRel(entry);
  return entryRel !== null;
}

let inSkill = false;
try { inSkill = isSkillEntry(); } catch { inSkill = true; } // cannot decide: treat as skill (fail-closed)
if (inSkill) install();

function install() {
  const env = process.env;
  const pattern = env.TASTE_GUARD_PATTERN ? new RegExp(env.TASTE_GUARD_PATTERN) : BROWSER_PATTERN;
  if (env.TASTE_GUARD_ACTIVE !== '1') deny('guard environment missing', 'TASTE_GUARD_ACTIVE');
  for (const k of ['TASTE_GUARD_SKILL_REAL', 'TASTE_GUARD_BROWSER', 'TASTE_GUARD_BROWSER_SHA256']) if (!env[k]) deny('guard environment missing', k);
  if (env.TASTE_GUARD_NET !== NET_POLICY) deny('browser network protection not configured', `TASTE_GUARD_NET=${env.TASTE_GUARD_NET === undefined ? '(unset)' : env.TASTE_GUARD_NET}`);
  const approved = norm(env.TASTE_GUARD_BROWSER);
  if (!pattern.test(approved)) deny('approved browser path does not match the pinned pattern', approved);
  if (!fs.existsSync(env.TASTE_GUARD_BROWSER)) deny('approved browser missing', approved);
  if (!env.CHROME_PATH) deny('CHROME_PATH not set');
  if (norm(env.CHROME_PATH) !== approved) deny('CHROME_PATH is not the approved browser', env.CHROME_PATH);
  if (!env.CHROME) deny('CHROME not set');
  if (norm(env.CHROME) !== approved) deny('CHROME is not the approved browser', env.CHROME);
  if (entryRel && EXCEPTIONS[entryRel]) deny('functional exception, not available in a protected session', `${entryRel}: ${EXCEPTIONS[entryRel]}`);
  const guardEnv = {};
  for (const k of GUARD_KEYS) if (env[k] !== undefined) guardEnv[k] = env[k];
  log({ decision: 'start' });

  const net = require('node:net');
  const cp = require('node:child_process');
  const origSpawnSync = cp.spawnSync;

  // ---- C1: the refusing proxy. Listens on 127.0.0.1 only, never connects anywhere, ends with the process. ----
  // listen() completes on a later tick; ESM entries (all upstream browser scripts) start after it. A browser start
  // before the proxy listens, or after it failed or closed, is refused (fail-closed).
  const sink = net.createServer((s) => {
    let buf = Buffer.alloc(0);
    let done = false;
    s.on('error', () => {});
    s.setTimeout(5000, () => s.destroy());
    s.on('data', (d) => {
      if (done) return;
      buf = Buffer.concat([buf, d]).subarray(0, 8192);
      const t = buf.toString('latin1');
      const i = t.indexOf('\r\n');
      if (i < 0 && buf.length < 8192) return;
      done = true;
      log({ decision: 'deny', reason: 'browser network outside loopback refused', detail: (i < 0 ? t : t.slice(0, i)).slice(0, 300) });
      s.end('HTTP/1.1 403 Forbidden\r\nX-Taste-Guard: refused\r\nContent-Length: 0\r\nConnection: close\r\n\r\n');
    });
  });
  let sinkState = 'starting';
  sink.on('listening', () => { sinkState = 'listening'; log({ decision: 'proxy', state: 'listening', port: sink.address().port }); });
  sink.on('error', (e) => { sinkState = 'failed'; log({ decision: 'proxy', state: 'failed', detail: e.message }); try { sink.close(); } catch { /* not open */ } });
  sink.on('close', () => { if (sinkState !== 'failed') sinkState = 'closed'; });
  try { sink.listen({ port: 0, host: '127.0.0.1' }); } catch (e) { sinkState = 'failed'; log({ decision: 'proxy', state: 'failed', detail: e.message }); }
  sink.unref();
  const sinkPort = () => {
    const a = sinkState === 'listening' && sink.listening ? sink.address() : null;
    if (!a || a.address !== '127.0.0.1' || !a.port) deny('browser network protection proxy is not running', sinkState);
    return a.port;
  };

  // browsers started by this process: ended when the process exits (a hard kill of this process leaves them
  // without the proxy: their requests then fail, see BA-07 in the CP-5.2C report)
  const browsers = new Set();
  process.on('exit', () => {
    for (const c of browsers) if (c.exitCode === null && c.signalCode === null && c.pid) {
      try { origSpawnSync.call(cp, 'taskkill', ['/PID', String(c.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); } catch { /* gone */ }
    }
  });

  let browserChecked = false;
  const checkBrowser = (file) => {
    const f = norm(file);
    if (f !== approved) deny('browser is not the approved headless shell', String(file));
    if (!fs.existsSync(file)) deny('approved browser missing at start', String(file));
    if (!browserChecked) {
      const h = sha(fs.readFileSync(file));
      if (h !== String(env.TASTE_GUARD_BROWSER_SHA256).toLowerCase()) deny('approved browser SHA-256 mismatch', h);
      browserChecked = true;
    }
  };
  const browserArgs = (args, opts) => {
    if (opts && typeof opts === 'object' && opts.windowsVerbatimArguments) deny('browser start with verbatim arguments refused');
    const disabled = [];
    const rest = [];
    for (const a of args) {
      const m = /^(?:--|-|\/)([^=]+)(?:=([\s\S]*))?$/.exec(String(a));
      const name = m ? m[1].trim().toLowerCase() : '';
      if (CONFLICTS.has(name)) deny('browser argument overrides the network protection', String(a).slice(0, 200));
      if (name === 'enable-features' && ENABLES_DISABLED.test(m[2] || '')) deny('browser argument overrides the network protection', String(a).slice(0, 200));
      if (name === 'disable-features') { disabled.push(...String(m[2] || '').split(',').map((x) => x.trim()).filter(Boolean)); continue; }
      rest.push(a);
    }
    for (const x of DISABLED_FEATURES) if (!disabled.includes(x)) disabled.push(x);
    return [...BROWSER_NET(sinkPort()), `--disable-features=${disabled.join(',')}`, ...rest];
  };
  const base = (file) => path.basename(String(file)).toLowerCase().replace(/\.exe$/, '');
  const withGuardEnv = (opts) => {
    const o = opts && typeof opts === 'object' && !Array.isArray(opts) ? { ...opts } : {};
    o.env = { ...(o.env || process.env), ...guardEnv };
    return o;
  };
  // returns { args, opts, browser } to use; ends the process on a forbidden start
  const vet = (fn, file, args, opts) => {
    if (opts && typeof opts === 'object' && opts.shell) deny('shell start refused', `${fn} ${file}`);
    const b = base(file);
    if (norm(file) === norm(process.execPath) || b === 'node') { log({ decision: 'allow', fn, file: String(file) }); return { args, opts: withGuardEnv(opts) }; }
    if (b === 'taskkill' || b === 'ffmpeg') { log({ decision: 'allow', fn, file: String(file) }); return { args, opts }; }
    if (/(chrome|msedge|chromium|headless)/.test(b) || /\.exe$/i.test(String(file)) || path.isAbsolute(String(file))) {
      checkBrowser(file);
      const a = browserArgs(args, opts);
      log({ decision: 'allow', fn, file: String(file), browser: true, args: a });
      return { args: a, opts, browser: true };
    }
    deny('process not on the allowlist', `${fn} ${file}`);
  };

  // (file, [args], [options], [callback]) -> parts
  const parts = (rest) => {
    let i = 0, args = [], opts, cb;
    if (Array.isArray(rest[i])) args = rest[i++];
    else if (rest[i] === undefined || rest[i] === null) { if (i < rest.length) i++; }
    if (rest[i] && typeof rest[i] === 'object') opts = rest[i++];
    else if ((rest[i] === undefined || rest[i] === null) && i < rest.length) i++;
    if (typeof rest[i] === 'function') cb = rest[i];
    return { args, opts, cb };
  };
  for (const fn of ['spawn', 'spawnSync', 'execFile', 'execFileSync']) {
    const orig = cp[fn];
    cp[fn] = function guarded(file, ...rest) {
      const { args, opts, cb } = parts(rest);
      const v = vet(fn, file, args, opts);
      const o = v.opts || {};
      const r = cb ? orig.call(this, file, v.args, o, cb) : orig.call(this, file, v.args, o);
      if (v.browser && r && typeof r === 'object' && 'pid' in r && typeof r.on === 'function') browsers.add(r);
      return r;
    };
  }
  const origFork = cp.fork;
  cp.fork = function guardedFork(modulePath, ...rest) {
    const { args, opts } = parts(rest);
    log({ decision: 'allow', fn: 'fork', file: String(modulePath) });
    return origFork.call(this, modulePath, args, withGuardEnv(opts));
  };
  for (const fn of ['exec', 'execSync']) cp[fn] = function refused(cmd) { deny('shell start refused', `${fn} ${String(cmd).slice(0, 120)}`); };

  // network of Node itself: loopback only
  const hostOf = (u) => { try { return new URL(String(u)).hostname.toLowerCase(); } catch { return null; } };
  const vetHost = (h, what) => { const x = String(h || '').toLowerCase(); if (!LOOPBACK.has(x)) deny('network outside loopback refused', `${what} ${x || '(none)'}`); };
  if (typeof globalThis.fetch === 'function') {
    const of = globalThis.fetch;
    globalThis.fetch = function guardedFetch(input, init) {
      const u = typeof input === 'string' || input instanceof URL ? input : input && input.url;
      vetHost(hostOf(u), 'fetch');
      return of.call(this, input, init);
    };
  }
  // CDP over WebSocket (how upstream drives the browser): a message that sets a proxy would override C1
  const vetCdp = (data) => {
    const s = typeof data === 'string' ? data : (data && (ArrayBuffer.isView(data) || data instanceof ArrayBuffer)) ? Buffer.from(data.buffer || data).toString('utf8') : '';
    if (/"proxy(Server|BypassList)"\s*:/i.test(s)) deny('CDP message that sets a browser proxy refused', s.slice(0, 160));
  };
  if (typeof globalThis.WebSocket === 'function') {
    const OW = globalThis.WebSocket;
    globalThis.WebSocket = new Proxy(OW, {
      construct(t, a, nt) {
        vetHost(hostOf(a[0]), 'WebSocket');
        const w = Reflect.construct(t, a, nt);
        const send = w.send;
        Object.defineProperty(w, 'send', { value: function guardedSend(d) { vetCdp(d); return send.call(this, d); }, writable: false, configurable: false });
        return w;
      },
    });
  }
  const optHost = (a) => {
    const x = a[0];
    if (typeof x === 'string' || x instanceof URL) return hostOf(x);
    if (x && typeof x === 'object') return x.hostname || (x.host ? String(x.host).replace(/:\d+$/, '') : 'localhost');
    return 'localhost';
  };
  for (const mod of ['node:http', 'node:https']) {
    const m = require(mod);
    for (const fn of ['request', 'get']) {
      const o = m[fn];
      m[fn] = function guardedReq(...a) { vetHost(optHost(a), `${mod}.${fn}`); return o.apply(this, a); };
    }
  }
  for (const fn of ['connect', 'createConnection']) {
    const o = net[fn];
    net[fn] = function guardedNet(...a) {
      const x = a[0];
      // object: {host, port} or {path} (local pipe); (port, host); (pipePath)
      const h = x && typeof x === 'object' ? (x.path ? 'localhost' : (x.host || 'localhost')) : (typeof a[1] === 'string' ? a[1] : 'localhost');
      vetHost(h, `net.${fn}`);
      return o.apply(this, a);
    };
  }
  const tls = require('node:tls');
  const ot = tls.connect;
  tls.connect = function guardedTls(...a) { const x = a[0]; vetHost(x && typeof x === 'object' ? (x.host || x.servername) : a[1], 'tls.connect'); return ot.apply(this, a); };
  // worker threads do not run --require preloads, so a worker would escape the guard (CP-5.2A test U35).
  // The upstream skill (952435f) never uses worker_threads: refusing them costs no function.
  const wt = require('node:worker_threads');
  wt.Worker = class RefusedWorker { constructor() { deny('worker threads refused in skill processes'); } };

  require('node:module').syncBuiltinESMExports();
}
