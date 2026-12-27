import { useEffect, useState, type FormEvent } from "react";

import { OllamaGuide } from "./FirstRun";

import type {
  DataBackup,
  DataSafetyStatus,
  LocalModelsResult,
  ProviderCheckResult,
  RestoreDataBackupResult,
  Settings,
  SyncStatus,
} from "../../lib/types";

const desktop = import.meta.env.VITE_DESKTOP === true;

type SettingsScreenProps = {
  settings: Settings | null;
  dataSafety: DataSafetyStatus | null;
  syncStatus: SyncStatus | null;
  providerChecks: Partial<Record<"task_extraction" | "recap_narrative" | "stt", ProviderCheckResult>>;
  localModels: LocalModelsResult | null;
  onFinishSetup: (model?: string) => Promise<void>;
  onSave: (payload: Partial<Settings>) => Promise<void>;
  onRegisterDevice: () => Promise<void>;
  onCheckProvider: (kind: "task_extraction" | "recap_narrative" | "stt") => Promise<void>;
  onRefreshLocalModels: () => Promise<void>;
  onCreateDataBackup: () => Promise<DataBackup>;
  onRestoreDataBackup: (backupName: string) => Promise<RestoreDataBackupResult>;
};

function providerCheckLabel(result: ProviderCheckResult | undefined): string {
  if (!result) {
    return "Not checked yet";
  }
  return result.ok ? "Ready" : "Needs attention";
}

function formatBackupSize(sizeBytes: number): string {
  if (sizeBytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;
  }
  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function SettingsScreen({
  settings,
  dataSafety,
  syncStatus,
  providerChecks,
  localModels,
  onSave,
  onFinishSetup,
  onRegisterDevice,
  onCheckProvider,
  onRefreshLocalModels,
  onCreateDataBackup,
  onRestoreDataBackup,
}: SettingsScreenProps): JSX.Element {
  const [showGuide, setShowGuide] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [draft, setDraft] = useState<Settings | null>(settings);
  const [selectedBackupName, setSelectedBackupName] = useState("");
  const [dataSafetyMessage, setDataSafetyMessage] = useState<string | null>(null);
  const [isDataSafetyBusy, setIsDataSafetyBusy] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  useEffect(() => {
    if (!dataSafety?.backups.some((backup) => backup.name === selectedBackupName)) {
      setSelectedBackupName(dataSafety?.backups[0]?.name ?? "");
    }
  }, [dataSafety, selectedBackupName]);

  if (!settings || !draft) {
    return (
      <section className="workspace">
        <section className="surface-panel surface-panel--empty-state">
          <p className="section-eyebrow">Settings</p>
          <h4>Loading your local setup.</h4>
          <p className="empty-state">Provider choices, device registration, and local defaults are on the way.</p>
        </section>
      </section>
    );
  }

  const chatModels = localModels?.models.filter((model) => model.usable_for_chat) ?? [];

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!draft) {
      return;
    }
    try {
      await onSave(draft);
      setSaveMessage("Settings saved.");
    } catch {
      setSaveMessage("Settings could not be saved. Check your connection and try again.");
    }
  }

  async function handleCreateBackup(): Promise<void> {
    setIsDataSafetyBusy(true);
    setDataSafetyMessage(null);
    try {
      const backup = await onCreateDataBackup();
      setSelectedBackupName(backup.name);
      setDataSafetyMessage(`Backup created ${new Date(backup.created_at).toLocaleString()}.`);
    } catch (error) {
      setDataSafetyMessage(error instanceof Error ? error.message : "Unable to create backup.");
    } finally {
      setIsDataSafetyBusy(false);
    }
  }

  async function handleRestoreBackup(): Promise<void> {
    if (!selectedBackupName) {
      return;
    }
    const confirmed = window.confirm(
      "Restore this backup? Task Garden will create a safety backup of the current database before replacing it.",
    );
    if (!confirmed) {
      return;
    }

    setIsDataSafetyBusy(true);
    setDataSafetyMessage(null);
    try {
      const result = await onRestoreDataBackup(selectedBackupName);
      setDataSafetyMessage(
        `Restored ${new Date(result.restored_from.created_at).toLocaleString()}. A pre-restore safety backup was kept.`,
      );
    } catch (error) {
      setDataSafetyMessage(error instanceof Error ? error.message : "Unable to restore backup.");
    } finally {
      setIsDataSafetyBusy(false);
    }
  }

  return (
    <section className="workspace">
      <section className="surface-panel setup-panel">
        <div>
          <p className="section-eyebrow">Local AI</p>
          <p>{settings.start_mode === "manual" ? "Manual mode" : settings.task_extraction_provider === "mock"
            ? "Test mode" : settings.extraction_model ? "Task suggestions: " + settings.extraction_model : "No chat model selected"}</p>
        </div>
        <button className="secondary-button" type="button" aria-expanded={showGuide}
          onClick={() => setShowGuide(!showGuide)}>{showGuide ? "Close guide" : "Ollama setup"}</button>
        {showGuide && <OllamaGuide settings={settings} models={localModels} onFinish={onFinishSetup} onRefresh={onRefreshLocalModels} />}
      </section>
      <form className="surface-panel" onSubmit={handleSubmit}>
        <div className="settings-stack">
          <section className="settings-section">
            <div className="surface-panel__header surface-panel__header--stack">
              <div>
                <p className="section-eyebrow">Data safety</p>
                <h4>Local backups</h4>
              </div>
              <button
                className="secondary-button"
                type="button"
                onClick={() => void handleCreateBackup()}
                disabled={isDataSafetyBusy || !dataSafety?.available || !dataSafety.database_exists}
              >
                {isDataSafetyBusy ? "Working..." : "Create backup"}
              </button>
            </div>

            {dataSafetyMessage ? <div className="info-banner">{dataSafetyMessage}</div> : null}

            {!dataSafety ? (
              <p className="muted-copy">Checking local backup readiness.</p>
            ) : !dataSafety.available ? (
              <p className="muted-copy">{dataSafety.reason ?? "Local backups are unavailable for this database."}</p>
            ) : (
              <div className="data-safety-panel">
                <div className="data-safety-paths">
                  <div>
                    <span>Local database</span>
                    <code>{dataSafety.database_path}</code>
                  </div>
                  <div>
                    <span>Backup folder</span>
                    <code>{dataSafety.backup_directory}</code>
                  </div>
                </div>

                <div className="data-safety-restore">
                  <label className="field">
                    <span>Available backups</span>
                    <select
                      value={selectedBackupName}
                      onChange={(event) => setSelectedBackupName(event.target.value)}
                      disabled={dataSafety.backups.length === 0 || isDataSafetyBusy}
                    >
                      {dataSafety.backups.length === 0 ? <option value="">No backups yet</option> : null}
                      {dataSafety.backups.map((backup) => (
                        <option key={backup.name} value={backup.name} disabled={backup.integrity_status !== "ok"}>
                          {new Date(backup.created_at).toLocaleString()} · {formatBackupSize(backup.size_bytes)}
                          {backup.backup_type === "pre_restore" ? " · safety" : ""}
                          {backup.integrity_status !== "ok" ? " · invalid" : ""}
                        </option>
                      ))}
                    </select>
                  </label>
                  <button
                    className="secondary-button danger-button"
                    type="button"
                    onClick={() => void handleRestoreBackup()}
                    disabled={!selectedBackupName || isDataSafetyBusy}
                  >
                    Restore selected
                  </button>
                </div>

                <p className="helper-text">
                  Restoring always preserves the current database as a safety backup first. Copy important backups to another drive as well.
                </p>
              </div>
            )}
          </section>

          <section className="settings-section">
            <div className="surface-panel__header surface-panel__header--stack">
              <div>
                <p className="section-eyebrow">Providers</p>
                <h4>Local model setup</h4>
              </div>
              <button className="secondary-button secondary-button--ghost" type="button" onClick={() => void onRefreshLocalModels()}>
                Refresh models
              </button>
            </div>
            <div className="form-grid">
              <label className="field">
                <span>Extraction provider</span>
                <select
                  value={draft.start_mode === "manual" ? "manual" : draft.task_extraction_provider}
                  onChange={(event) => setDraft(event.target.value === "manual"
                    ? { ...draft, start_mode: "manual", recap_narrative_provider: "off" }
                    : { ...draft, start_mode: "ollama", task_extraction_provider: event.target.value })}
                >
                  <option value="manual">Manual (no AI)</option>
                  {settings.task_extraction_provider === "mock" && <option value="mock">Test only</option>}
                  <option value="ollama">Ollama</option>
                </select>
              </label>

              <label className="field">
                <span>Extraction model</span>
                <select disabled={draft.start_mode === "manual"} value={draft.extraction_model} onChange={(event) => setDraft({ ...draft, extraction_model: event.target.value })}>
                  {!chatModels.some(m => m.name === draft.extraction_model) && <option value={draft.extraction_model}>{draft.extraction_model ? draft.extraction_model + " (not found)" : "Choose a local model"}</option>}
                  {chatModels.map((model) => (
                    <option key={model.name} value={model.name}>
                      {model.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>Recap narrative provider</span>
                <select
                  value={draft.recap_narrative_provider}
                  onChange={(event) => setDraft({ ...draft, recap_narrative_provider: event.target.value })}
                >
                  <option value="off">Off</option>
                  {settings.recap_narrative_provider === "mock" && <option value="mock">Test only</option>}
                  <option value="ollama">Ollama</option>
                </select>
              </label>

              <label className="field">
                <span>Recap model</span>
                <select value={draft.recap_model} onChange={(event) => setDraft({ ...draft, recap_model: event.target.value })}>
                  {!chatModels.some(m => m.name === draft.recap_model) && <option value={draft.recap_model}>{draft.recap_model ? draft.recap_model + " (not found)" : "Choose a local model"}</option>}
                  {chatModels.map((model) => (
                    <option key={model.name} value={model.name}>
                      {model.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="field">
                <span>STT provider</span>
                <select value={draft.stt_provider} onChange={(event) => setDraft({ ...draft, stt_provider: event.target.value })}>
                  <option value="whisper_cpp">whisper.cpp</option>
                  {settings.stt_provider === "local_stub" && <option value="local_stub">Test only</option>}
                </select>
              </label>

              <label className="field">
                <span>STT model</span>
                <input value={draft.stt_model} onChange={(event) => setDraft({ ...draft, stt_model: event.target.value })} />
              </label>

              <label className="field field--full">
                <span>whisper.cpp executable</span>
                <input
                  value={draft.stt_executable_path ?? ""}
                  onChange={(event) => setDraft({ ...draft, stt_executable_path: event.target.value || null })}
                  placeholder="C:\\path\\to\\whisper-cli.exe"
                />
              </label>

              <label className="field field--full">
                <span>Whisper model path</span>
                <input
                  value={draft.stt_model_path ?? ""}
                  onChange={(event) => setDraft({ ...draft, stt_model_path: event.target.value || null })}
                  placeholder="C:\\path\\to\\ggml-model.bin"
                />
              </label>

              {!desktop && <label className="field field--full">
                <span>Ollama base URL</span>
                <input
                  value={draft.ollama_base_url}
                  onChange={(event) => setDraft({ ...draft, ollama_base_url: event.target.value })}
                  placeholder="http://127.0.0.1:11434"
                />
              </label>}

              <label className="field">
                <span>Timeout (s)</span>
                <input
                  type="number"
                  min={5}
                  value={draft.extraction_timeout_seconds}
                  onChange={(event) => setDraft({ ...draft, extraction_timeout_seconds: Number(event.target.value) || 5 })}
                />
              </label>
            </div>

            <div className="settings-diagnostics">
              <article className="settings-check-card">
                <div className="settings-check-card__header">
                  <div>
                    <p className="section-eyebrow">Transcription check</p>
                    <strong>{draft.stt_ready ? "Ready" : providerCheckLabel(providerChecks.stt)}</strong>
                  </div>
                  <button className="secondary-button secondary-button--ghost" type="button" onClick={() => void onCheckProvider("stt")}>
                    Check STT
                  </button>
                </div>
                <p className="muted-copy">
                  {providerChecks.stt?.message ??
                    (draft.stt_provider === "local_stub"
                      ? "Testing mode is selected. Recordings will not produce real transcripts."
                      : "Add a local whisper.cpp executable and model before voice notes can be transcribed.")}
                </p>
              </article>

              <article className="settings-check-card">
                <div className="settings-check-card__header">
                  <div>
                    <p className="section-eyebrow">Extraction check</p>
                    <strong>{providerCheckLabel(providerChecks.task_extraction)}</strong>
                  </div>
                  <button className="secondary-button secondary-button--ghost" type="button" onClick={() => void onCheckProvider("task_extraction")}>
                    Check extraction
                  </button>
                </div>
                <p className="muted-copy">
                  {providerChecks.task_extraction?.message ?? "Check whether Ollama lists your saved model."}
                </p>
                {providerChecks.task_extraction?.normalized_base_url ? (
                  <div className="chip-row">
                    <span className="meta-chip">{providerChecks.task_extraction.normalized_base_url}</span>
                  </div>
                ) : null}
              </article>

              <article className="settings-check-card">
                <div className="settings-check-card__header">
                  <div>
                    <p className="section-eyebrow">Narrative check</p>
                    <strong>{providerCheckLabel(providerChecks.recap_narrative)}</strong>
                  </div>
                  <button className="secondary-button secondary-button--ghost" type="button" onClick={() => void onCheckProvider("recap_narrative")}>
                    Check narrative
                  </button>
                </div>
                <p className="muted-copy">
                  {providerChecks.recap_narrative?.message ?? "A quick way to confirm recap reflection is reachable before you ask for it."}
                </p>
                {providerChecks.recap_narrative?.normalized_base_url ? (
                  <div className="chip-row">
                    <span className="meta-chip">{providerChecks.recap_narrative.normalized_base_url}</span>
                  </div>
                ) : null}
              </article>
            </div>
          </section>

          {!desktop && <section className="settings-section">
            <div className="surface-panel__header surface-panel__header--stack">
              <div>
                <p className="section-eyebrow">Device</p>
                <h4>Sync readiness</h4>
              </div>
              <div className="chip-row">
                <span className="meta-chip">{syncStatus?.provider_name === "local_only" ? "Local-only sync" : "Remote sync configured"}</span>
                <span className="meta-chip">
                  {syncStatus?.current_device ? `${syncStatus.current_device.device_name} registered` : "Device not registered"}
                </span>
                {syncStatus?.last_sync_at ? <span className="meta-chip">{`Last sync ${new Date(syncStatus.last_sync_at).toLocaleString()}`}</span> : null}
              </div>
            </div>

            <div className="form-grid">
              <label className="field">
                <span>Sync provider</span>
                <input value={draft.sync_provider} onChange={(event) => setDraft({ ...draft, sync_provider: event.target.value })} />
              </label>

              <label className="field">
                <span>Auth provider</span>
                <input value={draft.auth_provider} onChange={(event) => setDraft({ ...draft, auth_provider: event.target.value })} />
              </label>

              <label className="field field--full">
                <span>Sync base URL</span>
                <input
                  value={draft.sync_base_url ?? ""}
                  onChange={(event) => setDraft({ ...draft, sync_base_url: event.target.value || null })}
                />
              </label>
            </div>

            <div className="form-actions">
              <span className="helper-text">Device registration stays optional. Normal local use does not depend on sync.</span>
              <button className="secondary-button" type="button" onClick={() => void onRegisterDevice()}>
                {syncStatus?.current_device ? "Refresh device" : "Register this device"}
              </button>
            </div>
          </section>}

          <div className="form-actions">
            <span className="helper-text" role="status">{saveMessage || "Save changes before running checks."}</span>
            <button className="primary-button" type="submit">
              Save Settings
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
