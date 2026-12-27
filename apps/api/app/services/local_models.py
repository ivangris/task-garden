from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

import httpx

from app.config import BASE_DIR, Settings
from app.providers.ollama_common import build_ollama_tags_url, normalize_ollama_base_url


PREFERRED_CHAT_MODELS = ("gemma3:4b", "llama3.1:8b", "qwen2.5:7b")
EMBEDDING_MODEL_MARKERS = ("embed", "embedding", "nomic-embed", "mxbai-embed", "bge-", "all-minilm")
REPO_ROOT = BASE_DIR
PROJECT_WHISPER_EXECUTABLE = REPO_ROOT / "tools" / "whisper.cpp" / "bin" / "Release" / "whisper-cli.exe"
PROJECT_WHISPER_MODEL = REPO_ROOT / "data" / "models" / "whisper" / "ggml-base.en.bin"


@dataclass(frozen=True)
class LocalModel:
    name: str
    provider_name: str = "ollama"
    usable_for_chat: bool = True
    size: int | None = None
    modified_at: str | None = None


@dataclass(frozen=True)
class LocalProviderDefaults:
    task_extraction_provider: str
    extraction_model: str
    recap_narrative_provider: str
    recap_model: str
    stt_provider: str
    stt_model: str
    stt_ready: bool


def is_cloud_model(name: str) -> bool:
    return bool(re.search(r"(?:^|[:/-])cloud(?:$|[:/-])", name.lower()))


def is_chat_model_name(model_name: str) -> bool:
    return not is_cloud_model(model_name) and not any(marker in model_name.lower() for marker in EMBEDDING_MODEL_MARKERS)


def select_preferred_chat_model(model_names: list[str]) -> str | None:
    chat_models = [name for name in model_names if is_chat_model_name(name)]
    if not chat_models:
        return None
    for preferred in PREFERRED_CHAT_MODELS:
        if preferred in chat_models:
            return preferred
    return sorted(chat_models)[0]


def discover_ollama_models(settings: Settings, timeout_seconds: float = 1.5) -> list[LocalModel]:
    try:
        response = httpx.get(build_ollama_tags_url(settings.ollama_base_url), timeout=timeout_seconds)
        response.raise_for_status()
        payload = response.json()
    except (httpx.HTTPError, ValueError):
        return []

    models = payload.get("models") if isinstance(payload, dict) else None
    if not isinstance(models, list):
        return []

    discovered: list[LocalModel] = []
    for item in models:
        if not isinstance(item, dict) or item.get("remote_host") or item.get("remote_model"):
            continue
        name = item.get("name")
        if not isinstance(name, str) or not name.strip():
            continue
        if is_cloud_model(name.strip()):
            continue
        discovered.append(
            LocalModel(
                name=name.strip(),
                usable_for_chat=is_chat_model_name(name),
                size=item.get("size") if isinstance(item.get("size"), int) else None,
                modified_at=item.get("modified_at") if isinstance(item.get("modified_at"), str) else None,
            )
        )
    return discovered


def resolve_whisper_cpp_paths(settings: Settings) -> tuple[str | None, str | None]:
    executable_path = settings.stt_executable_path
    model_path = settings.stt_model_path

    if not executable_path and PROJECT_WHISPER_EXECUTABLE.exists():
        executable_path = str(PROJECT_WHISPER_EXECUTABLE)
    if not model_path and PROJECT_WHISPER_MODEL.exists():
        model_path = str(PROJECT_WHISPER_MODEL)
    return executable_path, model_path


def whisper_cpp_is_ready(settings: Settings) -> bool:
    executable_path, model_path = resolve_whisper_cpp_paths(settings)
    return bool(
        executable_path
        and model_path
        and Path(executable_path).exists()
        and Path(model_path).exists()
    )


def build_local_provider_defaults(settings: Settings, ollama_models: list[LocalModel] | None = None) -> LocalProviderDefaults:
    models = ollama_models if ollama_models is not None else discover_ollama_models(settings)
    preferred_model = select_preferred_chat_model([model.name for model in models if model.usable_for_chat])
    _stt_executable_path, stt_model_path = resolve_whisper_cpp_paths(settings)
    stt_ready = whisper_cpp_is_ready(settings)
    recap_model = settings.recap_model or preferred_model or ""
    recap_provider = settings.recap_narrative_provider
    if recap_provider == "ollama" and not recap_model:
        recap_provider = "off"

    return LocalProviderDefaults(
        task_extraction_provider=settings.task_extraction_provider,
        extraction_model=settings.extraction_model or preferred_model or "",
        recap_narrative_provider=recap_provider,
        recap_model=recap_model,
        stt_provider="whisper_cpp",
        stt_model=Path(stt_model_path).name if stt_ready and stt_model_path else "",
        stt_ready=stt_ready,
    )


def normalized_ollama_base_url(settings: Settings) -> str:
    return normalize_ollama_base_url(settings.ollama_base_url)
