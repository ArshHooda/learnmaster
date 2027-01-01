# LearnMaster

LearnMaster is a local AI tutor and study desk. Turn Markdown notes into recall cards, work through a project, and bring your own answers into a tutoring session. The study desk works without a model or API key.

![LearnMaster study desk with economics cards and an independent recall answer](docs/assets/study-desk.png)

## Run from source

Install Git and Node 24 with npm. If you use nvm, run `nvm use` inside the repository before installing dependencies.

```sh
git clone https://github.com/ArshHooda/learnmaster.git
cd learnmaster
npm ci
npm run plugins:setup
npm run dev
```

Open [Study](http://localhost:3000/study) and choose **Try sample notes** → **Create cards**. On later launches, run `npm run dev` from the repository. For the Electron development shell on macOS or Linux, stop the web server and use `npm run desktop:dev`. LearnMaster has no published installer or desktop update feed.

## Study from your notes

1. **Import.** Paste text or load a Markdown or text file of up to 100 KB. Give each concept a unique heading and put the reference answer beneath it. The importer skips YAML frontmatter and text before the first heading. Code examples stay with their section. For plain text without headings, use the first line as the title.
   The source name and heading identify a card, ignoring letter case and extra spaces. Reimporting updates its reference and preserves history. Renaming a heading creates a card. Omitted headings remain in your collection.
2. **Recall.** Explain the concept before checking your notes. Independent recall when due advances one level, with intervals of 1, 3, 7, 14 and 30 days. Early practice earns no extra level. A miss drops one level. Guided practice keeps your level. Both schedule another try after 10 minutes by default. Change the retry time on each card before rating it.
3. **Correct mistakes.** Write down what confused you on a miss. Explain your correction on a later independent review when due to clear it. Levels reflect your own ratings.

## Apply a concept

Use **Project** to decide what to solve, make a plan, build and test, then recap. The current step autosaves as a draft in this browser. **Save step** records the answer in your study file and advances the project. Drafts are tied to the browser origin: clearing browser data or starting the desktop app on a different local port can make unfinished drafts unavailable. Save your step before closing the desktop app.

![A saved project decision and an autosaved plan](docs/assets/study-project.png)

## Work with the tutor

Choose a provider and models in Settings. You can use a [local model server](docs/custom-providers.md). **Draft AI lesson** opens an editable message with your reference, level, current confusion and completed project steps. Check what will go to your provider before sending. Draft text and its source-card link stay in this tab across a reload until the session is created.

![Editable lesson draft prepared from a Study card](docs/assets/study-lesson.png)

After the tutor responds, choose **Apply to Study card** in the same tab. Write a takeaway and select **Record guided practice** to link the session in History. Each lesson counts once. Skip this step to leave your schedule unchanged.

## Data and development

Use one local server per data directory. Study cards live in `data/study.json` or under `LH_DATA_DIR`. The app upgrades older arrays to schema version 1 on the next change, checks revisions before editing, and replaces the file atomically. If a stale tab reports a conflict, copy any unfinished recall answer before refreshing. Back up the data directory before upgrades. Keep the server on localhost and keep your learning records and credentials private.

Run `npm run test:file -- tests/study.test.ts` for the Study tests. See [Contributing](CONTRIBUTING.md), the [fork change map](FORK_CHANGES.md), and [LearnMaster issues](https://github.com/ArshHooda/learnmaster/issues).

## Credits and license

LearnMaster is an independent [AGPL-3.0-only](LICENSE) fork of [LearnHarness](https://github.com/amosblomqvist/learnharness/tree/9c04ccc6). The original tutor, knowledge graph, plugin runtime and desktop shell come from LearnHarness. Its [archived README](docs/UPSTREAM_README.md) describes the upstream project.

The study workflow draws on [DeepTutor](https://github.com/HKUDS/DeepTutor) for shared study context, [Open Notebook](https://github.com/lfnovo/open-notebook) for source attribution, [OpenTutor](https://github.com/zijinz456/OpenTutor) for review scheduling, and [OpenMAIC](https://github.com/THU-MAIC/OpenMAIC) for staged projects. [Jane Street](https://github.com/janestreet/agent_skills) informed diagnostic questioning, [Sigma](https://github.com/sanyuan0704/sanyuan-skills) informed counterexamples and correction prompts, and [Tutor Skills](https://github.com/RoundTable02/tutor-skills) informed Markdown study records.
