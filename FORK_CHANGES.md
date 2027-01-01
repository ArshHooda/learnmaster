# LearnMaster fork changes

The base is [LearnHarness 9c04ccc6](https://github.com/amosblomqvist/learnharness/commit/9c04ccc6). Run `git diff --name-status 9c04ccc6 HEAD` to refresh this list after a merge.

- Study uses source and heading to update cards. Each card has a revision, retry preference, recall history and project. Browser drafts are local to the current origin and project step.
- The study file uses schema version 1. Legacy arrays migrate on write. Each save validates the current document and replaces it atomically. One server owns the directory. Consider SQLite if multiple server processes need to coordinate or rewriting history becomes expensive.
- A teaching session started from Study can return to the originating card in the same tab. Its draft survives a reload until the session is created. Recording a guided attempt is optional.
- The desktop identity is LearnMaster. Publishing, notarization and updater startup are disabled. The inherited release workflow is restricted to the upstream repository. CI uses Node 24, cross-platform Study tests, and a packaged Study API round-trip.

## Repository metadata

An account with repository administration access can set the GitHub description and topics with this command. Leave Website blank until there is a LearnMaster site.

```sh
gh repo edit ArshHooda/learnmaster --description "A local-first AI tutor and study desk for source-based recall, spaced repetition, and guided projects. Built on LearnHarness with Next.js and Electron." --add-topic spaced-repetition,nextjs,electron,ai-tutor,learning,active-recall
```

## Files since the base

### Added

- [.nvmrc](.nvmrc)
- [FORK_CHANGES.md](FORK_CHANGES.md)
- [app/api/study/route.ts](app/api/study/route.ts)
- [app/study/page.tsx](app/study/page.tsx)
- [app/study/project-draft.ts](app/study/project-draft.ts)
- [app/study/study.css](app/study/study.css)
- [components/study-link.tsx](components/study-link.tsx)
- [components/study-lesson-draft.ts](components/study-lesson-draft.ts)
- [docs/UPSTREAM_README.md](docs/UPSTREAM_README.md)
- [docs/assets/study-desk.png](docs/assets/study-desk.png)
- [docs/assets/study-lesson.png](docs/assets/study-lesson.png)
- [docs/assets/study-project.png](docs/assets/study-project.png)
- [scripts/smoke-study.mjs](scripts/smoke-study.mjs)
- [scripts/smoke-study-browser.mjs](scripts/smoke-study-browser.mjs)
- [scripts/test-runner.mjs](scripts/test-runner.mjs)
- [src/core/study.ts](src/core/study.ts)
- [src/server/study.ts](src/server/study.ts)
- [src/store/study.ts](src/store/study.ts)
- [tests/study.test.ts](tests/study.test.ts)
- [tests/study-lesson-draft.test.ts](tests/study-lesson-draft.test.ts)
- [tests/study-route.test.ts](tests/study-route.test.ts)

### Modified

- [.github/workflows/ci.yml](.github/workflows/ci.yml)
- [.github/workflows/release.yml](.github/workflows/release.yml)
- [CONTRIBUTING.md](CONTRIBUTING.md)
- [README.md](README.md)
- [app/layout.tsx](app/layout.tsx)
- [components/chat.tsx](components/chat.tsx)
- [components/new-session.tsx](components/new-session.tsx)
- [components/sidebar.tsx](components/sidebar.tsx)
- [docs/development.md](docs/development.md)
- [electron-builder.yml](electron-builder.yml)
- [electron/main.cjs](electron/main.cjs)
- [package-lock.json](package-lock.json)
- [package.json](package.json)
- [scripts/smoke-server.mjs](scripts/smoke-server.mjs)
- [scripts/verify-release.ts](scripts/verify-release.ts)
- [src/core/index.ts](src/core/index.ts)
- [src/server/index.ts](src/server/index.ts)
- [tests/automatic-updates.test.ts](tests/automatic-updates.test.ts)
- [tests/desktop-platform.test.ts](tests/desktop-platform.test.ts)
- [tests/provider-neutral-agents.test.ts](tests/provider-neutral-agents.test.ts)
- [tests/render-practice-surface.test.tsx](tests/render-practice-surface.test.tsx)
- [tests/verify-release.test.ts](tests/verify-release.test.ts)
