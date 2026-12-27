# Task Garden

Turn a rough note into a list you can edit, then bring a painted desert spring back to life by finishing tasks. Work entirely by hand or connect a **local** chat model. No account, API key or subscription required.

**[Download Task Garden for Windows x64 (ZIP, 26 MB)](https://github.com/ivangris/task-garden/releases/download/v0.1.0-beta.1/Task-Garden-Windows-x64.zip)** · [Beta 1 release notes and SHA-256](https://github.com/ivangris/task-garden/releases/tag/v0.1.0-beta.1) · [Ollama setup](#connect-your-own-ollama-model)

![Task Garden welcome screen with the Sunstone Spring garden, Connect Ollama and Start manually](docs/images/welcome.jpg)

## Get the Windows app

1. Download **Task-Garden-Windows-x64.zip** above. This beta is unsigned. Check the [release notes](https://github.com/ivangris/task-garden/releases/tag/v0.1.0-beta.1) for the checksum and limitations. GitHub's *Source code* ZIP is for [running from source](#local-development).
2. Right-click the ZIP, choose **Extract All**, then open the **Task Garden** folder. Keep the whole folder together, including `_internal`.
3. Double-click **Task Garden.exe**. Leave its console open. Your default browser should open [Task Garden](http://127.0.0.1:8765/). The web interface and API run on your computer. You don't need Python, Node, Docker or a server.
4. Choose **Start manually** to skip AI. In **Inbox**, choose **Add manually**, enter a title, then **Create Task**. Finish it and visit **Garden**. Or choose **Connect Ollama** below.
5. Press **Ctrl+C** in the console to quit. Reopen **Task Garden.exe** to continue. Closing the browser tab alone doesn't stop the app.

**Showing it to a friend?** Double-click **Try as new user.cmd** for a separate, empty garden on [port 8766](http://127.0.0.1:8766/). Stop the previous trial first. Every trial launch creates a new folder, not a reset of your garden. Trials share this computer's installed models. For an actual handoff, give the tester only the release ZIP and have them use their own Windows account or computer.

**Trying the beta?** [Tell us where you got stuck](https://github.com/ivangris/task-garden/issues/new). Include your Windows version and what you expected. Issues are public: use fictional examples and leave out personal notes, account names, file paths, logs and backups.

## Connect your own Ollama model

You can do this on first launch or later via **Settings → Ollama setup**. Task Garden does not install models or download software in the background.

1. [Download Ollama for Windows](https://ollama.com/download/windows), install it and open it. Leave it running on the same computer as Task Garden. The desktop build uses [Ollama's local default](https://docs.ollama.com/windows), `http://127.0.0.1:11434`.
2. Open **PowerShell**. If you already have a local chat model, skip the first command. Otherwise [Gemma 3 4B](https://ollama.com/library/gemma3:4b) is one example (3.4 GB download). To use another [local chat model](https://ollama.com/library), replace `gemma3:4b` with its exact tag. Pick a model that fits your memory and can return structured JSON. Don't choose [cloud models](https://docs.ollama.com/cloud) or embedding models.

   ```powershell
   ollama pull gemma3:4b
   ollama list
   ```

3. In Task Garden, click **Refresh models**, choose your model, then **Test model**. This runs a real extraction on “Water the basil tomorrow.” It doesn't use your notes or add anything to your garden. First load may take a minute.
4. Select **Save and open Capture**. Type a note like *Water the mint tomorrow and pick up potting soil.* Select **Extract tasks**, correct the suggestions, choose **Reject** for anything you don't want, then **Add Tasks**. The original note stays in Capture. Only confirmed tasks go to Inbox.
5. Return to **Settings → Ollama setup** to switch models. Connecting at first launch also selects that model for optional recap reflections. Later changes to the extraction model leave recap settings alone. Choose **Manual (no AI)** under **Extraction provider** and save to return to manual capture.

![The three-step setup guide with an example installed Gemma model](docs/images/ollama-setup.jpg)

**No model listed?** Open Ollama, check [`ollama list`](https://docs.ollama.com/cli), wait for the download to finish and refresh. If PowerShell doesn't recognize the command, reopen it after installation. A model that's listed can still fail generation. Retry after it loads or try a smaller local model. There's no automatic substitution with a different model or fake response.

**Voice notes** are optional. Ollama handles task suggestions, not transcription. [Voice setup](#local-dictation-setup) is separate. Typed capture works without voice tools.

**Where does my work go?** The Windows app keeps its database under `%LOCALAPPDATA%\Task Garden\data\sqlite` and backups in `data\backups` under that same profile. Trials live in `%LOCALAPPDATA%\Task Garden\trials`. These are local files, not encrypted vaults. Use **Settings → Create backup** before updates. Keep those files private. Extract upgrades into a new app folder after stopping the old version; the same Windows account reuses its data. Development and portfolio builds are separate.

[Build and test the Windows ZIP](docs/WINDOWS_RELEASE.md) · [MIT License](LICENSE)

## Interactive portfolio demo

From the repository root, run `npm ci`, `npm run build:portfolio`, then `npm run preview:portfolio`.
Open [the local demo](http://127.0.0.1:4174/). This separate static build replays reviewed,
fictional examples recorded with local whisper.cpp and Gemma. No backend, personal data,
credentials or live inference are required. Only `apps/web/portfolio/dist/` is intended for
static publication. [Build, verify, deploy and present the demo](docs/PORTFOLIO.md).

---

## Core features

- typed and voice-based task capture
- preservation of raw notes and transcripts
- AI-assisted task extraction with review before save
- task organization by project, priority, effort, energy, labels, and date
- Inbox, Tasks with date/status filters, Projects, Garden, Recaps, and Settings views
- deterministic recommendation engine
- an interactive desert garden that grows with completed work
- weekly, monthly, and yearly accomplishment recaps
- optional local model setup with real extraction checks
- sync-ready design for future multi-device use

---

## Product principles

- **local-first**
- **single-user first**
- **review before commit**
- **deterministic validation around AI**
- **optional game layer**
- **calm, low-friction experience**

---

## Repo structure

```text
task-garden/
  AGENTS.md
  README.md
  docs/
  apps/
    web/
    api/
  packages/
    shared-types/
    shared-schemas/
    shared-prompts/
    ui-kit/
  assets/
  scripts/
  data/
  infra/
```

## Current personal-beta baseline

The current app includes:
- typed and microphone capture with preserved transcripts
- automatic local transcription and task extraction after recording
- review-and-confirm before extracted tasks are persisted
- Inbox, task filters, project management, recommendations, garden state, and recaps
- local Ollama and whisper.cpp provider paths with explicit readiness checks
- SQLite local mode plus a rehearsed optional Postgres/hosted API foundation
- backend, browser-smoke, migration, asset, and frontend build validation

Open **Garden** to visit Sunstone Spring. **Explore plots** reveals twelve planting spots. **Preview growth** shows the four landscape stages without changing saved progress. The artwork ships locally; no image generation service is needed. See the [personal beta baseline](./docs/RELEASE_BASELINE.md) for current limitations.

## Local development

For Windows source users: install Node.js 22.19+ and Python 3.11+ (tested with 3.13). Download and extract the source from **Code → Download ZIP** or clone this repository. Open PowerShell in the folder containing `package.json`:

```powershell
npm ci
py -3 -m venv apps\api\.venv
apps\api\.venv\Scripts\python.exe -m pip install -e ./apps/api
.\start-task-garden.cmd
```

After that, double-click [start-task-garden.cmd](start-task-garden.cmd). It creates the local database directory, applies migrations and starts or reuses [the web app](http://127.0.0.1:5173/) and API (port 8000). See `runtime-logs/` for startup errors. Development uses the repo's ignored `data/` folder. Do not share an installed development folder. Provider environment examples below are for source runs only; set them in the API process environment if needed.

### Local dictation setup

Install [whisper.cpp](https://github.com/ggml-org/whisper.cpp) with a compatible model and [FFmpeg](https://ffmpeg.org/download.html) for browser audio conversion. Ensure `ffmpeg -version` works from PowerShell, then restart Task Garden. Under **Settings → Local model setup**, enter the full paths to your `whisper-cli.exe` and downloaded model (for example `ggml-base.en.bin`). Choose **Save Settings**, then **Check STT**. Record a short note and stop. Review the editable transcript. Task suggestions run automatically if connected; adding tasks still requires confirmation.

### Local Ollama extraction setup

To use Ollama locally:

```bash
TASK_GARDEN_TASK_EXTRACTION_PROVIDER=ollama
TASK_GARDEN_OLLAMA_BASE_URL=http://127.0.0.1:11434
TASK_GARDEN_EXTRACTION_MODEL=gemma3:4b
TASK_GARDEN_EXTRACTION_TIMEOUT_SECONDS=60
```

Make sure Ollama is running and the selected model has been pulled locally. Settings can discover installed generation models; `gemma3:4b` is a practical example only when it is installed. If Ollama fails or returns malformed structured output, Task Garden preserves the raw entry and shows an extraction error instead of silently falling back to the mock extractor.

### Optional local recap narratives

To use a local Ollama recap narrative provider:

```bash
TASK_GARDEN_RECAP_NARRATIVE_PROVIDER=ollama
TASK_GARDEN_RECAP_MODEL=gemma3:4b
TASK_GARDEN_OLLAMA_BASE_URL=http://127.0.0.1:11434
```

You can also leave recap narratives `off` or use the deterministic `mock` provider for testing. If Ollama fails, recap cards and metrics still work, and the app records the narrative failure state instead of silently falling back.

### Extraction evaluation harness

You can compare local extraction targets against the sample corpus:

```bash
cd apps/api
.venv\Scripts\python scripts\eval_extraction_samples.py --target mock --target ollama:llama3.1:8b --target ollama:qwen2.5:7b
```

Add `--json` if you want machine-readable output.

### Browser QA harness

The browser smoke suite uses Playwright and an isolated QA SQLite database. Node `22.19.0` or newer is supported by the validated local baseline; the repo includes `.node-version`.

Install browsers once:

```bash
cd apps/web
npx playwright install chromium
```

Run the smoke suite from the repo root:

```bash
npm run qa:e2e
```

For headed inspection:

```bash
npm run qa:e2e:headed
```

The suite starts the FastAPI backend on `127.0.0.1:18000` with mock local providers and a reset QA database, then starts the Vite app on `127.0.0.1:15173` and verifies the core Capture, Inbox, Tasks, Projects, Garden, Recaps, and Settings flows.

Run the complete local release gate with:

```bash
npm run verify:baseline
```

This runs backend tests, frontend typecheck/build, garden asset validation, a clean temporary SQLite migration, and Playwright smoke tests.

### Demo data

Seed a deterministic demo database for visual QA:

```bash
npm run seed:demo -- --reset
```

The script prints the database URL to use when starting the API. It creates transcript/source material, active tasks, overdue tasks, completed tasks, projects, garden state, recommendations, and recaps.

Manual QA steps live in [docs/QA_CHECKLIST.md](./docs/QA_CHECKLIST.md).

### Local backup and restore

Open Settings, then use **Local backups** to create or restore a timestamped SQLite snapshot. Restoring a snapshot first creates a pre-restore safety backup of the current database.

The default backup folder is `data/backups`, which is ignored by Git. To keep backups on another drive, set:

```bash
TASK_GARDEN_BACKUP_DIRECTORY=D:\TaskGardenBackups
```

Run the focused recovery tests with:

```bash
npm run verify:data-safety
```

Task Garden backup endpoints accept backup names only, never arbitrary restore paths. Local backup and restore is disabled in hosted/Postgres mode.

## Optional hosted single-user mode

Task Garden remains local-first by default. The private hosted API foundation supports future multi-device sync, but it is not required for normal local use.

Hosted mode expects:
- a hosted FastAPI API
- Postgres-compatible database URL
- explicit CORS allowlist
- a single-user bearer token for write requests
- a frontend `VITE_API_BASE_URL` pointing at the hosted API

Minimal hosted API environment:

```bash
TASK_GARDEN_ENV=production
TASK_GARDEN_HOSTED_MODE=true
TASK_GARDEN_LOCAL_ONLY_MODE=false
TASK_GARDEN_DATABASE_URL=postgresql+psycopg://task_garden:REPLACE_ME@host:5432/task_garden
TASK_GARDEN_CORS_ALLOWED_ORIGINS=https://task-garden.example.com
TASK_GARDEN_AUTH_PROVIDER=bearer_token
TASK_GARDEN_SINGLE_USER_AUTH_TOKEN=replace-with-a-long-random-token
TASK_GARDEN_SYNC_PROVIDER=remote_api
```

When hosted mode is enabled, write requests require:

```text
Authorization: Bearer <TASK_GARDEN_SINGLE_USER_AUTH_TOKEN>
```

The example Docker Compose file is for local hosted-mode rehearsal only:

```bash
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/hosted-rehearsal.ps1 -Reset
```

Run migrations before using a hosted database:

```bash
cd apps/api
alembic upgrade head
```

See [docs/DEPLOYMENT_READINESS.md](./docs/DEPLOYMENT_READINESS.md) for the Phase 10B deployment plan and limitations.

Hosted mode stores transcripts and raw entries as durable data. Recorded audio remains temporary and is discarded after successful transcription unless a future explicit audio-storage feature is designed.

## Repository hygiene

- Keep only `.env.example` in version control
- Do not commit local SQLite databases, runtime logs, or generated audio/transcript artifacts
- Security issues should be reported privately; see [SECURITY.md](./SECURITY.md)
