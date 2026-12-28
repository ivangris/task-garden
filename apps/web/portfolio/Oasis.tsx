import { useState } from "react";
import { Pause, Play } from "lucide-react";
import { SpringLife } from "../src/features/garden/SpringLife";
import { sunstone } from "../src/features/garden/asset-manifest.json";
import "../src/features/garden/sunstone.css";

const art = import.meta.glob("../public/assets/sunstone/{dry-basin,first-water,new-growth,superbloom}.webp", {
  eager: true, query: "?url", import: "default",
}) as Record<string, string>;
export const stages = ["desert", "recovering", "healthy", "lush"] as const;

export function Oasis({ index, onPreview }: { index: number; onPreview?: (value: number) => void }) {
  const [paused, pause] = useState(false);
  const stage = stages[index];
  return (
    <section className="garden-renderer landscape" data-paused={paused} aria-label="Sunstone Spring">
      <div className="spring-canvas">
        {stages.map(key => (
          <img key={key} className="spring-painting" data-visible={key === stage}
            alt="" src={art["../public" + sunstone[key].src]} />
        ))}
        <SpringLife stage={stage} restored={index >= 2} />
      </div>
      <button className="icon pause" onClick={() => pause(!paused)}
        aria-label={paused ? "Play garden animation" : "Pause garden animation"}>
        {paused ? <Play /> : <Pause />}
      </button>
      {onPreview && <div className="stage-picker" role="group" aria-label="Preview garden stages">
        {stages.map((key, i) => <button key={key} aria-pressed={index === i}
          onClick={() => onPreview(i)}>{sunstone[key].label}</button>)}
      </div>}
    </section>
  );
}
