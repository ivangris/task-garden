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
It rejects private web runtime imports except the shared tour hint, Sunstone painting manifest, CSS and ambient animation component. The audit matches the four emitted paintings byte-for-byte to their source and allows only the GitHub guide, Windows ZIP and Ollama for Windows links. The HTML disallows
connections via `connect-src 'none'`. The output audit checks filenames, URL strings,
client/storage code, private addresses, obvious credentials, paths and debug artifacts.
These checks are guardrails, not proof of anonymity. **Read every new fixture before release.**
Only publish the reviewed output. Do not add third-party scripts or use a host that injects
analytics. Browser requests for the static page itself still reach the hosting service.

## Static publication

Serve the static build over HTTPS. No API, redirects to the
private app, SPA fallback, server-side secrets or environment variables are required.
For a static host with a directory uploader, run the checks above and upload **only the
contents of `apps/web/portfolio/dist/`**. The root of the upload must contain `index.html`
beside `assets/`. Never upload the repository, the private `apps/web/dist/`, or `output/`.

For [the live walkthrough](https://task-garden-sunstone.glovedyarrow8.chatgpt.site/), keep an isolated ChatGPT Sites checkout and replace
its dist directory with the tested output. Keep the Site public and verify access after publishing
with `node apps/web/scripts/test-portfolio.mjs --live` from the repo root. This opens clean
desktop and phone-sized Chromium sessions with no sign-in or storage. It exercises the full
tour, including the optional recap, edits, second note and setup instructions. The live test
reports a blocked host-injected Cloudflare challenge separately from app errors; do not enable
inline scripts to silence it. Roll back to the previous verified version if needed.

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

**Public.** A focused React workspace shares these types and the painted Sunstone landscapes and animation, not the private
shell, API code or database. The walkthrough starts with a sample transcript. Selection and edits are visitor
state, not updates to the original recording. Confirmation creates an in-memory checklist.
Garden progress uses the [recorded reward and stage tables](../apps/web/portfolio/growth.json)
for a single day without deadlines. The browser sums only completed tasks, so reopening a task
removes its award. No preview buttons change progress. The [exporter](../apps/api/scripts/record_garden.py)
uses the backend garden functions, not personal data. After a rule change, run
`.venv\Scripts\python.exe -m scripts.record_garden` from `apps/api`, review the output against
the fixture and update the JSON. The garden suite checks parity and the two-errand example.
The optional **Try your own note** path runs independently of the recordings. The
[browser adapter](../apps/web/portfolio/browser-provider.ts) offers three distinct operations:

- **Make checklist** uses simple text splitting, not inference. Both extraction paths produce
  up to 20 editable titles and use the same validation and approval flow.
- **Use browser AI** requests English text from the [built-in Prompt API](https://developer.chrome.com/docs/ai/prompt-api)
  only after a click. Eligible browsers may first need to download several GB. A failed
  or malformed result leaves the note in place; nothing falls back automatically.
- **Check dictation** queries [local speech availability](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/available_static).
  If offered, install the English pack, then choose **Dictate**. Only on-device speech
  recognition is allowed. Stop, correct the transcript, then choose either extraction path.

Browser-managed downloads are distinct from page requests. Both features depend on browser,
hardware, permissions and installed components. The page doesn't connect to your local API
or Ollama. Reset or reload clears the workspace, not downloaded browser components.
The recap stays a separate recorded sample week. The installed source build shares the
tour component via **Capture → Show me around**, using your actual settings and notes.

The offline suite uses doubles for the optional native APIs. On a supported browser,
check the real download prompts, microphone permission denial, stop and retry, and an edited
transcript with a quantity correction. Check that switching pages stops listening and
that no suggestion appears in Inbox before approval.

### Native browser check (optional, Windows)

Run the local portfolio preview above, then run `node apps/web/scripts/check-native-browser.mjs --install` from the repository root in a second terminal. This uses installed Chrome, not the Playwright shell. It may download several GB into an isolated profile under `output/browser-qa`. Omit `--install` to test only installed components in that profile.

The check denies microphone permission and passes generated speech through an audio track to Chrome's real English recognizer. It checks for the words from the sample, runs the browser's own model and verifies that two suggestions go to Inbox only after approval. A missing engine is not a pass. The check does not install anything into visitors' browsers, test physical microphone permissions, or change the Windows app. Do not ship the test profile.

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
| 0-10s | Choose Walk through the demo and read the note about library books and groceries. |
| 10-20s | Select Extract tasks. Compare the missing quantity to the correction in the note. |
| 20-35s | Edit the second title to say Buy six bananas, then choose Add Tasks. Nothing enters Inbox until you approve it. |
| 35-45s | Check off both errands and choose View garden. The first errand restores water; both total 24 XP and 6% health. |
| 45-55s | Try the separate weekly recap or reopen an errand to see how the garden responds. |
| 55-60s | Choose How to connect Ollama to see how to run the Windows app with a local model. |

## Portfolio copy

**LinkedIn**

What happens when a voice note says "two bananas ... actually, make that six"? I built Task Garden,
a local-first planner that turns speech and notes into editable tasks. One of my favorite
demo moments is a real model miss: the transcript captures the correction, but the
suggestion drops it. You can inspect the source, fix the task and watch the garden grow
as you finish work. The private app uses React, FastAPI, SQLite, whisper.cpp and Ollama.
The public demo pairs recorded examples with an optional on-device model for visitors’ own notes.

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
