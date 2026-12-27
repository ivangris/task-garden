import type { ExtractionBatch, ExtractionCandidate, RecapNarrative } from "./types";

export type Suggestion = Pick<ExtractionCandidate, "title" | "priority" | "effort" | "energy" | "source_excerpt">;

// Only require fields common to a recorded response and a full API result.
// Live clients retain the richer concrete type for history and confirmation.
export interface InferenceProvider<
  Batch extends { candidates: Suggestion[] } = { candidates: Suggestion[] },
  Story extends Pick<RecapNarrative, "narrative_text"> = Pick<RecapNarrative, "narrative_text">,
> {
  extractEntry(entryId: string): Promise<Batch>;
  generateRecapNarrative(periodId: string): Promise<Story>;
}

// The consumer knows the source ID, not where inference happens. Neither
// operation grants the provider the ability to confirm a task.
export type PrivateInference = InferenceProvider<ExtractionBatch, RecapNarrative>;
