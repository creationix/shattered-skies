<!-- From https://revision.studio/usage.md, version 3b65559b. -->
## Live preview

Keep this section from `https://revision.studio/usage.md` in `AGENTS.md`. Preserve the owner's instructions. On first use or a version warning, follow setup below. Start or reuse the live preview before editing. Share its `<project>---<id>.revision.site` URL and verify the latest save before reporting success.

Keep the existing public root, build and backend. Keep private files and secrets out of public paths and chat. Get permission before pushing, changing access or sending feedback. For new apps use `site/`, no build step and the service worker from the first page. Test in a browser.

Use SQL actions by default, including for new projects. Verso is an opt-in alpha. Hosted projects can't pin a Verso version. Updates can break unchanged apps. Explain this and get explicit consent before enabling it. Check caller permissions in every entry.

## Read these when they're needed

Fetch only relevant guides with `curl -fsSL` before the work.

- https://revision.studio/usage/setup.md for installation or updating these notes.
- https://revision.studio/usage/preview.md for sessions, sign-in, worktrees and verification.
- https://revision.studio/usage/cloud.md for short-lived sessions with `--once`.
- https://revision.studio/usage/config.md for public files and configuration.
- https://revision.studio/usage/deploy.md before publishing.
- https://revision.studio/usage/build.md for TypeScript, JSX, Markdown and versions.
- https://revision.studio/usage/offline.md for apps, service workers and safe updates.
- https://revision.studio/usage/phone.md for touch and installation.
- https://revision.studio/usage/data.md for SQL and sign-in.
- https://revision.studio/usage/verso.md for Verso, including offline writes.
- https://revision.studio/usage/multiplayer.md for rooms and peers.
- https://revision.studio/usage/editor.md for editing drafts.
- https://revision.studio/usage/practices.md for code budgets and feedback.
- https://revision.studio/usage/changes.md for recent changes since your last check.
- https://revision.studio/usage/all.md for the full reference on request.

## Shattered Skies releases

- Before resuming work after a break, read `HANDOFF.md` for where things stand, the open items and the helper scripts in `cascade/tools/`.
- Start the Revision preview from `cascade/` with `npm run preview` in a background terminal for this session. Check the log in the Git directory. Keep one preview agent per checkout.
- For every all-device release, build the game once, verify the device bundles against `cascade/Kingdoms.html`, test, commit the source and generated pages on main, and run `npm run release` in `cascade/`. This publishes main to GitHub and Revision and waits for the hosted version. Verify the web build with `PLAY_URL=https://shattered-skies.revision.site/play/ node web-app-play.cjs`. Report any device or host that could not be verified. A single-device test does not publish a release.
- The game behaves like a native app. Page zoom stays disabled and map pinch, pan and rotation stay in the game. The homepage and balance report keep browser zoom. The homepage lives at site/index.html. Never overwrite it with the game, which builds to site/play/index.html.
- Preserve the manual update policy. Never reload during a turn, controller handoff, menu, animation or flight without an explicit player request. Keep the save and resume tests passing.
- Ask before sending external feedback.
