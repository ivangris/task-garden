import { useEffect, useMemo, useState } from "react";
import { Flower2, FolderKanban, Inbox, ListChecks, Mic2, Settings as SettingsIcon, Sprout, Trophy } from "lucide-react";

import { CaptureScreen } from "../screens/CaptureScreen";
import { FirstRun } from "../screens/FirstRun";
import { GardenScreen } from "../screens/GardenScreen";
import { ProjectsScreen } from "../screens/ProjectsScreen";
import { RecapsScreen } from "../screens/RecapsScreen";
import { SettingsScreen } from "../screens/SettingsScreen";
import { TaskScreen } from "../screens/TaskScreen";
import { currentScreen, navigate, navItems } from "../../features/navigation/nav-items";
import { api } from "../../lib/api";
import type { PrivateInference } from "../../lib/inference";
import type {
  CurrentRecommendations,
  ConfirmExtractionCandidateInput,
  CreateEntryInput,
  CreateProjectInput,
  CreateTaskInput,
  DataBackup,
  DataSafetyStatus,
  DeleteProjectMode,
  ExtractionBatch,
  GardenOverview,
  GardenTilesPayload,
  LocalModelsResult,
  NavScreen,
  ProviderCheckResult,
  Project,
  RawEntry,
  RecapPeriod,
  RecapPeriodType,
  RestoreDataBackupResult,
  Settings,
  SyncStatus,
  Task,
  TranscriptionResult,
  UpdateProjectInput,
  UpdateTaskInput,
  WeeklyPreview,
} from "../../lib/types";
import { applyTaskFilters, projectNameMap, tasksForScreen, type TaskFilters } from "../../features/tasks/task-utils";

const DEVICE_STORAGE_KEY = "task-garden-device-id";

function shellToneForStage(stageKey: string | undefined): "desert" | "recovering" | "healthy" | "lush" {
  if (stageKey === "lush_oasis") {
    return "lush";
  }
  if (stageKey === "healthy_garden") {
    return "healthy";
  }
  if (stageKey === "recovering_plot") {
    return "recovering";
  }
  return "desert";
}

const taskScreenCopy: Record<Exclude<NavScreen, "capture" | "projects" | "garden" | "recaps" | "settings">, { title: string; subtitle: string }> = {
  inbox: { title: "Inbox", subtitle: "New tasks, quick adds, and completed work when you need it." },
  planning: { title: "Tasks", subtitle: "Filter active work by date, status, and project." },
};

function navIconFor(id: string): JSX.Element {
  const iconProps = { "aria-hidden": true };
  switch (id) {
    case "capture":
      return <Mic2 {...iconProps} />;
    case "inbox":
      return <Inbox {...iconProps} />;
    case "planning":
      return <ListChecks {...iconProps} />;
    case "projects":
      return <FolderKanban {...iconProps} />;
    case "garden":
      return <Sprout {...iconProps} />;
    case "recaps":
      return <Trophy {...iconProps} />;
    case "settings":
      return <SettingsIcon {...iconProps} />;
    default:
      return <Flower2 {...iconProps} />;
  }
}

export function AppShell({ inference = api }: { inference?: PrivateInference }): JSX.Element {
  const [activeItemId, setActiveItemId] = useState<NavScreen>(currentScreen);
  const [entries, setEntries] = useState<RawEntry[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [welcome, setWelcome] = useState(false);
  const [settings, setSettings] = useState<Settings | null>(null);
  const [dataSafety, setDataSafety] = useState<DataSafetyStatus | null>(null);
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [providerChecks, setProviderChecks] = useState<Partial<Record<"task_extraction" | "recap_narrative" | "stt", ProviderCheckResult>>>({});
  const [localModels, setLocalModels] = useState<LocalModelsResult | null>(null);
  const [gardenOverview, setGardenOverview] = useState<GardenOverview | null>(null);
  const [gardenTiles, setGardenTiles] = useState<GardenTilesPayload | null>(null);
  const [currentRecommendations, setCurrentRecommendations] = useState<CurrentRecommendations | null>(null);
  const [weeklyPreview, setWeeklyPreview] = useState<WeeklyPreview | null>(null);
  const [recaps, setRecaps] = useState<Partial<Record<RecapPeriodType, RecapPeriod>>>({});
  const [activeExtraction, setActiveExtraction] = useState<ExtractionBatch | null>(null);
  const [captureKey, setCaptureKey] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [filters, setFilters] = useState<TaskFilters>({ status: "all", projectId: "all", dateRange: "all_active" });
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingRecaps, setIsLoadingRecaps] = useState(false);
  const [isGeneratingNarrative, setIsGeneratingNarrative] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    const storedDeviceId = window.localStorage.getItem(DEVICE_STORAGE_KEY);
    api.setDeviceId(storedDeviceId);
  }, []);

  useEffect(() => {
    function followLocation() {
      setActiveItemId(currentScreen());
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", followLocation);
    return () => window.removeEventListener("hashchange", followLocation);
  }, []);

  useEffect(() => {
    const label = navItems.find((item) => item.id === activeItemId)?.label;
    document.title = `${label} | Task Garden`;
    document.querySelector(".nav-item--active")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activeItemId]);

  async function loadAll(showLoading = true): Promise<void> {
    if (showLoading) {
      setIsLoading(true);
    }
    setLoadFailed(false);
    setErrorMessage(null);
    try {
      const storedDeviceId = window.localStorage.getItem(DEVICE_STORAGE_KEY) ?? undefined;
      const [entryData, taskData, projectData, settingsData] = await Promise.all([
        api.listEntries(), api.listTasks(), api.listProjects(), api.getSettings(),
      ]);
      setEntries(entryData.items);
      setTasks(taskData.items);
      setProjects(projectData.items);
      setSettings(settingsData);
      if (showLoading && !window.location.hash) {
        const empty = !entryData.items.length && !taskData.items.length && !projectData.items.length;
        setWelcome(empty && !settingsData.start_mode && settingsData.task_extraction_provider !== "mock");
        if (settingsData.start_mode === "manual") navigate("inbox");
      }
      // An unavailable optional service shouldn't take down the task list.
      const extras = await Promise.allSettled([
        api.getSyncStatus(storedDeviceId).then(setSyncStatus),
        api.listLocalModels().then(setLocalModels),
        api.getDataSafety().then(setDataSafety),
        api.getGardenState().then(setGardenOverview),
        refreshPlanning(),
      ]);
      if (extras.some((result) => result.status === "rejected")) {
        setErrorMessage("Some workspace details couldn't load. Your tasks are still available.");
      }
    } catch (error) {
      setLoadFailed(true);
      setErrorMessage("Could not load Task Garden. Check the API and try again.");
    } finally {
      if (showLoading) {
        setIsLoading(false);
      }
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  useEffect(() => {
    if (activeItemId === "garden" && !isLoading && !loadFailed) {
      void handleRecomputeGarden();
    }
  }, [activeItemId, isLoading, loadFailed]);

  useEffect(() => {
    if (!loadFailed && activeItemId === "recaps" && !isLoading && Object.keys(recaps).length === 0 && !isLoadingRecaps) {
      void handleGenerateAllRecaps();
    }
  }, [activeItemId, isLoading, loadFailed]);

  useEffect(() => {
    setFilters({
      status: activeItemId === "inbox" ? "inbox" : "all",
      projectId: "all",
      dateRange: "all_active",
    });
  }, [activeItemId]);

  const visibleTasks = useMemo(() => {
    const scoped = tasksForScreen(activeItemId, tasks);
    return applyTaskFilters(scoped, filters);
  }, [activeItemId, filters, tasks]);

  const countsByProject = useMemo(() => projectNameMap(projects), [projects]);
  const shellTone = shellToneForStage(gardenOverview?.state.stage_key);

  async function handleCreateEntry(payload: CreateEntryInput): Promise<RawEntry> {
    try {
      const entry = await api.createEntry(payload);
      setEntries((current) => [entry, ...current]);
      setActionNotice(null);
      setErrorMessage(null);
      return entry;
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to save raw entry.");
      throw error;
    }
  }

  async function handleArchiveEntry(entryId: string): Promise<void> {
    const archived = await api.archiveEntry(entryId);
    setEntries((current) => current.filter((entry) => entry.id !== archived.id));
    setActionNotice("Entry archived.");
  }

  async function handleTranscribeAudio(audioBlob: Blob, fileName?: string): Promise<TranscriptionResult> {
    const shellEntry = await api.createAudioEntry();
    const result = await api.transcribeEntryAudio(shellEntry.id, audioBlob, fileName);
    setEntries((current) => [result.raw_entry, ...current]);
    setActionNotice(null);
    return result;
  }

  async function handleRunExtract(entryId: string): Promise<void> {
    try {
      const extraction = await inference.extractEntry(entryId);
      setActiveExtraction(extraction);
      setActionNotice(null);
      setErrorMessage(null);
    } catch (error) {
      setActiveExtraction(null);
      setErrorMessage(error instanceof Error ? error.message : "Extraction failed.");
      throw error;
    }
  }

  async function handleConfirmExtraction(extractionId: string, candidates: ConfirmExtractionCandidateInput[]): Promise<void> {
    try {
      const result = await api.confirmExtraction(extractionId, candidates);
      setActiveExtraction(null);
      setCaptureKey((key) => key + 1);
      setErrorMessage(null);
      setActionNotice(`${result.accepted_count} task${result.accepted_count === 1 ? "" : "s"} added to Inbox.`);
      if (currentScreen() === "capture") navigate("inbox");
      await refreshAfterTaskChange();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to confirm extraction.");
      throw error;
    }
  }

  async function refreshPlanning(): Promise<void> {
    const [recommendations, preview] = await Promise.all([
      api.getCurrentRecommendations(), api.createWeeklyPreview(),
    ]);
    setCurrentRecommendations(recommendations);
    setWeeklyPreview(preview);
  }

  async function refreshAfterTaskChange(): Promise<void> {
    // Mutations have already committed. Don't ask the user to repeat a write
    // if refreshing a secondary view fails.
    setRecaps({});
    const results = await Promise.allSettled([
      api.listTasks().then(({ items }) => setTasks(items)),
      refreshPlanning(),
      handleRecomputeGarden(),
    ]);
    if (results.some((result) => result.status === "rejected")) {
      setErrorMessage("Changes saved. Refresh to reload the latest workspace details.");
    }
  }

  async function handleCreateTask(payload: CreateTaskInput): Promise<void> {
    const created = await api.createTask(payload);
    setFilters({ status: created.status, projectId: created.project_id ?? "all", dateRange: "all_active" });
    setActionNotice("Task added.");
    await refreshAfterTaskChange();
  }

  async function updateTask(change: Promise<Task>): Promise<void> {
    try {
      const updated = await change;
      setTasks((items) => items.map((task) => task.id === updated.id ? updated : task));
      setErrorMessage(null);
      await refreshAfterTaskChange();
    } catch {
      setErrorMessage("Could not save this task. Please try again.");
    }
  }

  function handlePatchTask(taskId: string, payload: UpdateTaskInput): Promise<void> {
    return updateTask(api.patchTask(taskId, payload));
  }

  async function handleCreateProject(payload: CreateProjectInput): Promise<void> {
    const project = await api.createProject(payload);
    setProjects((current) => [...current, project].sort((a, b) => a.name.localeCompare(b.name)));
    const [recommendationData, weeklyPreviewData] = await Promise.all([
      api.getCurrentRecommendations(),
      api.createWeeklyPreview(),
    ]);
    setCurrentRecommendations(recommendationData);
    setWeeklyPreview(weeklyPreviewData);
    setActionNotice("Project saved.");
  }

  async function handleUpdateProject(projectId: string, payload: UpdateProjectInput): Promise<void> {
    const updated = await api.patchProject(projectId, payload);
    setProjects((current) => current.map((project) => (project.id === updated.id ? updated : project)).sort((a, b) => a.name.localeCompare(b.name)));
    setActionNotice("Project updated.");
  }

  async function handleDeleteProject(projectId: string, taskMode: DeleteProjectMode): Promise<void> {
    const result = await api.deleteProject(projectId, taskMode);
    setProjects((items) => items.filter((project) => project.id !== projectId));
    await refreshAfterTaskChange();
    setActionNotice(
      taskMode === "delete"
        ? `Project deleted with ${result.affected_task_count} task${result.affected_task_count === 1 ? "" : "s"}.`
        : `Project deleted. ${result.affected_task_count} task${result.affected_task_count === 1 ? "" : "s"} kept unassigned.`,
    );
  }

  async function handleSaveSettings(payload: Partial<Settings>): Promise<void> {
    const updated = await api.patchSettings(payload);
    setSettings(updated);
    setProviderChecks({});
    if (payload.ollama_base_url && payload.ollama_base_url !== settings?.ollama_base_url) {
      setLocalModels(null);
      void handleRefreshLocalModels().catch(() => setErrorMessage("Refresh models to check the new address."));
    }
    const storedDeviceId = window.localStorage.getItem(DEVICE_STORAGE_KEY) ?? undefined;
    void api.getSyncStatus(storedDeviceId).then(setSyncStatus).catch(() => setSyncStatus(null));
  }

  async function finishSetup(model?: string): Promise<void> {
    await handleSaveSettings(model ? {
      start_mode: "ollama", task_extraction_provider: "ollama", extraction_model: model,
      ...(welcome ? { recap_narrative_provider: "ollama", recap_model: model } : {}),
    } : { start_mode: "manual", recap_narrative_provider: "off" });
    setWelcome(false);
    navigate(model ? "capture" : "inbox");
    setActionNotice(model
      ? "Ollama connected. Write a note, then review the tasks it suggests."
      : "Start with Add manually. Complete a task to see your garden grow.");
  }

  async function handleCheckProvider(kind: "task_extraction" | "recap_narrative" | "stt"): Promise<void> {
    const result = await api.checkProvider(kind);
    setProviderChecks((current) => ({ ...current, [kind]: result }));
  }

  async function handleRefreshLocalModels(): Promise<void> {
    setLocalModels(await api.listLocalModels());
  }

  async function handleCreateDataBackup(): Promise<DataBackup> {
    const backup = await api.createDataBackup();
    setDataSafety(await api.getDataSafety());
    setActionNotice("Local backup created.");
    return backup;
  }

  async function handleRestoreDataBackup(backupName: string): Promise<RestoreDataBackupResult> {
    const result = await api.restoreDataBackup(backupName);
    setActiveExtraction(null);
    setCaptureKey((key) => key + 1);
    setRecaps({});
    await loadAll(false);
    setActionNotice("Local data restored from backup.");
    return result;
  }

  async function handleRegisterDevice(): Promise<void> {
    const existingDeviceId = window.localStorage.getItem(DEVICE_STORAGE_KEY) ?? undefined;
    const device = await api.registerDevice({
      device_id: existingDeviceId,
      device_name: window.navigator.platform.includes("Win") ? "Windows Desk" : "Task Garden Device",
      platform: window.navigator.platform || "desktop",
      app_version: "0.1.0",
    });
    window.localStorage.setItem(DEVICE_STORAGE_KEY, device.id);
    api.setDeviceId(device.id);
    setSyncStatus(await api.getSyncStatus(device.id));
  }

  async function handleRecomputeGarden(): Promise<void> {
    try {
      const overview = await api.recomputeGarden();
      const tilesPayload = await api.getGardenTiles();
      setGardenOverview(overview);
      setGardenTiles(tilesPayload);
    } catch {
      setErrorMessage("The garden couldn't refresh. Your tasks are still available.");
    }
  }

  async function handleGenerateRecap(periodType: RecapPeriodType): Promise<void> {
    setIsLoadingRecaps(true);
    try {
      const generated =
        periodType === "weekly"
          ? await api.generateWeeklyRecap()
          : periodType === "monthly"
            ? await api.generateMonthlyRecap()
            : await api.generateYearlyRecap();
      const recap = await api.getRecap(generated.id);
      setRecaps((current) => ({ ...current, [periodType]: recap }));
      setErrorMessage(null);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to generate recap.");
      throw error;
    } finally {
      setIsLoadingRecaps(false);
    }
  }

  async function handleGenerateAllRecaps(): Promise<void> {
    setIsLoadingRecaps(true);
    try {
      const [generatedWeekly, generatedMonthly, generatedYearly] = await Promise.all([
        api.generateWeeklyRecap(),
        api.generateMonthlyRecap(),
        api.generateYearlyRecap(),
      ]);
      const [weekly, monthly, yearly] = await Promise.all([
        api.getRecap(generatedWeekly.id),
        api.getRecap(generatedMonthly.id),
        api.getRecap(generatedYearly.id),
      ]);
      setRecaps({ weekly, monthly, yearly });
      setErrorMessage(null);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to generate recaps.");
    } finally {
      setIsLoadingRecaps(false);
    }
  }

  async function handleGenerateNarrative(periodType: RecapPeriodType): Promise<void> {
    let recap = recaps[periodType];
    if (!recap) {
      const generated =
        periodType === "weekly"
          ? await api.generateWeeklyRecap()
          : periodType === "monthly"
            ? await api.generateMonthlyRecap()
            : await api.generateYearlyRecap();
      recap = await api.getRecap(generated.id);
      setRecaps((current) => ({ ...current, [periodType]: recap }));
    }

    setIsGeneratingNarrative(true);
    try {
      const narrative = await inference.generateRecapNarrative(recap.id);
      setRecaps((current) => ({
        ...current,
        [periodType]: current[periodType]
          ? {
              ...current[periodType],
              narrative,
            }
          : current[periodType],
      }));
      setErrorMessage(null);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Unable to generate recap narrative.");
      throw error;
    } finally {
      setIsGeneratingNarrative(false);
    }
  }

  function renderScreen(): JSX.Element | null {
    if (isLoading) {
      return (
        <section className="workspace">
          <section className="surface-panel">
            <p className="empty-state">Loading workspace...</p>
          </section>
        </section>
      );
    }

    if (loadFailed) return null;

    switch (activeItemId) {
      case "capture":
        return null;
      case "projects":
        return (
          <ProjectsScreen
            projects={projects}
            tasks={tasks}
            onCreateProject={handleCreateProject}
            onUpdateProject={handleUpdateProject}
            onDeleteProject={handleDeleteProject}
          />
        );
      case "garden":
        return <GardenScreen overview={gardenOverview} tilesPayload={gardenTiles} onRecompute={handleRecomputeGarden} />;
      case "recaps":
        return (
          <RecapsScreen
            recaps={recaps}
            isLoading={isLoadingRecaps}
            isGeneratingNarrative={isGeneratingNarrative}
            onGenerate={handleGenerateRecap}
            onGenerateNarrative={handleGenerateNarrative}
          />
        );
      case "settings":
        return (
          <SettingsScreen
            settings={settings}
            dataSafety={dataSafety}
            syncStatus={syncStatus}
            providerChecks={providerChecks}
            localModels={localModels}
            onSave={handleSaveSettings}
            onFinishSetup={finishSetup}
            onRegisterDevice={handleRegisterDevice}
            onCheckProvider={handleCheckProvider}
            onRefreshLocalModels={handleRefreshLocalModels}
            onCreateDataBackup={handleCreateDataBackup}
            onRestoreDataBackup={handleRestoreDataBackup}
          />
        );
      case "inbox":
      case "planning":
        return (
          <TaskScreen
            title={taskScreenCopy[activeItemId].title}
            subtitle={taskScreenCopy[activeItemId].subtitle}
            tasks={visibleTasks.map((task) => ({ ...task, project_name: task.project_name ?? countsByProject[task.project_id ?? ""] ?? null }))}
            projects={projects}
            recommendations={activeItemId === "planning" ? currentRecommendations : null}
            weeklyPreview={activeItemId === "planning" ? weeklyPreview : null}
            filters={filters}
            allowManualCreate={activeItemId === "inbox"}
            onFiltersChange={setFilters}
            onCreateTask={handleCreateTask}
            onStatusChange={(taskId, status) => handlePatchTask(taskId, { status })}
            onComplete={(id) => updateTask(api.completeTask(id))}
            onReopen={(id) => updateTask(api.reopenTask(id))}
            onProjectChange={(taskId, projectId) => handlePatchTask(taskId, { project_id: projectId || null })}
            onDueDateChange={(taskId, dueDate) => handlePatchTask(taskId, { due_date: dueDate })}
          />
        );

    }
  }

  if (isLoading && !window.location.hash) {
    return <main className="first-run"><div className="first-run__page" role="status">Opening Task Garden...</div></main>;
  }
  if (welcome && settings && !loadFailed) {
    return <FirstRun settings={settings} models={localModels} onRefresh={handleRefreshLocalModels} onFinish={finishSetup} />;
  }

  return (
    <div className={`app-shell app-shell--${shellTone}`}>
      <header className="topbar" aria-label="Primary">
        <nav className="topbar__nav" aria-label="Main navigation">
          <span className="topbar__brand"><Sprout aria-hidden="true" />Task Garden</span>
          {navItems.map((item) => (
            <button
              key={item.id}
              className={`nav-item${item.id === activeItemId ? " nav-item--active" : ""}`}
              aria-current={item.id === activeItemId ? "page" : undefined}
              onClick={() => {
                setActionNotice(null);
                navigate(item.id);
              }}
              type="button"
            >
              <span className="nav-item__label-row">
                <span className="nav-item__icon">{navIconFor(item.id)}</span>
                <span className="nav-item__label">{item.label}</span>
              </span>
            </button>
          ))}
        </nav>
      </header>

      <main className="content" aria-label={navItems.find((item) => item.id === activeItemId)?.label}>
        {errorMessage ? <div className="error-banner" role="alert">
          {errorMessage}
          {loadFailed && <button className="secondary-button" onClick={() => void loadAll()}>Retry</button>}
        </div> : null}
        {actionNotice ? (
          <div className="info-banner info-banner--global" role="status">
            <span>{actionNotice}</span>
            <button className="secondary-button secondary-button--ghost" type="button" onClick={() => setActionNotice(null)}>
              Dismiss
            </button>
          </div>
        ) : null}
        {!isLoading && !loadFailed && (
          <div hidden={activeItemId !== "capture"}>
            <CaptureScreen
              key={captureKey}
              canExtract={settings?.start_mode !== "manual" && Boolean(settings?.task_extraction_provider === "mock" || settings?.extraction_model)}
              canRecord={Boolean(settings?.stt_ready || settings?.stt_provider === "local_stub")}
              visible={activeItemId === "capture"}
              entries={entries}
              activeExtraction={activeExtraction}
              onCreateEntry={handleCreateEntry}
              onTranscribeAudio={handleTranscribeAudio}
              onRunExtract={handleRunExtract}
              onConfirmExtraction={handleConfirmExtraction}
              onArchiveEntry={handleArchiveEntry}
              onNewNote={() => {
                setActiveExtraction(null);
                setCaptureKey((key) => key + 1);
                setErrorMessage(null);
              }}
            />
          </div>
        )}
        {renderScreen()}
      </main>
    </div>
  );
}
