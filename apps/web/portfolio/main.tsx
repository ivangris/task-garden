import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  AudioLines, BookOpen, Check, CircleHelp, Download, FileText, Inbox, RotateCcw, Sparkles, Sprout, X,
} from "lucide-react";
import type { InferenceProvider, Suggestion } from "../src/lib/inference";
import { efforts, examples, priorities, provenance, replay } from "./replay";
import { progress, type Task } from "./progress";
import { Oasis } from "./Oasis";
import logo from "./sprout.svg";
import "./style.css";

const download = "https://github.com/ivangris/task-garden/releases/download/v0.1.0-beta.1/Task-Garden-Windows-x64.zip";
const guide = "https://github.com/ivangris/task-garden/blob/main/README.md";
const steps = ["Capture", "Review", "Inbox", "Garden", "Setup"] as const;
type Step = (typeof steps)[number];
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
    <p>You can add tasks without AI. To get suggestions from your own notes, connect the Windows app to a model on your PC.</p>
    <ol className="setup">
      <li><DownloadApp /><p>Extract the ZIP, then open <strong>Task Garden.exe</strong> and choose <strong>Connect Ollama</strong>.</p></li>
      <li><a href="https://ollama.com/download/windows" target="_blank" rel="noreferrer">Install Ollama for Windows</a>
        <p>Open Ollama. If you need a model, run this in PowerShell to download Gemma:</p>
        <code>ollama pull gemma3:4b</code></li>
      <li><strong>Choose your model in Task Garden.</strong>
        <p>Click <strong>Refresh models</strong>, pick a local chat model and click <strong>Test model</strong>.
          When it passes, choose <strong>Save and open Capture</strong> to try your own note.</p></li>
    </ol>
    <a href={guide} target="_blank" rel="noreferrer"><BookOpen />Read the illustrated guide for AI and voice notes</a>
  </>;
}

function SetupHelp() {
  const ref = useRef<HTMLDialogElement>(null);
  return <>
    <button className="quiet setup-help" onClick={() => ref.current?.showModal()}><BookOpen />How to connect Ollama</button>
    <dialog ref={ref} aria-labelledby="setup-heading">
      <div className="line">
        <h2 id="setup-heading">Use your own model</h2>
        <button className="icon" aria-label="Close setup" onClick={() => ref.current?.close()}><X /></button>
      </div>
      <SetupInstructions />
    </dialog>
  </>;
}

function Welcome({ start }: { start: () => void }) {
  return <main className="welcome">
    <div className="intro">
      <Brand />
      <div className="pitch">
        <h1>Your garden grows <em>as you work.</em></h1>
        <p>Turn a voice note into a checklist for the night market. When you finish your first errand, you’ll see water return to a dry desert spring.</p>
        <button className="primary" onClick={start}><Sprout />Walk through the demo</button>
        <p className="disclosure">We recorded the AI responses in advance so you can try the demo without installing anything.</p>
      </div>
      <div className="get-app">
        <DownloadApp />
        <SetupHelp />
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
          The examples are fictional. Your edits stay in this tab until reset or reload.</p>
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
      <div className="row">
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
          <small>The model picked out “{item.source_excerpt}” from your note.</small>
        </div>
      </details>
    </li>
  );
}

function Note({ sample }: { sample: Sample }) {
  return <div className="source">
    <div className="note-title">{sample === "voice"
      ? <><AudioLines />Night market transcript</> : <><FileText />Field guide launch note</>}</div>
    <p>{examples[sample]}</p>
  </div>;
}

function ProgressHeader({ step }: { step: Step }) {
  const index = steps.indexOf(step);
  return <div className="stepper">
    <span>Step {index + 1} of {steps.length}</span>
    <ol aria-label="Walkthrough progress">
      {steps.map((name, i) => <li key={name} aria-current={i === index ? "step" : undefined}
        className={i < index ? "passed" : ""}>{i < index && <Check aria-hidden="true" />}{name}</li>)}
    </ol>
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

function Walkthrough({ inference, reset }: { inference: InferenceProvider; reset: () => void }) {
  const [step, go] = useState<Step | "Recap">("Capture");
  const [sample, setSample] = useState<Sample>("voice");
  const [noteAdded, setNoteAdded] = useState(false);
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [reflection, reveal] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const selected = drafts.filter(item => item.selected);
  const garden = progress(tasks);
  const voice = sample === "voice";

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [step]);

  async function extract() {
    if (!drafts.length) {
      const { candidates } = await inference.extractEntry(sample);
      setDrafts(candidates.map(item => ({ ...item, selected: true })));
    }
    go("Review");
  }

  function approve() {
    const added = selected.map(({ selected, ...item }) => ({ ...item, title: item.title.trim(), done: false }));
    setTasks([...tasks, ...added]);
    if (!voice) setNoteAdded(true);
    setDrafts([]);
    go("Inbox");
  }

  const title = {
    Capture: voice ? "What do you need for the market?" : "What’s left before launch?",
    Review: "Which tasks belong in your inbox?",
    Inbox: "What have you finished?",
    Garden: "Your garden at Sunstone Spring",
    Recap: "What happened this week?",
    Setup: "Try it with your own notes",
  }[step];

  return <>
    <header>
      <Brand />
      {step !== "Setup" && <SetupHelp />}
      <button className="quiet" onClick={reset}><RotateCcw />Restart demo</button>
    </header>
    <main className={step === "Garden" ? "tour full" : "tour"}>
      <article>
        {step !== "Recap" && <ProgressHeader step={step} />}
        <h1 ref={heading} tabIndex={-1}>{title}</h1>
        {step === "Capture" && <>
          <p>{voice
            ? "Imagine you’re getting a stall ready for tonight. You recorded this note on the way to the market."
            : "This time you typed a note about a field guide you’re publishing. Your earlier tasks are still in your inbox."}</p>
          <Note sample={sample} />
          <p>{drafts.length
            ? "Your edits are still here. Return to review when you’re ready."
            : "Select Extract tasks to see what the model suggests. You’ll get to check each suggestion before it goes into your inbox."}</p>
          <div className="actions">
            <button className="primary" onClick={extract}><Sparkles />{drafts.length ? "Return to review" : "Extract tasks"}</button>
            {!voice && <button className="quiet" onClick={() => go("Garden")}>Back to garden</button>}
          </div>
        </>}
        {step === "Review" && <>
          <Note sample={sample} />
          <p>{voice
            ? "How many bags did you settle on? Check the transcript and edit the first title to include the right quantity."
            : "The map matters most. Open the priority under a title to adjust it, or edit the title directly."}</p>
          <ul className="suggestions">{drafts.map((item, index) => <ReviewRow key={index} item={item} index={index}
            change={draft => setDrafts(drafts.map((row, i) => i === index ? draft : row))} />)}</ul>
          <p>{selected.length ? "Reject anything you don’t need. Select Add Tasks to put the rest in your inbox."
            : "Choose Keep on at least one suggestion to add it to your inbox."}</p>
          <div className="actions">
            <button className="primary" disabled={!selected.length || selected.some(item => !item.title.trim())} onClick={approve}>
              <Inbox />Add Tasks
            </button>
            <button className="quiet" onClick={() => go("Capture")}>Back to note</button>
          </div>
        </>}
        {step === "Inbox" && <>
          <p>Check off an errand as if you’d just finished it. Each completed task earns points that help restore the spring.</p>
          <ul className="tasks">{tasks.map((task, index) => (
            <li key={index}>
              <label className="select-task">
                <input type="checkbox" checked={task.done}
                  onChange={() => setTasks(tasks.map((row, i) => i === index ? { ...row, done: !row.done } : row))} />
                <span className="task-name">{task.title}</span>
              </label>
            </li>
          ))}</ul>
          <p role="status">{garden.done
            ? "You’ve earned " + garden.xp + " XP. Open your garden to see what’s growing, or uncheck a task to reopen it."
            : "Your garden starts dry. Finish a task to bring back the first pool of water."}</p>
          <button className="primary" disabled={!garden.done} onClick={() => go("Garden")}><Sprout />View garden</button>
        </>}
        {step === "Garden" && <>
          <p>{garden.stage === "recovering"
            ? "Water has returned to the basin. As you finish more tasks, new plants will take root along the bank."
            : garden.stage === "healthy" ? "Plants are spreading along the bank. More work will help the spring bloom."
            : "The spring is in bloom. There’s still room for more plants to grow."}</p>
          <div className="actions">
            <button className="primary" onClick={() => go("Setup")}>Set up my own garden</button>
            <button className="quiet" onClick={() => go("Inbox")}>Back to Inbox</button>
          </div>
        </>}
        {step === "Recap" && <>
          <p>Here’s a separate example from a week spent preparing the field guide. Read the totals, then see how the model sums up the week.</p>
          <WeeklyPanel text={reflection} onReveal={async () => {
            const result = await inference.generateRecapNarrative("week");
            reveal(result.narrative_text ?? "");
          }} />
          <button className="quiet" onClick={() => go("Garden")}>Back to garden</button>
        </>}
        {step === "Setup" && <>
          <SetupInstructions />
          <button className="quiet" onClick={() => go("Garden")}>Back to garden</button>
        </>}
      </article>
      <Oasis stage={garden.stage} restored={garden.restored} progress={step === "Garden" ? garden : undefined} />
    </main>
    <footer>
      <Architecture />
      {step === "Garden" && <>
        {!noteAdded && <button className="quiet" onClick={() => {
          setSample("note");
          go("Capture");
        }}><FileText />Try a typed note</button>}
        <button className="quiet" onClick={() => go("Recap")}><BookOpen />Explore a weekly recap</button>
      </>}
      {step !== "Setup" && <DownloadApp />}
    </footer>
  </>;
}

function Portfolio() {
  const [started, start] = useState(false);
  return started ? <Walkthrough inference={replay} reset={() => start(false)} />
    : <Welcome start={() => start(true)} />;
}

createRoot(document.getElementById("root")!).render(<Portfolio />);
