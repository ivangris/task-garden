import { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight, AudioLines, BookOpen, Check, ChevronDown, CircleHelp, FileText,
  Pencil, RotateCcw, Sparkles, Sprout, X,
} from "lucide-react";
import type { InferenceProvider, Suggestion } from "../src/lib/inference";
import { efforts, examples, priorities, provenance, replay } from "./replay";
import { Oasis } from "./Oasis";
import logo from "./sprout.svg";
import "./style.css";

const scenarios = [
  { id: "note", label: "Launch note", Icon: FileText },
  { id: "voice", label: "Voice memo", Icon: AudioLines },
  { id: "week", label: "Weekly recap", Icon: BookOpen },
] as const;
type Scenario = (typeof scenarios)[number]["id"];
type Capture = Exclude<Scenario, "week">;
type Draft = Suggestion & { selected: boolean };
type ReviewedTask = Suggestion & { done: boolean };
type Session = { drafts: Draft[]; tasks?: ReviewedTask[] };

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
        <p>You approve tasks. Code awards progress. Here each completed task grows a patch;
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

function CapturePanel({ id, session, update }: {
  id: Capture; session: Session; update: (next: Session) => void;
}) {
  const { drafts, tasks } = session;
  const selected = drafts.filter((item) => item.selected);
  const emptyTitle = selected.some((item) => !item.title.trim());
  const heading = useRef<HTMLHeadingElement>(null);
  function confirm() {
    if (!selected.length || emptyTitle || tasks) return;
    update({ drafts, tasks: selected.map(({ selected: _, ...item }) => ({ ...item, title: item.title.trim(), done: false })) });
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
      if (window.matchMedia("(max-width: 880px)").matches) {
        heading.current?.closest("section")?.scrollIntoView({ block: "start" });
      }
    });
  }
  return (
    <>
      {tasks ? <details className="original">
        <summary>{id === "note" ? "Original launch note" : "Original transcript"}</summary>
        <p>{examples[id]}</p>
      </details> : <div className="source">
        <div className="eyebrow">{id === "note" ? "Field guide launch" : "Night market · Whisper transcript"}</div>
        <p>{examples[id]}</p>
      </div>}
      {tasks ? <>
        <h2 ref={heading} tabIndex={-1}><Check />Approved tasks</h2>
        <ul>
          {tasks.map((task, index) => (
            <li key={index}>
              <label className={`row approved ${task.done ? "done" : ""}`}>
                <input type="checkbox" checked={task.done} onChange={() => update({ drafts,
                  tasks: tasks.map((t, i) => i === index ? { ...t, done: !t.done } : t) })} />
                <span className="task-name">{task.title}</span>
                <span className="effort">{task.effort} effort</span>
                <span className={`priority ${task.priority}`}>{task.priority}</span>
              </label>
            </li>
          ))}
        </ul>
        <p className="hint">{tasks.every((task) => task.done)
          ? "All done. Try another example or reopen a task."
          : "Check off a task to grow the garden."}</p>
      </> : <>
        <div className="line">
          <h2><Sparkles />AI suggestions</h2>
          <small>{selected.length} of {drafts.length} selected</small>
        </div>
        {id === "voice" && <p className="tip">The model missed the correction. Edit the first task to say “Order 15 paper bags”.</p>}
        <ul>
          {drafts.map((item, index) => <ReviewRow key={index} item={item} index={index}
            change={(next) => update({ drafts: drafts.map((row, i) => i === index ? next : row) })} />)}
        </ul>
        <div className="actions">
          <small>{emptyTitle ? "Give each selected task a title." : "Edit or uncheck before adding."}</small>
          <button className="primary" disabled={!selected.length || emptyTitle} onClick={confirm}>
            Add {selected.length} task{selected.length !== 1 ? "s" : ""}<ArrowRight />
          </button>
        </div>
      </>}
    </>
  );
}

function WeeklyPanel({ text }: { text: string }) {
  const { period_label, headline_metrics: metrics, representative_task_titles } = examples.week;
  const [visible, setVisible] = useState(false);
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
      {visible ? <p role="status">{text}</p> : <>
        <p className="hint">See how the model turns a fixed week of fictional activity into a short reflection.</p>
        <button className="primary" onClick={() => setVisible(true)}>Reveal reflection <ArrowRight /></button>
      </>}
      <details>
        <summary>See the model input</summary>
        <pre>{JSON.stringify(examples.week, null, 2)}</pre>
      </details>
    </>
  );
}

function Playground({ inference }: { inference: InferenceProvider }) {
  const [id, setId] = useState<Scenario>("note");
  const [sessions, setSessions] = useState<Record<Capture, Session>>();
  const [story, setStory] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    async function load() {
      const [note, voice, week] = await Promise.all([
        inference.extractEntry("note"), inference.extractEntry("voice"), inference.generateRecapNarrative("week"),
      ]);
      const draft = (item: Suggestion) => ({ ...item, selected: true });
      setSessions({ note: { drafts: note.candidates.map(draft) }, voice: { drafts: voice.candidates.map(draft) } });
      setStory(week.narrative_text ?? "");
    }
    load().catch(() => setFailed(true));
  }, [inference]);
  if (failed) return <p role="alert">Could not load the recordings. Try resetting the demo.</p>;
  if (!sessions) return <p role="status">Opening the examples…</p>;
  const session = id === "week" ? null : sessions[id];
  const done = session?.tasks?.filter((item) => item.done).length ?? 0;
  return (
    <div className="workspace">
      <section className="desk" aria-label="Example workspace">
        <nav aria-label="Fictional examples">
          {scenarios.map(({ id: key, label, Icon }) =>
            <button key={key} aria-pressed={id === key} onClick={() => setId(key)}><Icon />{label}</button>)}
        </nav>
        <div className="content" key={id}>
          {id === "week" ? <WeeklyPanel text={story} /> :
            <CapturePanel id={id} session={sessions[id]} update={(next) => setSessions({ ...sessions, [id]: next })} />}
        </div>
      </section>
      <Oasis weekly={id === "week"} done={done} total={session?.tasks?.length ?? 0} />
    </div>
  );
}

function Portfolio() {
  const [iteration, reset] = useState(0);
  return (
    <>
      <header>
        <div className="brand"><img src={logo} alt="" />Task Garden</div>
        <Architecture />
        <button className="reset" onClick={() => reset(iteration + 1)}><RotateCcw />Reset<span> demo</span></button>
      </header>
      <main>
        <div className="intro">
          <div className="eyebrow"><Sprout />Interactive demo <span>·</span> Prerecorded AI</div>
          <h1>Turn scattered notes into <em>a living garden.</em></h1>
          <p>Review AI suggestions, approve tasks, then check them off to grow your garden.</p>
        </div>
        <Playground key={iteration} inference={replay} />
        <footer><span><AudioLines />Recorded with {provenance.model} &amp; whisper.cpp</span>
          <span>Fictional data only. Edits stay in this tab.</span></footer>
        <span className="sr-only" role="status">{iteration > 0 && `Demo reset. Fresh examples loaded. Reset count: ${iteration}`}</span>
      </main>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<Portfolio />);
