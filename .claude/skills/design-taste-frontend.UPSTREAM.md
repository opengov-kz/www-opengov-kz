# Taste Skill (`design-taste-frontend`): provenance

This repository does not hold or distribute the skill (GitHub Issue #70, PO decision Q-70-10=C). The original,
unmodified skill is used only as a local copy outside public Git. Its mount point `.claude/skills/design-taste-frontend`
(a folder or a link) is ignored by Git and must never be committed, also not with `git add -f`. Sessions with the skill are
started only through the project guard `.claude/taste-guard/launch.mjs` (Issue #70, CP-5; see «Guard» below and `CLAUDE.md`).

Only three files of the skill are kept here:
- this file;
- `design-taste-frontend.LICENSE`, the upstream MIT text, for reference;
- `design-taste-frontend.SHA256SUMS`, the reference SHA-256 list of the 1631 upstream files.

They do not confirm the licence of every asset inside the skill (PO decision Q-70-17).

| | |
|---|---|
| Upstream repository | https://github.com/Leonxlnx/taste-skill |
| Pinned commit | `952435f63acece7d2fcb4b4d3c1786c1c43603e0` (`main`, 2026-11-26, merge of PR #227) |
| Path in upstream | `skills/taste-skill/` (used under the skill's own name `design-taste-frontend`) |
| Version | Taste Skill 2.5.1. The folder is identical to tag `v2.5.1`, commit `f6b76575f949707b4e3c37cd86cb44b0b98643e8`. Between that tag and the pinned commit only the repository's `README.md` and `assets/sponsors/` changed. |
| Size | 1631 files, about 39 MB |
| Integrity | `design-taste-frontend.SHA256SUMS` holds the SHA-256 of each upstream file (LF bytes). An LF copy is checked with `cd <copy> && sha256sum -c <path>/design-taste-frontend.SHA256SUMS`. The existing copy `~/.agents/skills/design-taste-frontend` (installed by `npx skills` from the pinned commit) stores 983 text files with CRLF line endings. Its 648 other files match byte for byte. Its text files match the upstream git blobs only after CR is removed (Issue #70, Impact Review). Normalising line endings is the only accepted difference; binary files must match byte for byte (PO decision Q-70-14). |
| Updates | None automatic. A new version needs a separate PO decision. |

## Licences

This is a record of the licences stated by the primary sources. It is not a legal assessment.

- **Skill code and text.** MIT, Copyright (c) 2026 Leonxlnx. The upstream `LICENSE` is in the repository root, not in the skill folder. Its exact text is in `design-taste-frontend.LICENSE` (git blob `48a2f6640b81ff8eca9ce7f6a96337692713ef5b`).
- **Third-party assets inside the skill.** The skill holds 1109 images and SVG files. It has no fonts, video or 3D files, and its code contains no third-party libraries. The folder credits files (`icons-credits.json`, `credits.json`, `photos.json`, `meta.json`) name the author, licence and source of each third-party file. The inventory of Issue #70 (BA-Fix, PO-07-08) checked them against the primary sources:

  | Files | Licence by the primary source | Notes |
  |---|---|---|
  | 44 posters and 2 stills in `assets/objects/`, `assets/scenes/_demo` | the skill's own renders, MIT | — |
  | 432 icons, Lucide (`@iconify-json/lucide@1.2.100`) | ISC, "Copyright (c) 2026 Lucide Icons and Contributors" (lucide `LICENSE`, commit `e715245`). 66 of them come from Feather: MIT, "Copyright (c) 2013-present Cole Bemis" | the notices must go with every copy |
  | 35 icons, vscode-icons (`@iconify-json/vscode-icons@1.2.30` = vscode-icons v12.14.0) | Source code MIT. **The icons are CC BY-SA 4.0.** "Branded icons are licensed under their copyright license" (README of tag v12.14.0). vscode-icons publishes no list of its branded icons | The skill's credits file says MIT; that is inaccurate for the icons (PO decision Q-70-11). The right to pass the branded icons on is not confirmed |
  | 462 logos, gilbarbara/logos (commit `d6960ed`) | The project is CC0. README: "All logos appearing on the site are the property of their respective owners" | The right to pass the logos themselves on is not confirmed |
  | 29 logos, simple-icons 16.30.0 | The project is CC0. DISCLAIMER: CC0 does not imply that every icon is CC0. No per-icon licence data for these 29 | The right to pass them on is not confirmed |
  | 19 photographs | CC0 1.0, Public Domain Mark | — |
  | 23 photographs | Unsplash License | may not be sold unaltered or compiled into a competing service |
  | 63 photographs in `assets/photos`, `assets/layout/img`, `assets/scenes/_demo`, `assets/objects/photo-kit` | CC BY 2.0/3.0/4.0, CC BY-SA 2.0/3.0/3.0 AT/4.0 | author, licence, licence link and source are in the credits files. The WebP files are resized copies of the originals (a change under these licences) |

- **On this website.** Keeping the skill locally does not permit using its assets on the website. No photograph, icon or logo of the skill may go into `public/`, `src/` or the build without a separate PO decision, a check of the rights and attribution and share-alike where the licence requires them.

## Scope in OpenGov.kz

- **What it is.** A third-party Claude Code skill. Mandatory rules are in `CLAUDE.md`, section «Использование Taste Skill»; the full runbook is `docs/taste-skill.md`.
- **Scripts and hooks.** They run only in a guard session (below). Facts from Issue #70 (BA-Fix, Impact Review) on the pinned commit:
  - Claude Code gives a skill's hook the folder of the loaded skill as `CLAUDE_PLUGIN_ROOT`, so the hook runs the `gate.mjs` of the copy the skill was loaded from.
  - The scripts take the browser from the standard `CHROME_PATH` when that file exists. Otherwise, without any warning, they start the system Chrome or Edge.
  - `assets/backgrounds/check.mjs` looks for the system Chrome before `CHROME_PATH`.
  - Network loaders (`scripts/photos.mjs`, `scripts/icons.mjs`, `assets/components/fx-map/bake.mjs`) are blocked by the guard (F-04); external material is added by hand only after a separate PO decision.
- **What it does not touch.** The skill is not part of the website runtime. `npm run build`, `src/` and `public/` do not use it, and ESLint ignores its mount point.

## Guard (Issue #70, CP-5.2–CP-5.4)

The guard is a project safety catch for this pinned upstream version, not a sandbox (F-01, F-07). It covers the known risks of
this version and nothing else; it does not promise isolation of the machine.

| File | Role |
|---|---|
| `.claude/taste-guard/launch.mjs` | The only supported way to start a session: preflight, one-time mount, `claude --add-dir --settings`, unmount. Modes: none, `--dry-run` (checks only, writes nothing), `--cleanup` (removes orphan mounts of ended sessions only) |
| `.claude/taste-guard/config.json` | Pinned values: lock commit, manifest, browser path pattern and SHA-256, repository, allowed worktree and branch as patterns `.worktrees/ISSUE-<N>`, `ISSUE-<N>` (CP-5.4D: any registered Issue worktree of this repository, with no edit per Issue) |
| `.claude/taste-guard/mounts.mjs` | Finds and safely removes mounts (`.taste-mount/<nonce>/`, a junction); never touches the link target |
| `.claude/taste-guard/preload.cjs` | Loaded into every Node process of the session (`NODE_OPTIONS`); acts only on scripts of the skill: checks the configuration, refuses the scripts excluded by F-02/F-04, allows only Node, the pinned headless shell 1248 and a short allowlist as child processes, Node network to loopback only, and starts the browser with loopback-only network flags behind a refusing loopback proxy |
| `.claude/taste-guard/pretool.mjs` | PreToolUse hook, second line of defence: refuses the skill when the preflight fails, shell commands that start a browser directly, change the guard or reinstall browsers or skills, and writes to the guard files, the mount or the global copy |

- **Preflight, fail-closed.** Identity:
  - the worktree must be a registered `.worktrees/ISSUE-<N>` of this repository, on branch `ISSUE-<N>` with the same N;
  - it is refused when it is the main checkout, a detached HEAD, reached through a junction or symlink, or when `GIT_DIR`,
    `GIT_WORK_TREE` or `GIT_COMMON_DIR` is set;
  - the origin and the root commit must match.

  An existing worktree does not authorise a session: the Start Gate of Issue N must allow it.
  Further checks: guard files equal to `HEAD`; the copy:
  lock commit and all 1631 files against `design-taste-frontend.SHA256SUMS` (LF/CRLF the only allowed difference); the browser
  path and SHA-256; `.taste-mount/` ignored; no orphan mounts. Any failure prints `STOP` and mounts nothing.
- **Session settings.** `CHROME` = `CHROME_PATH` = the pinned headless shell 1248, only inside the session; no global or user
  settings are changed. Verified effective configuration (CP-5.3): with `--setting-sources project --strict-mcp-config`, user and
  local settings, user plugins and MCP servers are not loaded; there is no managed policy; the browser variables and the preload
  come only from the guard file.
- **Accepted exceptions (PO decisions).**
  - F-02: `assets/backgrounds/check.mjs` is not available.
  - F-04: the network loaders are blocked.
  - S09: a manual start with the exact path of an active mount and without the guard settings (including an operator error) is
    not prevented.
  - G-3/FW-3: WebRTC may open wildcard UDP sockets (inbound).
  - Q-70-IPV6-01=C: the packet semantics of the standard IPv6 probe of the shell are not verified.
  - The nonce is not an access control.
- **Environment (Q-70-DEV-ENV-01=A).** The machine is an ordinary developer workstation: no Firewall, third-party process or
  global settings hash checks. A runtime uncertainty about the session itself (another browser, fallback or bypass signs, own
  stray processes or mounts) is a STOP.
- **Verified scope (CP-5.3, CP-5.4D).** Non-interactive guarded sessions from the worktree root and `src/` with the original Stop hook and
  checks; in the final session 14 browser starts, all the pinned shell with loopback flags. CP-5.4D: one interactive (TTY)
  session through the launcher from `src/` on Claude Code 2.1.337:
  - the skill loaded from the mount;
  - the PreToolUse hook denied a guard read;
  - the original `assets/layout/check.mjs` ran on the pinned shell with loopback flags;
  - the original Stop hook ran after every answer;
  - after exit the mount was removed.

  Interactive sessions run in an external terminal (not the VS Code integrated terminal, which attaches the IDE extension and
  auto mode) with `--setting-sources project --strict-mcp-config --permission-mode default`.
- **Demo limitations.** The limitations of the demo stand
  (Q-70-COPY-01, DESIGN-01, GATE-03, LAZY-01) apply to `.taste-lab` only and are not carried over to the website.
- **Not prevented by Git itself.** `git add -f` can still stage an ignored path, and the repository has no pre-commit check.
  Never force-add ignored paths of the skill, the mount or the demo.
- **Publication check (CP-5.4D, Q-70-GIT-PROTECTION-01=A).** `node scripts/check-publish.mjs` must exit 0 before every push.
  - It checks the index, HEAD and every new commit, including files added and later deleted.
  - It finds:
    - the skill copy or mount;
    - `.taste-*`, `.agents`, `.evidence` and `.worktrees`;
    - local settings and `.env`;
    - fonts outside `public/` and `src/`;
    - links and submodules;
    - any content equal to a file of `design-taste-frontend.SHA256SUMS`.
  - Exit 1 means forbidden files were found; exit 2 means the check could not run. In both cases do not push.
  - CI `.github/workflows/publish-check.yml` runs the same script with `--base origin/main`. It runs after the push, without
    deployment, so it cannot prevent the first publication.
