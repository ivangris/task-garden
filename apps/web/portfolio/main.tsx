import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  AudioLines, BookOpen, CircleHelp, Download, FileText, Inbox, RotateCcw, Sparkles, Sprout, X,
} from "lucide-react";
import type { InferenceProvider, Suggestion } from "../src/lib/inference";
import { efforts, examples, priorities, provenance, replay } from "./replay";
import { progress, type Task } from "./progress";
import { Oasis } from "./Oasis";
import { TourHint } from "../src/components/ui/TourHint";
import { PersonalNote } from "./PersonalNote";
import logo from "./sprout.svg";
import "./style.css";

const download = "https://github.com/ivangris/task-garden/releases/download/v0.1.0-beta.2/Task-Garden-Windows-x64.zip";
const modelGuide = "https://github.com/ivangris/task-garden/blob/main/README.md#choosing-a-local-model";
const guide = "https://github.com/ivangris/task-garden/blob/main/README.md";
type Sample = "voice" | "note";
type Draft = Suggestion & { selected: boolean };

function Brand() {
  return <div className="brand"><img src={logo} alt="" />Task Garden</div>;
}

function DownloadApp() {
  return <a className="download" href={download}><Download />Download for Windows</a>;
}

function SetupInstructions() {
  return <>
    <p>You can use the Windows app without AI. For suggestions, Ollama runs the model you choose on your PC. That’s separate from this demo’s browser AI.</p>
    <ol className="setup">
      <li><DownloadApp /><p>Extract the ZIP, then open <strong>Task Garden.exe</strong> and choose <strong>Connect Ollama</strong>.</p></li>
      <li><a href="https://ollama.com/download/windows" target="_blank" rel="noreferrer">Install Ollama for Windows</a>
        <p>Open Ollama. You can use a compatible chat model you already have or pick one in the setup guide. Here’s one example for PowerShell:</p>
        <code>ollama pull gemma3:4b</code></li>
      <li><strong>Choose your model in Task Garden.</strong>
        <p>Click <strong>Refresh models</strong>, pick a local chat model and click <strong>Test model</strong>.
          When it passes, choose <strong>Save and open Capture</strong> to try your own note.</p></li>
    </ol>
    <a href={modelGuide} target="_blank" rel="noreferrer"><BookOpen />Compare local models for your PC</a>
    <a href={guide} target="_blank" rel="noreferrer"><BookOpen />Read the illustrated guide for AI and voice notes</a>
  </>;
}

function SetupHelp({ onOpen }: { onOpen?: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  return <>
    <button className="quiet setup-help" onClick={() => { onOpen?.(); ref.current?.showModal(); }}><BookOpen />How to connect Ollama</button>
    <dialog ref={ref} aria-labelledby="setup-heading">
      <div className="line">
        <h2 id="setup-heading">Use your own model</h2>
        <button className="icon" aria-label="Close setup" onClick={() => ref.current?.close()}><X /></button>
      </div>
      <SetupInstructions />
    </dialog>
  </>;
}

function Welcome({ start }: { start: (mode: "tour" | "personal") => void }) {
  return <main className="welcome">
    <div className="intro">
      <Brand />
      <div className="pitch">
        <h1>Your garden grows <em>as you work.</em></h1>
        <p>Turn a voice note into a list of errands. Check off your first task and watch the water return to a desert spring.</p>
        <div className="actions">
          <button className="primary" onClick={() => start("tour")}><Sprout />Walk through the demo</button>
          <button className="quiet" onClick={() => start("personal")}>Try your own note</button>
        </div>
        <p className="disclosure">The tour uses recorded AI suggestions. Your own notes stay in this browser.</p>
      </div>
      <div className="get-app">
        <DownloadApp />
        <SetupHelp />
        <small>The full app runs on Windows x64. There’s no mobile app yet.</small>
      </div>
    </div>
    <Oasis stage="lush" restored />
  </main>;
}

function Architecture() {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button className="quiet" onClick={() => ref.current?.showModal()}><CircleHelp />How it works</button>
      <dialog ref={ref} aria-labelledby="architecture">
        <div className="line">
          <h2 id="architecture">How Task Garden works</h2>
          <button className="icon" aria-label="Close explanation" onClick={() => ref.current?.close()}><X /></button>
        </div>
        <h3>In the Windows app</h3>
        <p>React sends a note to FastAPI. For speech, local whisper.cpp makes a transcript first.
          Ollama suggests structured tasks. Python validates the response and stores suggestions
          separately from approved tasks in SQLite.</p>
        <h3>In this walkthrough</h3>
        <p>The same two inference operations read prerecorded responses from this page instead
          of calling a server. The voice memo used a synthetic voice and {provenance.transcriber}.
          Your edits stay in this tab until reset or reload.</p>
        <h3>When you write your own note</h3>
        <p>Make checklist uses simple text rules. On supported devices, you can choose the browser’s local English speech recognizer or built-in language model. The browser may download them first. The page doesn’t send notes or audio to a server.</p>
        <h3>What the model doesn’t decide</h3>
        <p>You approve tasks. Code awards progress. The demo counts today’s completed tasks using the Windows app’s effort and priority values.
          In the full app, streaks and overdue work also matter. The recap uses
          a separate sample week, not your clicks.</p>
        <details>
          <summary>Recording details</summary>
          <p>Ollama · {provenance.model}<br />Schema {provenance.schema}<br />
            {provenance.extraction}<br />{provenance.narrative}</p>
          <p>Fictional voice script: “{provenance.script}”</p>
        </details>
      </dialog>
    </>
  );
}

function ReviewRow({ item, index, change }: {
  item: Draft; index: number; change: (draft: Draft) => void;
}) {
  return (
    <li className={item.selected ? "" : "skipped"}>
      <div className="row" data-guide-row>
        <input aria-label={"Task title " + (index + 1)} type="text" value={item.title} maxLength={255}
          disabled={!item.selected} aria-invalid={item.selected && !item.title.trim()}
          onChange={event => change({ ...item, title: event.target.value })} />
        <div className="decision" role="group" aria-label={"Suggestion " + (index + 1)}>
          <button aria-pressed={item.selected} onClick={() => change({ ...item, selected: true })}>Keep</button>
          <button aria-pressed={!item.selected} onClick={() => change({ ...item, selected: false })}>Reject</button>
        </div>
      </div>
      {item.selected && !item.title.trim() && <small>Enter a title or reject this suggestion.</small>}
      <details>
        <summary>{item.priority} priority, {item.effort} effort</summary>
        <div className="editor">
          <label>Priority
            <select value={item.priority} onChange={event => change({ ...item, priority: event.target.value as Draft["priority"] })}>
              {priorities.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
          <label>Effort
            <select value={item.effort} onChange={event => change({ ...item, effort: event.target.value as Draft["effort"] })}>
              {efforts.map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
          {item.source_excerpt && <small>The model picked out “{item.source_excerpt}” from your note.</small>}
        </div>
      </details>
    </li>
  );
}

function Note({ sample }: { sample: Sample }) {
  return <div className="source">
    <div className="note-title">{sample === "voice"
      ? <><AudioLines />Tomorrow’s errands</> : <><FileText />Field guide launch note</>}</div>
    <p>{examples[sample].replace(/\s+/g, " ")}</p>
  </div>;
}

function WeeklyPanel({ text, onReveal }: { text: string; onReveal: () => void }) {
  const { period_label, headline_metrics: metrics, representative_task_titles } = examples.week;
  return (
    <>
      <div className="source">
        <div className="eyebrow">{period_label}</div>
        <p>Biggest win: {representative_task_titles[0]}</p>
        <dl>
          <div><dt>Completed</dt><dd>{metrics.total_tasks_completed}</dd></div>
          <div><dt>Active days</dt><dd>{metrics.active_days}</dd></div>
          <div><dt>Garden XP</dt><dd>+{metrics.xp_gained}</dd></div>
        </dl>
      </div>
      <h2><Sparkles />Weekly reflection</h2>
      {text ? <p role="status">{text}</p> : <>
        <button className="primary" onClick={onReveal}>Read the reflection</button>
      </>}
      <details>
        <summary>See the model input</summary>
        <pre>{JSON.stringify(examples.week, null, 2)}</pre>
      </details>
    </>
  );
}

type Page = "Capture" | "Inbox" | "Garden" | "Recap";
type Source = Sample | "personal";
const pages: Page[] = ["Capture", "Inbox", "Garden", "Recap"];
const tips = [
  [".source", "Here’s a voice note about tomorrow’s errands. Notice how the speaker changes the number of bananas."],
  [".extract", "Choose Extract tasks to see what the model picked out. Nothing goes into your Inbox yet."],
  ['[aria-label="Task title 2"]', <>The model missed the quantity. Try “Buy six bananas”. In the Windows app, you can{" "}
    <a href={modelGuide} target="_blank" rel="noreferrer">choose a different model</a> or work without AI.</>],
  [".approve", "Choose Add Tasks to put just the suggestions you kept in your Inbox."],
  [".select-task", "Imagine you’ve finished this errand. Check it off to bring water back to the spring."],
  [".view-garden", "Open your garden to see what changed. You can reopen a task by unchecking it."],
  [".garden-stats", "These numbers reflect what you’ve finished. More plants will grow as you complete more tasks."],
  ["header .setup-help", "On a Windows PC, this guide shows how to choose a model. There’s no mobile app yet. To try your own note here, open Capture."],
] as const;

function Workspace({ inference, reset, guided }: { inference: InferenceProvider; reset: () => void; guided: boolean }) {
  const [page, setPage] = useState<Page>("Capture");
  const [tip, setTip] = useState(guided ? 0 : -1);
  const [source, setSource] = useState<Source>(guided ? "voice" : "personal");
  const [note, setNote] = useState("");
  const [used, setUsed] = useState<Sample[]>([]);
  const [review, setReview] = useState(false);
  const [drafts, setDrafts] = useState<Partial<Record<Source, Draft[]>>>({});
  const [tasks, setTasks] = useState<Task[]>([]);
  const [reflection, reveal] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const rows = drafts[source] ?? [];
  const selected = rows.filter(item => item.selected);
  const garden = progress(tasks);
  const reviewing = page === "Capture" && review;
  const title = reviewing ? "Suggested tasks" : page === "Garden" ? "Sunstone Spring"
    : page === "Recap" ? "A sample week" : page === "Capture" ? "What’s on your mind?" : "Inbox";
  const stopTour = () => setTip(-1);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    if (tip < 0) window.scrollTo(0, 0);
  }, [title]);

  function navigate(destination: Page) {
    if (destination === page) return;
    setPage(destination);
    setTip(destination === "Garden" && tip === 5 ? 6 : -1);
  }

  function showSuggestions(items: Suggestion[]) {
    setDrafts({ ...drafts, [source]: items.map(item => ({ ...item, selected: true })) });
    setReview(true);
    if (tip >= 0) setTip(2);
  }

  function approve() {
    const added = selected.map(({ selected, ...item }) => ({ ...item, title: item.title.trim(), done: false }));
    setTasks([...added, ...tasks]);
    setDrafts({ ...drafts, [source]: undefined });
    if (source !== "personal") setUsed([...used, source]);
    else setNote("");
    setSource("personal");
    setReview(false);
    setPage("Inbox");
    if (tip >= 0) setTip(4);
  }

  return <>
    <header>
      <Brand />
      <nav aria-label="Workspace">
        {pages.map(name => <button key={name} aria-current={page === name ? "page" : undefined}
          onClick={() => navigate(name)}>{name}{name === "Inbox" && tasks.length > 0 && <span>{tasks.length - garden.done}</span>}</button>)}
      </nav>
      <SetupHelp onOpen={stopTour} />
      <button className="quiet restart" aria-label="Restart demo" title="Restart demo" onClick={reset}><RotateCcw />Restart demo</button>
    </header>
    <main className={page === "Garden" ? "tour full" : "tour"}>
      <article>
        <h1 ref={heading} tabIndex={-1}>{title}</h1>
        {page === "Capture" && !review && <>
          <div className="actions sources">
            {(["personal", "voice", "note"] as const).map(key => key !== "personal" && used.includes(key) ? null :
              <button key={key} aria-pressed={source === key} onClick={() => {
                if (key !== source) { stopTour(); setSource(key); }
              }}>{key === "voice" ? <><AudioLines />Errands</> : key === "note" ? <><FileText />Book launch</> : "My note"}</button>)}
          </div>
          {source === "personal" ? <PersonalNote value={note} change={text => {
            setNote(text);
            setDrafts(current => ({ ...current, personal: undefined }));
          }} review={showSuggestions} hasDrafts={!!rows.length} resume={() => setReview(true)} /> : <>
            <Note sample={source} />
            <button className="primary extract" onClick={async () => {
              if (rows.length) { setReview(true); if (tip >= 0) setTip(3); }
              else showSuggestions((await inference.extractEntry(source)).candidates);
            }}><Sparkles />{rows.length ? "Return to review" : "Extract tasks"}</button>
            <small>The example uses a response recorded with Ollama.</small>
          </>}
        </>}
        {reviewing && <>
          {source === "personal" ? <details className="source"><summary>Your note</summary><p>{note}</p></details>
            : <Note sample={source} />}
          <ul className="suggestions">{rows.map((item, index) => <ReviewRow key={index} item={item} index={index}
            change={draft => {
              setDrafts({ ...drafts, [source]: rows.map((row, i) => i === index ? draft : row) });
              if (tip === 2 && !draft.selected && index === 1) setTip(3);
            }} />)}</ul>
          {!selected.length && <small>Keep at least one suggestion to add it to your Inbox.</small>}
          <div className="actions" data-guide-row>
            <button className="primary approve" disabled={!selected.length || selected.some(item => !item.title.trim())} onClick={approve}>
              <Inbox />Add Tasks
            </button>
            <button className="quiet" onClick={() => { setReview(false); if (tip >= 0) setTip(1); }}>Back to note</button>
          </div>
        </>}
        {page === "Inbox" && <>
          {!tasks.length && <p>You haven’t added any tasks yet.</p>}
          <ul className="tasks">{tasks.map((task, index) => (
            <li key={index}>
              <label className="select-task">
                <input type="checkbox" checked={task.done} onChange={() => {
                  setTasks(tasks.map((row, i) => i === index ? { ...row, done: !row.done } : row));
                  if (tip >= 0) setTip(task.done && garden.done === 1 ? 4 : 5);
                }} />
                <span className="task-name">{task.title}</span>
              </label>
            </li>
          ))}</ul>
          {!!tasks.length && <p role="status">{garden.done
            ? garden.done + " of " + tasks.length + " completed · " + garden.xp + " XP"
            : "Your spring will start to fill when you finish a task."}</p>}
          <div className="actions">
            <button className="primary view-garden" onClick={() => navigate("Garden")}><Sprout />View garden</button>
            <button className="quiet" onClick={() => navigate("Capture")}>{review ? "Return to review" : "New note"}</button>
          </div>
        </>}
        {page === "Garden" && <>
          <p>{!garden.done ? "The basin is dry. Complete a task to bring back the water."
            : garden.stage === "recovering" ? "Water has returned to the basin. New plants will take root along the bank."
            : garden.stage === "healthy" ? "Plants are spreading along the bank." : "The spring is in bloom."}</p>
          <div className="actions">
            <button className="quiet" onClick={() => navigate("Inbox")}>Back to Inbox</button>
            <button className="primary" onClick={() => navigate("Capture")}>{review ? "Return to review" : "Try your own note"}</button>
          </div>
        </>}
        {page === "Recap" && <>
          <p>This example comes from a week spent preparing a field guide, not your Inbox.</p>
          <WeeklyPanel text={reflection} onReveal={async () => {
            const result = await inference.generateRecapNarrative("week");
            reveal(result.narrative_text ?? "");
          }} />
        </>}
      </article>
      <Oasis stage={garden.stage} restored={garden.restored} progress={page === "Garden" ? garden : undefined} />
    </main>
    <footer>
      <Architecture />
      {tip < 0 && !used.includes("voice") && <button className="quiet" onClick={() => {
        setSource("voice"); setReview(false); setPage("Capture"); setTip(0);
      }}>Take the tour</button>}
      <DownloadApp />
    </footer>
    {tip >= 0 && <TourHint target={tips[tip][0]} message={tips[tip][1]} step={tip + 1} total={tips.length}
      dismiss={stopTour} next={[0, 2, 6].includes(tip) ? () => setTip(tip + 1) : undefined} />}
  </>;
}

function Portfolio() {
  const [mode, start] = useState<"tour" | "personal" | null>(null);
  return mode ? <Workspace inference={replay} guided={mode === "tour"} reset={() => start(null)} />
    : <Welcome start={start} />;
}

createRoot(document.getElementById("root")!).render(<Portfolio />);
