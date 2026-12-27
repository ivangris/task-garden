# Task Garden | Portfolio edition

**One product decision to show:** a plausible suggestion can be wrong. Let people see the
source, edit the suggestion, and explicitly decide what becomes a task.

## Build and preview

From the repository root, with Node 22.19+ and npm:

```powershell
npm ci
npm run build:portfolio
npm run preview:portfolio
```

Open [the static preview](http://127.0.0.1:4174/). Stop with Ctrl+C.
On a configured checkout, skip `npm ci` unless dependencies changed.
No Python, model, microphone permission, API key, login or environment file is needed.
The private app's usual launcher, settings and data locations have not changed.

## Release check

```powershell
npx playwright install chromium
npm run test:portfolio
```

Browser installation is a one-time development step. The test rebuilds and scans the output.
Chromium runs offline with service workers blocked. Only GETs for the actual built files under
an artificial nested site path are fulfilled from disk. No local API or web server starts.
Console messages, page errors, unexpected requests, sockets and horizontal overflow fail the test.
It checks the three scenarios, rejection, blank titles, edits, source preservation, approval,
completion/reopening, reset and keyboard dismissal at 320, 390, 910 and 1440 CSS pixels.
Inspect the screenshots under `output/portfolio/` (not for deployment). This is Chromium
viewport emulation, not coverage of real phones or all assistive technology.

The production entry lives in `apps/web/portfolio/`. Its Vite config disables environment-file
loading, normal Vite variable exposure, the public directory, source maps and module preload.
It rejects private web runtime imports except the pure SVG glyphs. The HTML disallows
connections via `connect-src 'none'`. The output audit checks filenames, URL strings,
client/storage code, private addresses, obvious credentials, paths and debug artifacts.
These checks are guardrails, not proof of anonymity. **Read every new fixture before release.**
Only publish the reviewed output. Do not add third-party scripts or use a host that injects
analytics. Browser requests for the static page itself still reach the hosting service.

## Deploy later, not during development

Use a new static site with HTTPS and an empty document root. No API, redirects to the
private app, SPA fallback, server-side secrets or environment variables are required.
For a static host with a directory uploader, run the checks above and upload **only the
contents of `apps/web/portfolio/dist/`**. The root of the upload must contain `index.html`
beside `assets/`. Never upload the repository, the private `apps/web/dist/`, or `output/`.

Alternatively, on an existing **separate** HTTPS static sandbox with SSH access, replace
the example host and document root below. Run only when ready to publish. The non-recursive
`mkdir` fails if the destination already exists. Use a new directory name for each release.

```powershell
npm run test:portfolio
if ($LASTEXITCODE) { throw "Portfolio validation failed" }
$target = "publisher@demo.example.org"
$dest = "/srv/www/demo/task-garden-v1"
ssh $target "mkdir '$dest'"
if ($LASTEXITCODE) { throw "Need a new, empty destination" }
scp -r apps/web/portfolio/dist/index.html apps/web/portfolio/dist/assets "${target}:$dest/"
if ($LASTEXITCODE) { throw "Upload failed" }
```

If `/srv/www/demo` is the sandbox document root, visit `https://demo.example.org/task-garden-v1/`
with the trailing slash. Assets use relative paths. Check a clean browser's Network panel
for only same-site static files, complete the script below on desktop and a phone, then
decide whether to link it from a portfolio. To roll back, point the link at the last
verified version. No production deployment, pipeline, DNS or existing site change is included.

## Architecture and trade-offs

**Private.** React/Vite calls FastAPI. Typed notes or local whisper.cpp transcripts become
raw entries. The Python provider registry selects an implementation of the extraction
protocol. Ollama returns candidate data, validated by Pydantic and normalized by a service.
Repositories keep batches, candidates and approved tasks separate in SQLite. Confirmation
is an explicit operation, not a tool handed to the model. Deterministic code handles
recommendations, garden progression and weekly/monthly/yearly metrics. A separate optional
provider writes a reflection from a bounded summary, not unrestricted task history.
Live inference depends on installed local models and their runtime; schema validation
does not guarantee a faithful interpretation. Attachments in the composer are draft-only.
Hosted auth and single-user sync are rehearsal foundations, not a public service.

**Boundary.** See [the two-method port](../apps/web/src/lib/inference.ts),
[private composition](../apps/web/src/components/layout/AppShell.tsx) and
[recording adapter](../apps/web/portfolio/replay.ts). A port is the shape a caller needs,
not a particular server. Given a saved source ID, `extractEntry` returns suggestions.
Given a recap period ID, `generateRecapNarrative` returns text. The private client satisfies
the interface with richer API results, including IDs for confirmation. The public adapter
recognizes only fictional IDs and returns a validated projection of the recordings.
Unknown keys fail rather than reaching a network. Separate composition roots choose the
implementation; a visitor cannot switch the static bundle into live mode.

**Public.** A focused React workspace shares these types and garden glyphs, not the private
shell, API code or database. It opens directly at review. Selection and edits are visitor
state, not updates to the original recording. Confirmation creates an in-memory checklist.
Its three visual stages use fraction completed, not the private XP/decay simulation.
No real-time audio, free-form inference, sync or durable storage is offered. Switching
examples preserves checklist edits; reset or reload clears them. The recap is a fixed,
independent fictional week, not a summary of these clicks. This buys reproducibility,
privacy and zero inference cost at the expense of open-ended use. It demonstrates the
interaction, not latency, model quality across inputs or backend integration.

## Re-recording (optional, private workstation only)

The checked-in [recordings](../apps/web/portfolio/recordings.json) contain real, normalized
responses, not simulated completions. The fictional scripts and weekly snapshot are
hand-authored. The voice is synthesized by Windows, transcribed through whisper.cpp base.en,
then passed to Gemma. The weekly snapshot goes through the app's compact summary builder.
This is not a recording of anyone's microphone, a private activity log, or an evaluation set.

Requires the private Python venv, Windows PowerShell with System.Speech, local Ollama
with `gemma3:4b`, `tools/whisper.cpp/bin/Release/whisper-cli.exe` and
`data/models/whisper/ggml-base.en.bin`. From the root:

```powershell
Push-Location apps/api
try { .\.venv\Scripts\python.exe -m scripts.record_portfolio } finally { Pop-Location }
if ($LASTEXITCODE) { throw "Recording failed; do not promote old output" }
Get-Content output/portfolio-recordings.json
git diff --no-index -- apps/web/portfolio/recordings.json output/portfolio-recordings.json
```

The recorder uses the fixed loopback address only, no app settings, remote fallback,
private database or user input. Its temporary speech files are not published. It keeps
only selected fields, not provider metadata or logs. The diff command returns 1 for
differences. Manually verify names, quantities, citations, counts, percentage units,
provenance and reflection claims. A new model may fix the mistake; never fake one.
Adjust the teaching hint and test expectations if the example changes. Only after review:

```powershell
Copy-Item output/portfolio-recordings.json apps/web/portfolio/recordings.json
npm run test:portfolio
```

## 60-second walkthrough

| Time | Show and say |
| --- | --- |
| 0-10s | Open Launch note. "I built Task Garden to turn scattered notes into a plan I control. These are prerecorded outputs from my local models using fictional data." |
| 10-20s | Point to the three suggestions. Uncheck the email. "The model separates actions and estimates effort. I decide what becomes a task." |
| 20-35s | Switch to Voice memo. Edit the first task. "Whisper heard the correction: fifteen, not fifty. Gemma missed the quantity and quoted the old number. I can check the source and change the title to Order 15 paper bags." |
| 35-45s | Add the two tasks and complete them. "Approval and completion are separate. My actions grow the garden, not the model's guesses." |
| 45-55s | Switch to Weekly recap; reveal the reflection. "This is a separate example week. Code owns the numbers. The model gets a compact snapshot and writes a reflection." |
| 55-60s | Open How it works. "The live app runs locally. This demo needs no backend or inference service." |

## Portfolio copy

**LinkedIn**

What happens when a voice note says "fifty ... actually, fifteen"? I built Task Garden,
a local-first planner that turns speech and notes into editable tasks. One of my favorite
demo moments is a real model miss: the transcript captures the correction, but the
suggestion drops it. You can inspect the source, fix the task and watch the garden grow
as you finish work. The private app uses React, FastAPI, SQLite, whisper.cpp and Ollama.
The public experience replays three fictional examples without exposing my machine or
charging for inference.

**Resume**

- Built a local-first React/TypeScript and FastAPI planner with whisper.cpp transcription,
  schema-validated Ollama suggestions and explicit approval; shipped a separate static
  replay build tested offline across four viewport widths.

## Interview practice

1. How do you keep a well-formed but incorrect model response from silently becoming a task?
   Distinguish schema checks, source evidence, candidate storage and human confirmation.
2. Why use two builds rather than a runtime provider flag? Discuss dependency graphs,
   embedded client configuration, network isolation, and the possibility of demo drift.
3. What would you measure before changing models? Discuss task-level precision and recall,
   correction handling, numeric and date fidelity, validation failures and latency on a
   held-out fictional corpus. Three curated recordings do not prove general accuracy.

**Small exercise:** add an "Original suggestion" line to the expanded editor only when
the title differs from the recorded title. Keep the original immutable and separate from
the draft. Prove that editing, reverting and resetting never change the recording.
No provider or backend changes should be needed.

**Explain independently:** trace a note through transcription, extraction, validation,
approval and completion. Show which layer owns the original, which owns the editable
draft, and which computes metrics. Explain why replay is not inference, how the demo
is isolated, what the offline checks demonstrate, and what they cannot establish.
