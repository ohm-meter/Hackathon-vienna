---
id: RR-13
title: 'setup hardening: Node 22 + pnpm only'
status: Done
assignee:
  - '@balazs'
created_date: '2026-12-18T13:51:09Z'
updated_date: '2026-12-18T13:54:17Z'
labels: []
dependencies: []
ordinal: 16000
---

## Description

<!-- SECTION:DESCRIPTION:BEGIN -->
A teammate ran `npm install` on Node 26 and got EALLOWREMOTE plus unrelated deprecated packages: npm misreads the pnpm workspace. Also `nvm` was not loaded in zsh. Make the right setup the obvious one and the wrong one fail fast with a clear message, without blocking a teammate on a slightly different Node version during the hackathon.
<!-- SECTION:DESCRIPTION:END -->

## Acceptance Criteria
<!-- AC:BEGIN -->
- [x] #1 .nvmrc pins Node 22 so `nvm use` in the repo picks it
- [x] #2 `npm install` / `yarn` in the repo stops early with a message pointing to `pnpm install` and TOOLS.md, and does not touch node_modules
- [x] #3 `pnpm install` on a Node major other than 22 prints a clear warning but still works
- [x] #4 TOOLS.md covers `nvm: command not found` (load nvm in ~/.zshrc) and the npm error; pnpm check passes
<!-- AC:END -->

## Final Summary

<!-- SECTION:FINAL_SUMMARY:BEGIN -->
.nvmrc (22); root preinstall scripts/check-toolchain.mjs: npm/yarn/bun stop immediately with a pnpm hint, wrong Node major only warns. Verified: pnpm on Node 22 silent; pnpm on Node 26 warns and installs; npm install on Node 26 stops before touching node_modules (tested on a repo copy without and an APFS clone with node_modules: unchanged, no package-lock.json). TOOLS.md: troubleshooting for nvm not found, the npm EALLOWREMOTE error, the Node warning, pnpm per Node version. Note: TOOLS.md says changes need an announcement in the team chat.
<!-- SECTION:FINAL_SUMMARY:END -->
