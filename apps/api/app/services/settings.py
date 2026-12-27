from fastapi import HTTPException

from app.config import Settings
from app.providers.ollama_common import normalize_ollama_base_url
from app.repositories.interfaces import SettingsRepository
from app.schemas.settings import AppSettingsResponse, UpdateSettingsRequest
from app.services.local_models import build_local_provider_defaults, discover_ollama_models, resolve_whisper_cpp_paths


SETTING_KEYS = (
    "start_mode",
    "local_only_mode",
    "cloud_enabled",
    "stt_provider",
    "task_extraction_provider",
    "recap_narrative_provider",
    "sync_provider",
    "auth_provider",
    "stt_model",
    "extraction_model",
    "recap_model",
    "ollama_base_url",
    "extraction_timeout_seconds",
    "sync_base_url",
    "stt_executable_path",
    "stt_model_path",
)


def get_settings_payload(settings_repo: SettingsRepository, defaults: Settings) -> AppSettingsResponse:
    stored = settings_repo.get_local_settings()
    base_url = normalize_ollama_base_url(stored.get("ollama_base_url", defaults.ollama_base_url))
    needs_model = (
        (not stored.get("extraction_model") and stored.get("start_mode") != "manual")
        or (not stored.get("recap_model") and stored.get("recap_narrative_provider") != "off")
    )
    discovered_models = (
        discover_ollama_models(defaults.model_copy(update={"ollama_base_url": base_url}))
        if defaults.auto_configure_local_defaults and needs_model else []
    )
    local_defaults = build_local_provider_defaults(defaults, discovered_models)

    extraction_provider = stored.get("task_extraction_provider", local_defaults.task_extraction_provider)
    if extraction_provider == "local_stub":
        extraction_provider = "mock"

    recap_provider = stored.get("recap_narrative_provider", local_defaults.recap_narrative_provider)

    stt_executable_path = stored.get("stt_executable_path", defaults.stt_executable_path)
    stt_model_path = stored.get("stt_model_path", defaults.stt_model_path)
    stt_executable_path, stt_model_path = resolve_whisper_cpp_paths(
        defaults.model_copy(update={"stt_executable_path": stt_executable_path, "stt_model_path": stt_model_path})
    )
    stt_defaults = defaults.model_copy(update={"stt_executable_path": stt_executable_path, "stt_model_path": stt_model_path})
    stt_local_defaults = build_local_provider_defaults(stt_defaults, discovered_models)
    default_stt_provider = defaults.stt_provider if defaults.stt_provider == "local_stub" else stt_local_defaults.stt_provider
    stored_stt_provider = stored.get("stt_provider", default_stt_provider)
    stt_provider = "local_stub" if stored_stt_provider == "local_stub" else "whisper_cpp"

    merged = {
        "start_mode": stored.get("start_mode"),
        "local_only_mode": stored.get("local_only_mode", defaults.local_only_mode),
        "cloud_enabled": stored.get("cloud_enabled", defaults.cloud_enabled),
        "stt_provider": stt_provider,
        "task_extraction_provider": extraction_provider,
        "recap_narrative_provider": recap_provider,
        "sync_provider": stored.get("sync_provider", defaults.sync_provider),
        "auth_provider": stored.get("auth_provider", defaults.auth_provider),
        "stt_model": "" if stored.get("stt_model") == "whisper-local-placeholder" else stored.get("stt_model", stt_local_defaults.stt_model),
        "extraction_model": stored.get("extraction_model") or local_defaults.extraction_model,
        "recap_model": stored.get("recap_model") or local_defaults.recap_model,
        "ollama_base_url": base_url,
        "extraction_timeout_seconds": stored.get("extraction_timeout_seconds", defaults.extraction_timeout_seconds),
        "sync_base_url": stored.get("sync_base_url", defaults.sync_base_url),
        "stt_executable_path": stt_executable_path,
        "stt_model_path": stt_model_path,
        "stt_ready": stt_local_defaults.stt_ready,
    }
    return AppSettingsResponse(**merged)


def update_settings_payload(
    payload: UpdateSettingsRequest,
    settings_repo: SettingsRepository,
    defaults: Settings,
) -> AppSettingsResponse:
    values = payload.model_dump(exclude_unset=True)
    filtered = {key: value for key, value in values.items() if key in SETTING_KEYS}
    if filtered.get("task_extraction_provider") == "local_stub":
        filtered["task_extraction_provider"] = "mock"
    if "ollama_base_url" in filtered and filtered["ollama_base_url"] is not None:
        filtered["ollama_base_url"] = normalize_ollama_base_url(filtered["ollama_base_url"])
        if defaults.env == "desktop" and filtered["ollama_base_url"] != defaults.ollama_base_url:
            raise HTTPException(status_code=422, detail="The desktop app uses the local Ollama server.")
    if filtered:
        settings_repo.save_local_settings(filtered)
    return get_settings_payload(settings_repo, defaults)
