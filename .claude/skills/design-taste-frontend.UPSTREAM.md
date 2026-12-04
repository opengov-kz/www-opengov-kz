# Taste Skill (`design-taste-frontend`): provenance

This repository does not hold or distribute the skill (GitHub Issue #70, PO decision Q-70-10=C). The original,
unmodified skill is used only as a local copy outside public Git. Its mount point `.claude/skills/design-taste-frontend`
(a folder or a link) is ignored by Git and must never be committed, also not with `git add -f`. The local connection,
`CHROME_PATH` and the guard against the system browser are not yet confirmed or allowed (Issue #70, checkpoint CP-5).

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

- **What it is.** A third-party Claude Code skill. Rules for using it are in `CLAUDE.md`, section «Использование Taste Skill».
- **Scripts and hooks.** They are not run until the local connection is allowed (CP-5). Facts from Issue #70 (BA-Fix, Impact Review) on the pinned commit:
  - Claude Code gives a skill's hook the folder of the loaded skill as `CLAUDE_PLUGIN_ROOT`, so the hook runs the `gate.mjs` of the copy the skill was loaded from.
  - The scripts take the browser from the standard `CHROME_PATH` when that file exists. Otherwise, without any warning, they start the system Chrome or Edge.
  - `assets/backgrounds/check.mjs` looks for the system Chrome before `CHROME_PATH`.
  - Network loaders (`scripts/photos.mjs`, `scripts/icons.mjs`, `assets/components/fx-map/bake.mjs`) are not run without a separate PO decision.
- **What it does not touch.** The skill is not part of the website runtime. `npm run build`, `src/` and `public/` do not use it, and ESLint ignores its mount point.
