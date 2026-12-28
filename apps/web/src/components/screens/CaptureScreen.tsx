import { useEffect, useMemo, useRef, useState } from "react";

import { TourHint } from "../ui/TourHint";
import { PromptInputBox } from "../ui/ai-prompt-box";
import { formatDate, toApiDate, toDateInputValue } from "../../features/tasks/task-utils";
import type {
  ConfirmExtractionCandidateInput,
  CreateEntryInput,
  ExtractionBatch,
  ExtractionCandidate,
  ExtractionCandidateDecision,
  RawEntry,
  TaskEffort,
  TaskEnergy,
  TaskPriority,
  TranscriptionResult,
} from "../../lib/types";

type CaptureScreenProps = {
  canExtract: boolean;
  canRecord: boolean;
  entries: RawEntry[];
  activeExtraction: ExtractionBatch | null;
  visible: boolean;
  onNewNote: () => void;
  onCreateEntry: (payload: CreateEntryInput) => Promise<RawEntry>;
  onTranscribeAudio: (audioBlob: Blob, fileName?: string) => Promise<TranscriptionResult>;
  onRunExtract: (entryId: string) => Promise<void>;
  onConfirmExtraction: (extractionId: string, candidates: ConfirmExtractionCandidateInput[]) => Promise<void>;
  onArchiveEntry: (entryId: string) => Promise<void>;
};

type ReviewDraft = ExtractionCandidate & {
  decision: ExtractionCandidateDecision;
  labelsInput: string;
  dueDateInput: string;
};

type RecordingState = "requesting" | "idle" | "recording" | "ready" | "transcribing";

const priorityOptions: TaskPriority[] = ["low", "medium", "high", "critical"];
const effortOptions: TaskEffort[] = ["small", "medium", "large"];
const energyOptions: TaskEnergy[] = ["low", "medium", "high"];

function candidateToDraft(candidate: ExtractionCandidate): ReviewDraft {
  return {
    ...candidate,
    decision: candidate.candidate_status === "rejected" ? "rejected" : "accepted",
    labelsInput: candidate.labels.join(", "),
    dueDateInput: toDateInputValue(candidate.due_date),
  };
}

export function CaptureScreen({
  canExtract,
  canRecord,
  entries,
  activeExtraction,
  visible,
  onNewNote,
  onCreateEntry,
  onTranscribeAudio,
  onRunExtract,
  onConfirmExtraction,
  onArchiveEntry,
}: CaptureScreenProps): JSX.Element {
  const [tour, setTour] = useState<"off" | "guide" | "confirm">("off");
  const [rawText, setRawText] = useState("");
  const [sourceType, setSourceType] = useState<"typed" | "pasted">("typed");
  const [savedEntry, setSavedEntry] = useState<RawEntry | null>(null);
  const [reviewDrafts, setReviewDrafts] = useState<ReviewDraft[]>([]);
  const [recordingState, setRecordingState] = useState<RecordingState>("idle");
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [micLevel, setMicLevel] = useState(0.12);
  const [showRecentNotes, setShowRecentNotes] = useState(false);
  const [busy, setBusy] = useState<"extracting" | "adding" | null>(null);
  const [reviewSource, setReviewSource] = useState<string | null>(null);
  const locked = Boolean(busy) || recordingState === "transcribing" || recordingState === "requesting";
  const isRecording = recordingState === "recording";
  const stale = Boolean(activeExtraction && reviewSource !== rawText);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const visibleRef = useRef(visible);
  useEffect(() => {
    visibleRef.current = visible;
    if (!visible) setTour("off");
    if (!visible && recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
      stopAudioMonitoring();
    }
    return () => { visibleRef.current = false; };
  }, [visible]);

  useEffect(() => {
    setReviewDrafts(activeExtraction?.candidates.map(candidateToDraft) ?? []);
  }, [activeExtraction]);

  useEffect(() => {
    return () => {
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (audioContextRef.current) {
        void audioContextRef.current.close();
      }
    };
  }, []);

  const acceptedCount = useMemo(
    () => reviewDrafts.filter((candidate) => candidate.decision === "accepted").length,
    [reviewDrafts],
  );

  function stopAudioMonitoring(): void {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    analyserRef.current = null;
    if (audioContextRef.current) {
      void audioContextRef.current.close();
      audioContextRef.current = null;
    }
    setMicLevel(0.12);
  }

  function startAudioMonitoring(stream: MediaStream): void {
    const AudioContextCtor = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) {
      return;
    }
    const context = new AudioContextCtor();
    const analyser = context.createAnalyser();
    analyser.fftSize = 64;
    const source = context.createMediaStreamSource(stream);
    source.connect(analyser);
    const buffer = new Uint8Array(analyser.frequencyBinCount);

    audioContextRef.current = context;
    analyserRef.current = analyser;

    const tick = (): void => {
      if (!analyserRef.current) {
        return;
      }
      analyserRef.current.getByteFrequencyData(buffer);
      const average = buffer.reduce((sum, value) => sum + value, 0) / buffer.length;
      setMicLevel(Math.max(0.08, average / 255));
      animationFrameRef.current = requestAnimationFrame(tick);
    };

    animationFrameRef.current = requestAnimationFrame(tick);
  }

  async function extract(entry: RawEntry): Promise<void> {
    setRawText(entry.raw_text);
    setSavedEntry(entry);
    setReviewSource(entry.raw_text);
    setSourceType("typed");
    if (canExtract) await onRunExtract(entry.id);
  }

  async function handleSaveAndExtract(previous?: RawEntry): Promise<void> {
    if (locked || isRecording || (!previous && !rawText.trim())) return;
    setBusy("extracting");
    setMicError(null);
    try {
      if (previous) {
        setShowRecentNotes(false);
      }
      const existing = previous ?? (savedEntry?.raw_text === rawText ? savedEntry : null);
      await extract(existing ?? await onCreateEntry({ source_type: sourceType, raw_text: rawText }));
    } catch {
      // The shell shows the provider error. Retry uses the existing entry.
    } finally {
      setBusy(null);
    }
  }

  async function handleConfirmReview(): Promise<void> {
    if (!activeExtraction || locked || stale || isRecording) return;
    setBusy("adding");
    try {
      await onConfirmExtraction(
        activeExtraction.id,
        reviewDrafts.map((candidate) => ({
          id: candidate.id,
          decision: candidate.decision,
          title: candidate.title,
          details: candidate.details,
          project_or_group: candidate.project_or_group,
          priority: candidate.priority,
          effort: candidate.effort,
          energy: candidate.energy,
          labels: candidate.labelsInput
            .split(",")
            .map((label) => label.trim())
            .filter(Boolean),
          due_date: toApiDate(candidate.dueDateInput) ?? null,
          parent_task_title: candidate.parent_task_title,
          confidence: candidate.confidence,
          source_excerpt: candidate.source_excerpt,
        })),
      );
    } catch {
      // Keep the reviewed candidates available if confirmation fails.
    } finally {
      setBusy(null);
    }
  }

  async function handleToggleRecording(): Promise<void> {
    setMicError(null);
    if (!canRecord && !isRecording) {
      setMicError("For voice notes, set up whisper.cpp in Settings. You can still type a note.");
      return;
    }

    if (recordingState === "recording") {
      if (recorderRef.current?.state === "recording") recorderRef.current.stop();
      stopAudioMonitoring();
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      setMicError("This browser does not support microphone recording.");
      return;
    }

    if (rawText.trim() && !window.confirm("Replace the current draft with a new recording?")) return;
    if (audioUrl && !window.confirm("Discard the previous recording and try again?")) return;
    setAudioUrl(null);
    setAudioBlob(null);

    try {
      setRecordingState("requesting");
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!visibleRef.current) {
        stream.getTracks().forEach((track) => track.stop());
        setRecordingState("idle");
        return;
      }
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.addEventListener("dataavailable", (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      });

      recorder.addEventListener("stop", () => {
        stopAudioMonitoring();
        const nextBlob = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        setAudioBlob(nextBlob);
        const nextUrl = URL.createObjectURL(nextBlob);
        audioChunksRef.current = [];
        recorderRef.current = null;
        setAudioUrl(nextUrl);
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        void handleTranscribeRecording(nextBlob);
      });

      startAudioMonitoring(stream);
      recorder.start();
      setRecordingState("recording");
    } catch (error) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      setRecordingState("idle");
      setMicError(error instanceof Error ? error.message : "Microphone access failed.");
      stopAudioMonitoring();
    }
  }

  async function handleTranscribeRecording(blob = audioBlob): Promise<void> {
    if (!blob) {
      return;
    }
    setRecordingState("transcribing");
    setMicError(null);
    let result: TranscriptionResult;
    try {
      result = await onTranscribeAudio(blob, `task-garden-${Date.now()}.webm`);
    } catch (error) {
      setRecordingState("ready");
      setMicError(error instanceof Error ? error.message : "Transcription failed.");
      return;
    }
    setAudioBlob(null);
    setAudioUrl(null);
    setRecordingState("idle");
    await handleSaveAndExtract(result.raw_entry);
  }

  function updateDraft(candidateId: string, updates: Partial<ReviewDraft>): void {
    setReviewDrafts((current) => current.map((candidate) => (candidate.id === candidateId ? { ...candidate, ...updates } : candidate)));
  }

  const reviewing = activeExtraction && !stale && reviewDrafts.length > 0;
  const dismiss = () => setTour("off");
  const statusText = busy === "adding" ? "Adding tasks to Inbox..." :
    busy === "extracting" ? (canExtract ? "Finding tasks..." : "Saving note...") :
    recordingState === "requesting" ? "Waiting for microphone access..." :
    recordingState === "transcribing" ? "Transcribing..." :
    stale ? "Note changed. Update suggestions before adding tasks." :
    savedEntry && savedEntry.raw_text !== rawText ? "Unsaved changes" :
    savedEntry ? (savedEntry.source_type === "audio_transcript" ? "Transcript saved" : "Note saved") : "";

  return (
    <section className="workspace capture-workspace">
      {visible && tour !== "off" && !locked && !isRecording && (
        reviewing ? tour === "confirm" ?
          <TourHint step={4} total={4} target=".review-surface .form-actions button" dismiss={dismiss}
            message="Choose Add Tasks when you’re ready. Only the suggestions you keep will go to your Inbox." /> :
          <TourHint step={3} total={4} target=".review-card__header input" dismiss={dismiss} next={() => setTour("confirm")}
            message={<>Check the title against your note. You can edit or reject a suggestion. If details keep getting lost, you can{" "}
              <a href="https://github.com/ivangris/task-garden/blob/main/README.md#choosing-a-local-model" target="_blank" rel="noreferrer">try a different local model</a>.</>} />
        : !rawText.trim() ?
          <TourHint step={1} total={canExtract ? 4 : 2} target=".ai-prompt-box__textarea" dismiss={dismiss}
            message={canRecord ? "Type a note here, or use Record and speak. Try listing a couple of errands you need to run."
              : "Type a note here. Try listing a couple of errands you need to run."} />
        : !canExtract ?
          <TourHint step={2} total={2} target=".capture-status .setup-link" dismiss={dismiss}
            message="Save note works without AI. To turn notes into suggestions, open Set up Ollama. You can also add tasks manually in Inbox." />
        : <TourHint step={2} total={4} target=".ai-prompt-box__send-button" dismiss={dismiss}
            message="Finish writing, then choose this button to save your note and review the suggested tasks before adding them." />
      )}
      {micError ? <div className="error-banner">{micError}</div> : null}

      <div className="screen-grid screen-grid--capture">
        <section className="surface-panel surface-panel--composer">
          <div className="composer-shell">
            <div className="composer-shell__header">
              <h1>What’s on your mind?</h1>
              <button className="secondary-button secondary-button--ghost" type="button" disabled={locked || isRecording}
                onClick={() => setTour(tour === "off" ? "guide" : "off")}>
                {tour === "off" ? "Show me around" : "End tour"}
              </button>
              {savedEntry && (
                <button type="button" className="secondary-button" disabled={locked || isRecording}
                  onClick={() => {
                    if (rawText === savedEntry.raw_text || window.confirm("Discard unsaved changes to this note?")) onNewNote();
                  }}>New note</button>
              )}
            </div>

            <PromptInputBox
              value={rawText}
              onValueChange={setRawText}
              onSend={() => void handleSaveAndExtract()}
              onToggleRecording={() => void handleToggleRecording()}
              onTranscribeRecording={() => void handleTranscribeRecording()}
              onPaste={() => setSourceType("pasted")}
              isRecording={recordingState === "recording"}
              isLoading={locked}
              hasRecordingReady={recordingState === "ready"}
              micLevel={micLevel}
              placeholder={canRecord ? "Speak naturally, or write a quick note." : "Write a quick note."}
              sendLabel={!canExtract ? "Save note" : stale ? "Update suggestions" : "Extract tasks"}
            />
            <div className="capture-status" role="status">
              {statusText || (canExtract ? "Review suggestions here before adding tasks to Inbox." : "Save a note without AI.")}
              {!canExtract && <> <a className="setup-link" href="#settings">Set up Ollama</a></>}
            </div>
            {audioUrl ? (
              <div className="audio-preview">
                <audio controls src={audioUrl} />
              </div>
            ) : null}

          </div>
        </section>
      </div>

      {activeExtraction && !stale && busy !== "extracting" ? (
        <section className="surface-panel review-surface">
          <div className="surface-panel__header">
            <div>
              <h4>Suggested tasks</h4>
              <p className="muted-copy">{activeExtraction.open_questions.join(" ") || "Edit or reject any suggestion."}</p>
            </div>
            <div className="review-summary" role="status">{acceptedCount} of {reviewDrafts.length} selected</div>
          </div>
          <div className="review-list">
            {reviewDrafts.map((candidate) => (
              <article key={candidate.id} className="review-card">
                <div className="review-card__header" data-guide-row>
                  <label className="field">
                    <span className="sr-only">Task title</span>
                    <input value={candidate.title} maxLength={255} disabled={Boolean(busy)}
                      onChange={(event) => updateDraft(candidate.id, { title: event.target.value })} />
                  </label>
                  <div className="decision-toggle" role="group" aria-label="Candidate decision">
                    {(["accepted", "rejected"] as const).map((decision) => (
                      <button key={decision} type="button" aria-pressed={candidate.decision === decision}
                        disabled={Boolean(busy)}
                        className={`toggle-chip${candidate.decision === decision ? decision === "accepted" ? " toggle-chip--active" : " toggle-chip--danger" : ""}`}
                        onClick={() => updateDraft(candidate.id, { decision })}>
                        {decision === "accepted" ? "Keep" : "Reject"}
                      </button>
                    ))}
                  </div>
                </div>
                <details>
                  <summary>{candidate.project_or_group || "No project"} · {candidate.priority} priority · {candidate.effort} effort · Edit details</summary>
                  <div className="form-grid form-grid--review">
                    <label className="field field--full">
                      <span>Details</span>
                      <textarea
                        className="text-area text-area--compact"
                        value={candidate.details ?? ""}
                        onChange={(event) => updateDraft(candidate.id, { details: event.target.value })}
                        rows={3}
                      />
                    </label>

                    <label className="field">
                      <span>Project / Group</span>
                      <input
                        value={candidate.project_or_group ?? ""}
                        onChange={(event) => updateDraft(candidate.id, { project_or_group: event.target.value || null })}
                      />
                    </label>

                    <label className="field">
                      <span>Due date</span>
                      <input
                        type="date"
                        value={candidate.dueDateInput}
                        onChange={(event) => updateDraft(candidate.id, { dueDateInput: event.target.value })}
                      />
                    </label>

                    <label className="field">
                      <span>Priority</span>
                      <select
                        value={candidate.priority}
                        onChange={(event) => updateDraft(candidate.id, { priority: event.target.value as TaskPriority })}
                      >
                        {priorityOptions.map((priority) => (
                          <option key={priority} value={priority}>
                            {priority}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="field">
                      <span>Effort</span>
                      <select value={candidate.effort} onChange={(event) => updateDraft(candidate.id, { effort: event.target.value as TaskEffort })}>
                        {effortOptions.map((effort) => (
                          <option key={effort} value={effort}>
                            {effort}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="field">
                      <span>Energy</span>
                      <select value={candidate.energy} onChange={(event) => updateDraft(candidate.id, { energy: event.target.value as TaskEnergy })}>
                        {energyOptions.map((energy) => (
                          <option key={energy} value={energy}>
                            {energy}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="field">
                      <span>Labels</span>
                      <input
                        value={candidate.labelsInput}
                        onChange={(event) => updateDraft(candidate.id, { labelsInput: event.target.value })}
                        placeholder="comma-separated"
                      />
                    </label>
                  </div>

                  <div className="review-excerpt">
                    <p className="section-eyebrow">Source excerpt</p>
                    <p>{candidate.source_excerpt ?? "No excerpt available."}</p>
                  </div>
                </details>
              </article>
            ))}
          </div>

          <div className="form-actions">
            <span className="helper-text">Only kept tasks go to Inbox.</span>
            <button
              className="primary-button"
              type="button"
              onClick={() => void handleConfirmReview()}
              disabled={locked || isRecording || acceptedCount === 0 || !activeExtraction.needs_review || reviewDrafts.some((item) => !item.title.trim())}
            >
              Add Tasks
            </button>
          </div>
        </section>
      ) : null}

      <section className="surface-panel">
        <div className="surface-panel__header">
          <div>
            <p className="section-eyebrow">Notes and transcripts</p>
            <h4>{entries.length} saved {entries.length === 1 ? "entry" : "entries"}</h4>
          </div>
          <button className="secondary-button secondary-button--ghost" type="button" onClick={() => setShowRecentNotes((value) => !value)}>
            {showRecentNotes ? "Collapse" : "Show"}
          </button>
        </div>

        {showRecentNotes ? <div className="entry-list">
          {entries.length === 0 ? <p className="empty-state">Nothing captured yet.</p> : null}
          {entries.map((entry) => (
            <article key={entry.id} className="entry-card entry-card--stack">
              <div className="entry-card__meta">
                <span className="meta-chip">{entry.source_type}</span>
                <span className="meta-chip">{formatDate(entry.created_at)}</span>
                {entry.transcript_provider_name ? <span className="meta-chip">{entry.transcript_provider_name}</span> : null}
              </div>
              <p>{entry.raw_text || "Audio saved. Transcript still pending."}</p>
              <div className="entry-card__actions">
                <button className="secondary-button" type="button" onClick={() => {
                    if (!rawText.trim() || savedEntry?.raw_text === rawText || window.confirm("Replace your current draft with this note?")) {
                      void handleSaveAndExtract(entry);
                    }
                  }} disabled={!entry.raw_text.trim() || locked || isRecording}>
                  {canExtract ? "Extract Tasks" : "Open note"}
                </button>
                <button className="secondary-button secondary-button--ghost" type="button" disabled={locked || isRecording} onClick={() => void onArchiveEntry(entry.id)}>
                  Archive
                </button>
              </div>
            </article>
          ))}
        </div> : <p className="muted-copy">Your original notes stay here.</p>}
      </section>
    </section>
  );
}
