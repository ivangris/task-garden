import type { InferenceProvider, Suggestion } from "../src/lib/inference";
import recordings from "./recordings.json";

export const examples = {
  note: recordings.note.input,
  voice: recordings.voice.input,
  week: recordings.week.input,
};

export const provenance = {
  model: recordings.model,
  transcriber: recordings.voice.transcriber,
  script: recordings.voice.script,
  extraction: recordings.extractionPrompt,
  schema: recordings.schema,
  narrative: recordings.week.prompt,
};

export const priorities = ["low", "medium", "high", "critical"] as const;
export const efforts = ["small", "medium", "large"] as const;
const energies = ["low", "medium", "high"] as const;

function member<T extends string>(choices: readonly T[], value: string): value is T {
  return choices.some((choice) => choice === value);
}

function suggestion(row: (typeof recordings.note.candidates)[number]): Suggestion {
  if (!row.title.trim() || row.title.length > 255 || !member(priorities, row.priority)
    || !member(efforts, row.effort) || !member(energies, row.energy)) {
    throw new Error("Invalid recording.");
  }
  return { ...row, priority: row.priority, effort: row.effort, energy: row.energy };
}

export const replay: InferenceProvider = {
  async extractEntry(id) {
    if (id !== "voice" && id !== "note") throw new Error("No matching note.");
    return { candidates: recordings[id].candidates.map(suggestion) };
  },
  async generateRecapNarrative(id) {
    if (id !== "week") throw new Error("No matching recap.");
    return { narrative_text: recordings.week.text };
  },
};
