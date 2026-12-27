from __future__ import annotations

from typing import Any
from urllib.parse import urlsplit

import httpx

from app.config import Settings
from app.providers.extraction_common import ExtractionProviderError, ProviderTimeoutError
from app.providers.ollama import OLLAMA_PROMPT_VERSION, OLLAMA_SCHEMA_VERSION
from app.services.local_models import discover_ollama_models, whisper_cpp_is_ready
from app.services.provider_registry import build_task_extraction_provider
from app.providers.ollama_common import build_ollama_tags_url, normalize_ollama_base_url, ollama_base_url_help_text
from app.schemas.settings import ProviderCheckResponse


def _extract_model_names(payload: Any) -> list[str]:
    if not isinstance(payload, dict):
        return []
    models = payload.get("models")
    if not isinstance(models, list):
        return []
    names: list[str] = []
    for item in models:
        if isinstance(item, dict):
            name = item.get("name")
            if isinstance(name, str) and name.strip():
                names.append(name.strip())
    return names


def check_provider(settings: Settings, kind: str) -> ProviderCheckResponse:
    if kind == "stt":
        if settings.stt_provider == "local_stub":
            return ProviderCheckResponse(
                kind=kind,
                provider_name="local_stub",
                ok=True,
                model_name="deterministic-local-stub",
                message="Testing transcription mode is selected. It does not create real transcripts.",
                details={"reason": "testing_mode"},
            )
        ready = whisper_cpp_is_ready(settings)
        return ProviderCheckResponse(
            kind=kind,
            provider_name="whisper_cpp",
            ok=ready,
            model_name=settings.stt_model or None,
            message=(
                "Local transcription is ready."
                if ready
                else "Local transcription needs a whisper.cpp executable path and a local model path before recording can be transcribed."
            ),
            details={
                "reason": "ok" if ready else "not_configured",
                "executable_path": settings.stt_executable_path,
                "model_path": settings.stt_model_path,
            },
        )

    if kind == "task_extraction":
        if settings.start_mode == "manual":
            return ProviderCheckResponse(
                kind=kind, provider_name="off", ok=False,
                message="Manual mode is on. Use Ollama setup to enable suggestions.",
            )
        provider_name = settings.task_extraction_provider
        model_name = settings.extraction_model
    else:
        provider_name = settings.recap_narrative_provider
        model_name = settings.recap_model

    if provider_name == "off":
        return ProviderCheckResponse(
            kind=kind,
            provider_name=provider_name,
            ok=True,
            model_name=model_name,
            message="This provider is intentionally off.",
        )

    if provider_name == "mock":
        return ProviderCheckResponse(
            kind=kind,
            provider_name=provider_name,
            ok=True,
            model_name=model_name,
            message="Mock mode is available for local testing.",
        )

    if provider_name != "ollama":
        return ProviderCheckResponse(
            kind=kind,
            provider_name=provider_name,
            ok=False,
            model_name=model_name,
            message=f"No diagnostics are available for provider '{provider_name}' yet.",
        )

    normalized_base_url = normalize_ollama_base_url(settings.ollama_base_url)
    tags_url = build_ollama_tags_url(normalized_base_url)
    try:
        response = httpx.get(tags_url, timeout=min(settings.extraction_timeout_seconds, 8))
        response.raise_for_status()
    except httpx.TimeoutException:
        return ProviderCheckResponse(
            kind=kind,
            provider_name="ollama",
            ok=False,
            model_name=model_name,
            normalized_base_url=normalized_base_url,
            message=f"Ollama did not respond in time at {normalized_base_url}.",
            details={"reason": "provider_timeout"},
        )
    except httpx.ConnectError:
        return ProviderCheckResponse(
            kind=kind,
            provider_name="ollama",
            ok=False,
            model_name=model_name,
            normalized_base_url=normalized_base_url,
            message=f"Could not reach Ollama at {normalized_base_url}. {ollama_base_url_help_text(normalized_base_url)}",
            details={"reason": "provider_unavailable"},
        )
    except httpx.HTTPStatusError as exc:
        message = (
            f"Ollama returned HTTP {exc.response.status_code} while checking {normalized_base_url}. "
            f"{ollama_base_url_help_text(normalized_base_url)}"
            if exc.response.status_code == 404
            else f"Ollama returned HTTP {exc.response.status_code} while checking {normalized_base_url}."
        )
        return ProviderCheckResponse(
            kind=kind,
            provider_name="ollama",
            ok=False,
            model_name=model_name,
            normalized_base_url=normalized_base_url,
            message=message,
            details={"reason": "provider_unavailable", "status_code": exc.response.status_code},
        )
    except httpx.HTTPError as exc:
        return ProviderCheckResponse(
            kind=kind,
            provider_name="ollama",
            ok=False,
            model_name=model_name,
            normalized_base_url=normalized_base_url,
            message=f"Ollama health check failed: {exc}",
            details={"reason": "provider_unavailable"},
        )

    body = response.json()
    model_names = _extract_model_names(body)
    has_model = bool(model_name) and model_name in model_names
    message = (
        f"Ollama is reachable at {normalized_base_url} and model '{model_name}' is available."
        if has_model and model_name
        else f"Ollama is reachable at {normalized_base_url}, but model '{model_name}' was not listed."
        if model_name
        else "Choose an installed chat model in the Ollama setup guide."
    )
    return ProviderCheckResponse(
        kind=kind,
        provider_name="ollama",
        ok=has_model,
        model_name=model_name,
        normalized_base_url=normalized_base_url,
        message=message,
        details={"reason": "ok" if has_model else "model_missing", "available_models": model_names[:12]},
    )


def test_local_extraction(settings: Settings, model_name: str) -> ProviderCheckResponse:
    """Probe the actual structured extraction path without creating an entry or a batch."""
    result = ProviderCheckResponse(
        kind="task_extraction", provider_name="ollama", model_name=model_name, ok=False,
        message="Start Ollama, download a local chat model and refresh the list.",
    )
    address = urlsplit(settings.ollama_base_url)
    if address.hostname not in {"localhost", "127.0.0.1", "::1"} or address.scheme not in {"http", "https"}:
        result.message = "For guided setup, save a local Ollama address in Settings first."
        return result
    if settings.env != "desktop" and not any(m.name == model_name and m.usable_for_chat for m in discover_ollama_models(settings)):
        return result
    try:
        provider = build_task_extraction_provider(settings.model_copy(update={
            "task_extraction_provider": "ollama", "extraction_model": model_name,
        }))
        sample = provider.extract_tasks("Water the basil tomorrow.", OLLAMA_SCHEMA_VERSION, OLLAMA_PROMPT_VERSION)
        if not any(task.title.strip() for task in sample.candidates):
            result.message = "No task was suggested. Try another local chat model."
            return result
    except ProviderTimeoutError:
        result.message = "The model took too long. Retry after it loads, or use a smaller model."
        return result
    except (ExtractionProviderError, ValueError, httpx.HTTPError):
        result.message = "No usable response. Check that the model runs in Ollama or choose another chat model."
        return result
    result.ok = True
    result.message = "Your model returned a task suggestion. The test wasn't saved."
    return result
