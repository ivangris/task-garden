import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight, Eye, MapPin, Pause, Play, RefreshCw, X } from "lucide-react";

import type { GardenOverview, GardenTilesPayload } from "../../lib/types";
import { sunstone } from "./asset-manifest";
import { buildGardenSceneModel, stages, type Stage } from "./renderer-model";
import { SpringLife } from "./SpringLife";
import "./sunstone.css";

type GardenRendererProps = {
  overview: GardenOverview;
  tilesPayload: GardenTilesPayload;
  onRecompute: () => Promise<void>;
};

export function GardenRenderer({ overview, tilesPayload, onRecompute }: GardenRendererProps) {
  const { tiles, stage, fountainRestored } = buildGardenSceneModel(overview, tilesPayload);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [exploring, setExploring] = useState(false);
  const [preview, setPreview] = useState<Stage | null>(null);
  const [paused, setPaused] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [refreshing, setRefreshing] = useState(false);
  const [missingArt, setMissingArt] = useState<Stage[]>([]);
  const viewport = useRef<HTMLDivElement>(null);
  const selected = tiles.find(tile => tile.id === selectedId);
  const shown = preview ?? stage;

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPaused(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const center = () => {
      el.scrollLeft = el.scrollWidth * (selected?.x ?? 50) / 100 - el.clientWidth / 2;
    };
    const observer = new ResizeObserver(center);
    observer.observe(el);
    return () => observer.disconnect();
  }, [tiles.length, selected?.x, preview]);

  if (!tiles.length) {
    return <div className="garden-renderer garden-renderer--empty">
      <p className="empty-state">The garden is still taking shape.</p>
    </div>;
  }

  async function refresh() {
    setRefreshing(true);
    try {
      await onRecompute();
    } finally {
      setRefreshing(false);
    }
  }

  const togglePreview = () => {
    setPreview(preview ? null : "desert");
    setSelectedId(null);
    setExploring(false);
  };

  return (
    <section
      className={`garden-renderer garden-renderer--${shown}`}
      aria-label={preview ? "Garden preview" : `My garden, ${overview.state.health_score}% healthy`}
      data-paused={paused}
      onKeyDown={event => {
        if (event.key === "Escape") {
          setSelectedId(null);
          setExploring(false);
          setPreview(null);
        }
      }}
    >
      <div ref={viewport} className="spring-viewport">
        <div className="spring-canvas" data-explore={exploring}>
          {stages.map(key => (
            <img key={key} className="spring-painting" src={sunstone[key].src}
              data-visible={shown === key} alt="" draggable={false}
              onError={() => setMissingArt(current => [...current, key])} />
          ))}
          {missingArt.includes(shown) ? (
            <p className="spring-missing">The illustration couldn't load. Your garden progress is safe.</p>
          ) : (
            <SpringLife stage={shown} restored={!preview && fountainRestored} />
          )}
          {!preview && tiles.map(tile => {
            const selectedHere = selectedId === tile.id;
            const row = stages.indexOf(tile.tile_state) - 1;
            return (
              <button
                key={tile.id}
                type="button"
                role="button"
                className={`garden-v2-tile ${tile.terrain.accentClass}`}
                style={{ left: `${tile.x}%`, top: `${tile.y}%` }}
                aria-label={`${tile.zoneName} tile ${tile.tile_index + 1}, ${tile.terrain.label}, ${tile.growth_units} growth`}
                aria-pressed={selectedHere}
                onClick={() => setSelectedId(selectedHere ? null : tile.id)}
              >
                {row >= 0 && (
                  <span key={row} className="spring-flower" aria-hidden="true" style={{
                    backgroundImage: `url("${sunstone.wildflowers.src}")`,
                    backgroundPosition: `${tile.flower * 100 / 3}% ${row * 50}%`,
                  }} />
                )}
                {tile.decay_points > 0 && <span className="spring-dust" aria-hidden="true" />}
                <span className="spring-pin" aria-hidden="true">{tile.tile_index + 1}</span>
              </button>
            );
          })}
        </div>
      </div>

      <header className="spring-header">
        <div>
          <p aria-live="polite">{preview ? "Preview" : `Level ${overview.state.current_level}`} &middot; {sunstone[shown].label}</p>
          <h1>Sunstone Spring</h1>
          <span className="spring-pan-hint">Swipe to explore</span>
        </div>
        <div className="spring-actions">
          {!preview && <button aria-pressed={exploring} onClick={() => {
            setExploring(!exploring);
            setSelectedId(null);
          }} aria-label="Explore plots" title="Explore plots"><MapPin /><span>Explore plots</span></button>}
          <button onClick={() => setPaused(!paused)} aria-label={paused ? "Play motion" : "Pause motion"}
            title={paused ? "Play motion" : "Pause motion"}>{paused ? <Play /> : <Pause />}</button>
          {!preview && <button title="Refresh garden" aria-label="Refresh garden" disabled={refreshing} onClick={() => void refresh()}>
            <RefreshCw className={refreshing ? "is-spinning" : ""} />
          </button>}
        </div>
      </header>

      <div className="spring-footer">
        {preview ? (
          <div className="spring-steps" role="group" aria-label="Preview stages">
            {stages.map(key => (
              <button key={key} aria-pressed={preview === key} onClick={() => setPreview(key)}>{sunstone[key].label}</button>
            ))}
          </div>
        ) : selected ? (
          <aside className="garden-inspector" aria-live="polite">
            <div>
              <strong>{selected.zoneName} &middot; Plot {selected.tile_index + 1}</strong>
              <div>{[selected.terrain.label, selected.plant, selected.decoration,
                selected.decay_points > 0 && "Needs care"].filter(Boolean).join(" · ")}</div>
            </div>
            {[-1, 1].map(direction => (
              <button key={direction} aria-label={direction < 0 ? "Previous plot" : "Next plot"} onClick={() => {
                const next = tiles[(tiles.indexOf(selected) + direction + tiles.length) % tiles.length];
                setSelectedId(next.id);
              }}>{direction < 0 ? <ChevronLeft /> : <ChevronRight />}</button>
            ))}
            <button aria-label="Close plot" onClick={() => setSelectedId(null)}><X /></button>
          </aside>
        ) : (
          <div className="spring-stats" aria-label="Garden progress">
            <span className="spring-health" style={{ "--health": `${overview.state.health_score}%` } as CSSProperties}>
              <span><span className="sr-only">Garden health </span>{overview.state.health_score}%</span>
            </span>
            <div><strong>{overview.state.total_xp} XP</strong>
              <span>{overview.state.restored_tile_count} of {tiles.length} plots growing</span>
            </div>
          </div>
        )}
        <button className="spring-preview" onClick={togglePreview}>
          {preview ? <><X />Back to my garden</> : <><Eye />Preview growth</>}
        </button>
      </div>
    </section>
  );
}
