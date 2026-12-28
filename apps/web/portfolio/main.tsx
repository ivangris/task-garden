import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Download, Inbox, AudioLines, BookOpen, Check, ChevronDown, CircleHelp, FileText,
  Pencil, RotateCcw, Sparkles, Sprout, X,
} from "lucide-react";
import type { InferenceProvider, Suggestion } from "../src/lib/inference";
import { efforts, examples, priorities, provenance, replay } from "./replay";
import { sunstone } from "../src/features/garden/asset-manifest.json";
import { Oasis, stages } from "./Oasis";
import logo from "./sprout.svg";
import "./style.css";

const download = "https://github.com/ivangris/task-garden/releases/download/v0.1.0-beta.1/Task-Garden-Windows-x64.zip";
const guide = "https://github.com/ivangris/task-garden/blob/main/README.md";
const pages = [
  { name: "Capture", Icon: AudioLines }, { name: "Inbox", Icon: Inbox },
  { name: "Garden", Icon: Sprout }, { name: "Recaps", Icon: BookOpen },
] as const;
type Page = (typeof pages)[number]["name"];
const samples = [
  { id: "voice", label: "Voice memo", Icon: AudioLines },
  { id: "note", label: "Launch note", Icon: FileText },
] as const;
type Capture = (typeof samples)[number]["id"];
type Draft = Suggestion & { selected: boolean };
type Task = Suggestion & { done: boolean };
type Session = { drafts: Draft[]; tasks?: Task[] };
type Sessions = Partial<Record<Capture, Session>>;

function Brand() {
  return <div className="brand"><img src={logo} alt="" />Task Garden</div>;
}

function DownloadApp() {
  return <a className="download" href={download}><Download />Download for Windows</a>;
}

function Welcome({ start }: { start: () => void }) {
  return <main className="welcome">
    <div className="intro">
      <Brand />
      <div className="pitch">
        <h1>Small tasks.<br /><em>Big blooms.</em></h1>
        <p>Turn a rough note into tasks you control. Check them off to bring a desert spring back to life.</p>
        <button className="primary" onClick={start}><Sprout />Start walkthrough</button>
        <span className="disclosure">1 minute · Fictional notes · Prerecorded AI</span>
      </div>
      <div className="get-app">
        <DownloadApp />
        <a href={guide} target="_blank" rel="noreferrer">Setup guide</a>
      </div>
    </div>
    <Oasis index={3} />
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
        <h3>Private app</h3>
        <p>React sends a note to FastAPI. For speech, local whisper.cpp makes a transcript first.
          Ollama suggests structured tasks. Python validates the response and stores suggestions
          separately from approved tasks in SQLite.</p>
        <h3>Public demo</h3>
        <p>The same two inference operations read prerecorded responses from this page instead
          of calling a server. The voice memo used a synthetic voice and {provenance.transcriber}.
          Only fictional inputs are available. Your edits stay in this tab until reset or reload.</p>
        <h3>What the model doesn’t decide</h3>
        <p>You approve tasks. Code awards progress. This tour speeds up growth;
          the private app also weighs effort, priority, streaks and overdue work. The recap uses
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
  const [editing, setEditing] = useState(false);
  const title = useRef<HTMLInputElement>(null);
  const label = item.title || `Suggestion ${index + 1}`;
  return (
    <li className={item.selected ? "" : "skipped"}>
      <div className="row">
        <label className="select-task">
          <input type="checkbox" aria-label={`Include ${label}`} checked={item.selected}
            onChange={() => change({ ...item, selected: !item.selected })} />
          <span className="task-name">{label}</span>
        </label>
        <span className={`priority ${item.priority}`}>{item.priority}</span>
        <button className="icon" aria-label={`Edit ${label}`} aria-expanded={editing}
          onClick={() => {
            setEditing(!editing);
            if (!editing) requestAnimationFrame(() => title.current?.select());
          }}>
          {editing ? <ChevronDown /> : <Pencil />}
        </button>
      </div>
      {editing && <div className="editor">
        <label>Task title
          <input ref={title} value={item.title} maxLength={255}
            onChange={(event) => change({ ...item, title: event.target.value })} />
        </label>
        <label>Priority
          <select value={item.priority} onChange={(event) => change({ ...item, priority: event.target.value as Draft["priority"] })}>
            {priorities.map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        <label>Effort
          <select value={item.effort} onChange={(event) => change({ ...item, effort: event.target.value as Draft["effort"] })}>
            {efforts.map((value) => <option key={value}>{value}</option>)}
          </select>
        </label>
        <small>Source: “{item.source_excerpt}” · {item.energy} energy</small>
      </div>}
    </li>
  );
}

function WeeklyPanel({ text, onReveal }: { text: string; onReveal: () => void }) {
  const { period_label, headline_metrics: metrics, representative_task_titles } = examples.week;
  return (
    <>
      <div className="source">
        <div className="eyebrow">Sample week · {period_label}</div>
        <p>Biggest win: {representative_task_titles[0]}</p>
        <dl>
          <div><dt>Completed</dt><dd>{metrics.total_tasks_completed}</dd></div>
          <div><dt>Active days</dt><dd>{metrics.active_days}</dd></div>
          <div><dt>Garden XP</dt><dd>+{metrics.xp_gained}</dd></div>
        </dl>
      </div>
      <h2><Sparkles />Weekly reflection</h2>
      {text ? <p role="status">{text}</p> : <>
        <p className="hint">This reflection uses the sample week above, not your demo tasks.</p>
        <button className="primary" onClick={onReveal}>Reveal reflection</button>
      </>}
      <details>
        <summary>See the model input</summary>
        <pre>{JSON.stringify(examples.week, null, 2)}</pre>
      </details>
    </>
  );
}

function Walkthrough({ inference, reset }: { inference: InferenceProvider; reset: () => void }) {
  const [page, go] = useState<Page>("Capture");
  const [id, choose] = useState<Capture>("voice");
  const [sessions, setSessions] = useState<Sessions>({});
  const [preview, show] = useState<number>();
  const [reflection, reveal] = useState("");
  const session = sessions[id];
  const drafts = session?.drafts ?? [];
  const selected = drafts.filter(draft => draft.selected);
  const tasks = samples.flatMap(sample =>
    (sessions[sample.id]?.tasks ?? []).map((task, i) => ({ task, i, source: sample.id })));
  const done = tasks.filter(({ task }) => task.done).length;
  const growth = tasks.length ? Math.floor(3 * done / tasks.length) : 0;
  const stage = preview ?? growth;
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [page, id, !!session]);

  function navigate(next: Page) {
    show(undefined);
    go(next);
  }

  async function extract() {
    const { candidates } = await inference.extractEntry(id);
    setSessions(current => ({ ...current, [id]: {
      drafts: candidates.map(candidate => ({ ...candidate, selected: true })),
    } }));
  }

  function edit(index: number, draft: Draft) {
    setSessions({ ...sessions, [id]: { drafts: drafts.map((row, i) => index === i ? draft : row) } });
  }

  function approve() {
    const added = selected.map(({ selected, ...row }) => ({ ...row, title: row.title.trim(), done: false }));
    setSessions({ ...sessions, [id]: { drafts, tasks: added } });
    navigate("Inbox");
  }

  function toggle(source: Capture, index: number) {
    const current = sessions[source];
    if (!current?.tasks) return;
    const tasks = current.tasks.map((row, i) => index === i ? { ...row, done: !row.done } : row);
    setSessions({ ...sessions, [source]: { ...current, tasks } });
  }

  const garden = page === "Garden";
  const step = page === "Capture" ? (session ? 2 : 1) : page === "Inbox" ? 3 : 4;
  const title = page === "Capture"
    ? session?.tasks ? "Tasks added" : session ? "Review suggestions" : "Capture a thought"
    : page === "Inbox" ? "Your inbox" : garden ? "Sunstone Spring" : "Weekly recap";
  const other = id === "voice" ? "note" : "voice";
  return <>
    <header>
      <Brand />
      <nav aria-label="Explore Task Garden">
        {pages.map(({ name, Icon }) => <button key={name} aria-current={page === name ? "page" : undefined}
          onClick={() => navigate(name)}><Icon />{name}</button>)}
      </nav>
      <button className="quiet" onClick={reset}><RotateCcw />Reset demo</button>
    </header>
    <main className={garden ? "tour full" : "tour"}>
      <article>
        <div className="eyebrow">{page === "Recaps" ? "Sample week" : "Walkthrough · " + step + " of 4"}</div>
        <h1 ref={heading} tabIndex={-1}>{title}</h1>
        {page === "Capture" && <>
          <div className="sample-tabs" role="group" aria-label="Sample notes">
            {samples.map(({ id: key, Icon, label }) =>
              <button key={key} aria-pressed={key === id} onClick={() => choose(key)}><Icon />{label}</button>)}
          </div>
          <div className="source">
            <span className="eyebrow">{id === "voice" ? "Transcript · Night market" : "Typed note · Field guide"}</span>
            <p>{examples[id]}</p>
          </div>
          {session?.tasks ? <button className="primary" onClick={() => navigate("Inbox")}>Open Inbox</button> :
            !session ? <>
              <p>See what the model picks out. You choose what goes into your inbox.</p>
              <button className="primary" onClick={extract}><Sparkles />Extract tasks</button>
            </> : <>
              <p>Keep the tasks you want. Use the pencil to edit a suggestion.</p>
              <ul>{drafts.map((item, index) => <ReviewRow key={id + index}
                item={item} index={index} change={draft => edit(index, draft)} />)}</ul>
              {id === "voice" && drafts[0]?.selected && drafts[0].title === "Order paper bags" &&
                <aside>The model missed the corrected quantity.
                  <button onClick={() => edit(0, { ...drafts[0], title: "Order 15 paper bags" })}>Use 15 bags</button>
                </aside>}
              <button className="primary" onClick={approve}
                disabled={!selected.length || selected.some(item => !item.title.trim())}>
                <Check />Add {selected.length} {selected.length === 1 ? "task" : "tasks"}
              </button>
            </>}
        </>}
        {page === "Inbox" && (tasks.length ? <>
          <p role="status">{done} of {tasks.length} complete. {done === tasks.length
            ? "Your garden is in full bloom." : "Check off a task to see the spring change."}</p>
          <ul>{tasks.map(({ task, i, source }) => <li key={source + i}>
            <label className="select-task">
              <input type="checkbox" checked={task.done} onChange={() => toggle(source, i)} />
              <span className="task-name">{task.title}</span>
            </label>
          </li>)}</ul>
          <button className="primary" onClick={() => navigate("Garden")}><Sprout />View garden</button>
        </> : <>
          <p>Your inbox is empty. Review a sample note to add your first tasks.</p>
          <button className="primary" onClick={() => navigate("Capture")}>Open Capture</button>
        </>)}
        {garden && <div className="garden-caption">
          <p role="status">{preview !== undefined ? "Preview" : "Your garden"} · {sunstone[stages[stage]].label}</p>
          {preview !== undefined && <button onClick={() => show(undefined)}>Back to my garden</button>}
          {done < tasks.length ? <button className="primary" onClick={() => navigate("Inbox")}>Finish tasks</button> :
            !tasks.length ? <button className="primary" onClick={() => navigate("Capture")}>Start with a note</button> :
              <button className="primary" onClick={() => navigate("Recaps")}>Explore a sample week</button>}
        </div>}
        {page === "Recaps" && <>
          <WeeklyPanel text={reflection} onReveal={async () => {
            const result = await inference.generateRecapNarrative("week");
            reveal(result.narrative_text ?? "");
          }} />
          {!sessions[other]?.tasks && <button className="quiet" onClick={() => {
            choose(other);
            navigate("Capture");
          }}>Try the {other === "voice" ? "voice memo" : "launch note"}</button>}
        </>}
      </article>
      <Oasis index={stage} onPreview={garden ? show : undefined} />
    </main>
    <footer>
      <span>Fictional examples · Prerecorded AI</span>
      <Architecture />
      <DownloadApp />
    </footer>
  </>;
}

function Portfolio() {
  const [started, start] = useState(false);
  return started ? <Walkthrough inference={replay} reset={() => start(false)} />
    : <Welcome start={() => start(true)} />;
}

createRoot(document.getElementById("root")!).render(<Portfolio />);
