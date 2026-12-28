import { useState } from "react";
import { Pause, Play } from "lucide-react";
import type { progress as gardenProgress } from "./progress";
import { SpringLife } from "../src/features/garden/SpringLife";
import { sunstone } from "../src/features/garden/asset-manifest.json";
import "../src/features/garden/sunstone.css";

const art = import.meta.glob("../public/assets/sunstone/{dry-basin,first-water,new-growth,superbloom}.webp", {
  eager: true, query: "?url", import: "default",
}) as Record<string, string>;
const stages = ["desert", "recovering", "healthy", "lush"] as const;
export type Stage = (typeof stages)[number];

export function Oasis({ stage, restored = false, progress }: {
  stage: Stage; restored?: boolean; progress?: ReturnType<typeof gardenProgress>;
}) {
  const [paused, pause] = useState(false);
  return (
    <section className="garden-renderer landscape" data-paused={paused} aria-label="Sunstone Spring">
      <div className="spring-canvas">
        {stages.map(key => (
          <img key={key} className="spring-painting" data-visible={key === stage}
            alt="" src={art["../public" + sunstone[key].src]} />
        ))}
        <SpringLife stage={stage} restored={restored} />
      </div>
      <button className="icon pause" onClick={() => pause(!paused)}
        aria-label={paused ? "Play garden animation" : "Pause garden animation"}>
        {paused ? <Play /> : <Pause />}
      </button>
      {progress && <dl className="garden-stats" aria-label="Garden progress">
        <div><dt>Garden health</dt><dd>{progress.health}%</dd></div>
        <div><dt>Plots growing</dt><dd>{progress.plots} of {progress.plotCount}</dd></div>
        <div><dt>XP earned</dt><dd>{progress.xp}</dd></div>
      </dl>}
    </section>
  );
}
