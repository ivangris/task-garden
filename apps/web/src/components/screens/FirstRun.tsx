import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Copy, ExternalLink, Laptop, RefreshCw, Sprout } from "lucide-react";

import { sunstone } from "../../features/garden/asset-manifest";
import { api } from "../../lib/api";
import type { LocalModelsResult, Settings } from "../../lib/types";
import "./first-run.css";

type GuideProps = {
  settings: Settings;
  models: LocalModelsResult | null;
  onRefresh: () => Promise<void>;
  onFinish: (model?: string) => Promise<void>;
};

const pullCommand = "ollama pull gemma3:4b";

export function OllamaGuide({ settings, models, onRefresh, onFinish }: GuideProps) {
  const [choice, setChoice] = useState(settings.extraction_model);
  const [busy, setBusy] = useState<"refresh" | "test" | "save" | null>(null);
  const [tested, setTested] = useState("");
  const [message, setMessage] = useState("");
  const [copyLabel, setCopyLabel] = useState("Copy");
  const options = models?.models.filter((model) => model.usable_for_chat) ?? [];
  const available = options.some((model) => model.name === choice);
  const model = available ? choice : choice ? "" : models?.preferred_chat_model ?? "";
  const ready = Boolean(model && model === tested);

  async function run(action: "refresh" | "test" | "save") {
    setBusy(action);
    setMessage("");
    try {
      if (action === "save") {
        await onFinish(model);
      } else {
        setTested("");
        if (action === "refresh") {
          await onRefresh();
        } else {
          const result = await api.testLocalModel(model);
          if (result.ok) setTested(model);
          setMessage(result.message);
        }
      }
    } catch {
      setMessage("Could not reach Task Garden. Check the app window and try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="ollama-guide">
      <h2>Connect Ollama</h2>
      <ol>
        <li>
          <strong>Install and open Ollama</strong>
          <p>Already have Ollama and a model? Skip to step 3.</p>
          <a href="https://ollama.com/download" target="_blank" rel="noreferrer">Download Ollama <ExternalLink size={14} /></a>
        </li>
        <li>
          <strong>Download a local chat model</strong>
          <p>Run this in PowerShell or Terminal for Gemma 3 (3.4 GB), or use
            a <a href="https://ollama.com/library" target="_blank" rel="noreferrer">different local model</a> by replacing <code>gemma3:4b</code>. Avoid cloud tags.</p>
          <div className="guide-command">
            <code>{pullCommand}</code>
            <button type="button" onClick={async () => {
              try { await navigator.clipboard.writeText(pullCommand); setCopyLabel("Copied"); }
              catch { setCopyLabel("Select text to copy"); }
            }}><Copy size={14} />{copyLabel}</button>
          </div>
        </li>
        <li>
          <label htmlFor="local-chat-model"><strong>Choose your model</strong></label>
          <div className="guide-picker">
            <select id="local-chat-model" value={model} disabled={!!busy || !options.length}
              onChange={(event) => { setChoice(event.target.value); setTested(""); setMessage(""); }}>
              {!model && <option value="">{options.length ? "Choose a model" : "No local chat models found"}</option>}
              {options.map(({ name }) => <option key={name} value={name}>{name}</option>)}
            </select>
            <button className="secondary-button" type="button" disabled={!!busy} onClick={() => void run("refresh")}>
              <RefreshCw size={15} /> {busy === "refresh" ? "Checking..." : "Refresh models"}
            </button>
          </div>
          {!options.length ? <p>After the download finishes, open Ollama and refresh. Check installed models with <code>ollama list</code>.</p>
            : choice && !available ? <p>The previous model is unavailable. Choose another to test.</p>
            : <p>Test with “Water the basil tomorrow.” No personal notes are used.</p>}
        </li>
      </ol>
      <div role="status" className={ready ? "guide-ok" : "guide-error"}>
        {busy === "test" ? "Testing extraction. The first run can take a minute." : message}
      </div>
      {ready && <p>In Capture, type a note, extract tasks and review each suggestion before choosing <b>Add tasks</b>.</p>}
      <button className="primary-button" type="button" disabled={!!busy || !model}
        onClick={() => void run(ready ? "save" : "test")}>
        {ready ? <><Check size={17} /> Save and open Capture</> : busy === "test" ? "Testing..." : "Test model"}
      </button>
    </div>
  );
}

export function FirstRun(props: GuideProps) {
  const [guide, setGuide] = useState(false);
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);
  return (
    <main className="first-run">
      <div className="first-run__art">
        <img src={sunstone.lush.src} alt="An oasis in full bloom, with wildflowers around a sunlit desert spring" />
        <span>Sunstone Spring <i /> Superbloom</span>
      </div>
      <section className="first-run__page">
        <div className="first-run__brand"><Sprout size={28} /> Task Garden</div>
        {guide ? <>
          <button className="guide-back" type="button" onClick={() => setGuide(false)}><ArrowLeft size={15} /> Back</button>
          <OllamaGuide {...props} />
        </> : <>
          <h1>Small tasks.<br /><em>A garden in bloom.</em></h1>
          <p>Start with a dry desert spring. Every task you finish helps bring it back to life.</p>
          <div className="first-run__choices">
            <button className="primary-button" type="button" disabled={saving} onClick={() => setGuide(true)}>
              Connect Ollama <ArrowRight size={18} />
            </button>
            <p>Turn notes into task suggestions with a model on your computer. You decide what to add.</p>
            <button className="secondary-button" type="button" disabled={saving} onClick={async () => {
              setSaving(true);
              try { await props.onFinish(); } catch { setError(true); setSaving(false); }
            }}>Start manually</button>
            <p>Add tasks in Inbox. You can set up AI later in Settings.</p>
            {error && <div role="alert">Could not save your choice. Check the app window and try again.</div>}
          </div>
          <div className="first-run__foot"><Laptop size={17} /> Saved on this computer. No account needed.</div>
        </>}
      </section>
    </main>
  );
}
