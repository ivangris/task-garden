import { useEffect, useRef, useState } from "react";
import { ListChecks, Mic, Sparkles, Square } from "lucide-react";
import type { Suggestion } from "../src/lib/inference";
import { dictate, installSpeech, makeChecklist, modelStatus, noteLimit, speechStatus, suggest, supportsDictation } from "./browser-provider";

interface Props {
  value: string;
  change: (value: string) => void;
  review: (items: Suggestion[]) => void;
  hasDrafts: boolean;
  resume: () => void;
}

export function PersonalNote({ value, change, review, hasDrafts, resume }: Props) {
  const [ai, setAI] = useState("checking");
  const [speech, setSpeech] = useState(supportsDictation ? "unchecked" : "unavailable");
  const [busy, setBusy] = useState("");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState("");
  const mic = useRef<ReturnType<typeof dictate>>();
  const request = useRef<AbortController>();
  useEffect(() => {
    void modelStatus().then(setAI);
    return () => {
      mic.current?.cancel();
      request.current?.abort();
    };
  }, []);

  const listening = busy === "Listening…";
  const ready = speech === "available";
  const canInstall = speech === "downloadable" || speech === "downloading";
  const canUseAI = ["available", "downloadable", "downloading"].includes(ai);
  const valid = !!value.trim() && value.length <= noteLimit;

  async function toggleVoice() {
    setError("");
    try {
      if (listening) {
        setBusy("Finishing dictation…");
        mic.current?.stop();
      } else if (speech === "unchecked") {
        setBusy("Checking English dictation…");
        setSpeech(await speechStatus());
        setBusy("");
      } else if (canInstall) {
        setBusy("Preparing English dictation…");
        await installSpeech();
        setSpeech(await speechStatus());
        setBusy("");
      } else if (ready) {
        mic.current = dictate((text, partial) => {
          if (text) change([value.trimEnd(), text].filter(Boolean).join("\n"));
          setInterim(partial);
        }, reason => {
          mic.current = undefined;
          setError(reason ?? "");
          setBusy("");
          setInterim("");
        });
        setBusy("Listening…");
      }
    } catch {
      mic.current?.cancel();
      mic.current = undefined;
      setBusy("");
      setError("Local dictation isn’t available. Check microphone access or type your note.");
    }
  }

  async function extract() {
    const controller = new AbortController();
    request.current = controller;
    setError("");
    setBusy("Preparing suggestions…");
    try {
      const items = await suggest(value, controller.signal, percent => {
        if (!controller.signal.aborted) setBusy(percent < 100 ? "Downloading model: " + percent + "%" : "Finding tasks…");
      });
      if (!controller.signal.aborted) review(items);
    } catch {
      if (!controller.signal.aborted) setError("The browser model couldn’t make a task list. Edit the note and retry or choose Make checklist.");
    } finally {
      if (!controller.signal.aborted) {
        request.current = undefined;
        setBusy("");
        void modelStatus().then(setAI);
      }
    }
  }

  return <>
    <div className="source composer">
      <textarea aria-label="Your note" placeholder={"Call the dentist\nPick up groceries on the way home"}
        value={value} readOnly={!!busy} onChange={e => { change(e.target.value); setError(""); }} />
      {interim && <p>{interim}</p>}
      <div className="line">
        <small>{value.length} / {noteLimit}</small>
        <button onClick={toggleVoice} disabled={!listening && (!!busy || speech === "unavailable")}>
          {listening ? <><Square />Stop dictation</> : <><Mic />{speech === "unchecked" ? "Check dictation" : canInstall ? "Install English dictation" : "Dictate"}</>}
        </button>
      </div>
    </div>
    <div className="actions">
      {hasDrafts ? <button className="primary" onClick={resume} disabled={!!busy}>Return to review</button> : <>
        <button className="primary" disabled={!valid || !!busy} onClick={() => {
          try { review(makeChecklist(value)); }
          catch { setError("Use 1 to 20 short tasks with up to 255 characters each."); }
        }}><ListChecks />Make checklist</button>
        {canUseAI && <button className="model" disabled={!valid || !!busy} onClick={extract}>
          <Sparkles />{ai === "available" ? "Use browser AI" : "Download and use browser AI"}
        </button>}
      </>}
      {request.current && <button onClick={() => {
        request.current?.abort();
        request.current = undefined;
        setBusy("");
      }}>Cancel</button>}
    </div>
    {speech === "unavailable" && <small>Local dictation isn’t available in this browser.</small>}
    {busy && <p role="status">{busy}</p>}
    {(error || value.length > noteLimit) && <p role="alert">{error || "Shorten your note to 2,000 characters."}</p>}
    <small>Make checklist splits lines and sentences without AI. Your list stays in this tab until you reset or reload.</small>
    <details className="capabilities" open={canInstall || (canUseAI && ai !== "available")}>
      <summary>{ai === "unavailable" ? "Why isn’t browser AI available?" : "What can this browser do?"}</summary>
      <p>{canUseAI ? ai === "available" ? "The built-in model can suggest tasks from an English note on this device."
        : "Using browser AI for the first time may download several GB. The model runs on your device."
        : "The built-in text model isn’t available here. Try a supported desktop version of Chrome, or use Make checklist."}</p>
      <p>{speech === "unchecked" ? "Check whether this device has an English speech pack before using the microphone." : ready ? "English dictation runs on this device. Choose Dictate to use the microphone."
        : canInstall ? "Install the English speech pack first. Then choose Dictate to start the microphone."
        : "This browser doesn’t offer on-device English dictation here. You can type or paste a transcript instead."}</p>
    </details>
  </>;
}
