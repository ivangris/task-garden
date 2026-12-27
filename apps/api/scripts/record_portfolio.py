"""Record only the fictional portfolio examples. Never load application settings or a DB."""

import json
import os
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

import httpx

from app.providers.local_stt import WhisperCppSTTProvider
from app.providers.ollama import OLLAMA_PROMPT_VERSION, OLLAMA_SCHEMA_VERSION, OllamaExtractionProvider
from app.providers.recap_ollama import OLLAMA_RECAP_PROMPT_VERSION, OllamaRecapNarrativeProvider
from app.schemas.recaps import RecapPeriodResponse
from app.services.extractions import _normalize_provider_candidate
from app.services.recap_narratives import build_recap_narrative_summary


ROOT = Path(__file__).resolve().parents[3]
LOCAL = "http://127.0.0.1:11434"
MODEL = "gemma3:4b"
NOTE = (
    "Almost ready to launch the field guide! Send the cover proof to Mira, "
    "fix the map on the mobile site, and schedule the launch email. "
    "The map is the priority."
)
VOICE = (
    "For the night market, order fifty paper bags. Wait, make that fifteen, not fifty. "
    "And ask June to bring the lanterns. The table is already booked."
)


def transcribe() -> str:
    """Synthesize the fixed script locally with Windows speech, not a real microphone."""
    whisper = WhisperCppSTTProvider(
        str(ROOT / "tools/whisper.cpp/bin/Release/whisper-cli.exe"),
        str(ROOT / "data/models/whisper/ggml-base.en.bin"),
    )
    with TemporaryDirectory() as folder:
        path = Path(folder) / "fiction.wav"
        subprocess.run([
            "powershell.exe", "-NoProfile", "-NonInteractive", "-Command", """
            $ErrorActionPreference = 'Stop'
            Add-Type -AssemblyName System.Speech
            $speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
            $format = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000,16,1)
            $speaker.SetOutputToWaveFile($env:DEMO_WAV, $format)
            $speaker.Speak($env:DEMO_LINE)
            $speaker.Dispose()
            """
        ], env={**os.environ, "DEMO_WAV": str(path), "DEMO_LINE": VOICE}, check=True)
        return whisper.transcribe(str(path)).text


def weekly_summary() -> dict:
    # A fixed fictional snapshot, independent of any visitor's checkbox state.
    metrics = {
        "total_tasks_completed": 8, "active_days": 4, "completion_rate": 80,
        "xp_gained": 184, "unlocks_earned": 3, "overdue_recovered_count": 1,
        "garden_health_delta": 31,
    }
    snapshot = RecapPeriodResponse.model_validate({
        "id": "example", "period_type": "weekly", "period_label": "May 11-17, 2026",
        "window_start": "2026-05-11T00:00:00Z", "window_end": "2026-05-17T23:59:59Z",
        "generated_at": "2026-05-17T23:59:59Z",
        "metrics": [
            *({"metric_key": key, "numeric_value": value} for key, value in metrics.items()),
            {"metric_key": "garden_stage_change", "text_value": "neglected_desert->healthy_garden"},
            {"metric_key": "biggest_completed_task", "text_value": "Illustrate the field guide cover"},
        ],
        "cards": [], "project_summaries": [], "milestones": [], "streak_summary": None,
    })
    return build_recap_narrative_summary(snapshot)


def record() -> dict:
    for key in list(os.environ):
        if key.lower() in {"http_proxy", "https_proxy", "all_proxy"}:
            del os.environ[key]
    tags = httpx.get(f"{LOCAL}/api/tags", trust_env=False, timeout=10).raise_for_status().json()
    if not any(m["name"] == MODEL and not m.get("remote_host") for m in tags["models"]):
        raise RuntimeError(f"Expected a local install of {MODEL}; no remote or mock fallback.")
    extraction = OllamaExtractionProvider(base_url=LOCAL, model_name=MODEL, timeout_seconds=180)
    narration = OllamaRecapNarrativeProvider(base_url=LOCAL, model_name=MODEL, timeout_seconds=180)

    def extract(text: str) -> dict:
        result = extraction.extract_tasks(text, OLLAMA_SCHEMA_VERSION, OLLAMA_PROMPT_VERSION)
        if not result.candidates:
            raise ValueError("Expected reviewable suggestions.")
        rows = []
        for candidate in result.candidates:
            item = _normalize_provider_candidate(text, candidate)
            rows.append({
                "title": item.title, "priority": item.priority, "effort": item.effort,
                "energy": item.energy, "source_excerpt": item.source_excerpt,
            })
        return {"input": text, "candidates": rows}

    transcript = transcribe()
    summary = weekly_summary()
    return {
        "model": MODEL, "extractionPrompt": OLLAMA_PROMPT_VERSION, "schema": OLLAMA_SCHEMA_VERSION,
        "note": extract(NOTE),
        "voice": {"script": VOICE, "transcriber": "whisper.cpp base.en", **extract(transcript)},
        "week": {
            "input": summary, "prompt": OLLAMA_RECAP_PROMPT_VERSION,
            "text": narration.generate_narrative(summary, OLLAMA_RECAP_PROMPT_VERSION).narrative_text,
        },
    }


if __name__ == "__main__":
    result = record()
    dest = ROOT / "output/portfolio-recordings.json"
    dest.parent.mkdir(exist_ok=True)
    dest.write_text(json.dumps(result, indent=2, allow_nan=False) + "\n", encoding="utf-8")
    print("Review output/portfolio-recordings.json before promoting it into the demo.")
