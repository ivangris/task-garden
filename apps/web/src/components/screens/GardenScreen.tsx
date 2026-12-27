import { type JSX } from "react";
import { Leaf, Sprout } from "lucide-react";

import { GardenRenderer } from "../../features/garden/GardenRenderer";
import { formatDate } from "../../features/tasks/task-utils";
import type { GardenOverview, GardenTilesPayload } from "../../lib/types";

type GardenScreenProps = {
  overview: GardenOverview | null;
  tilesPayload: GardenTilesPayload | null;
  onRecompute: () => Promise<void>;
};

function humanize(value: string): string {
  return value
    .replace(/_/g, " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function GardenScreen({ overview, tilesPayload, onRecompute }: GardenScreenProps): JSX.Element {
  if (!overview || !tilesPayload) {
    return (
      <section className="workspace garden-workspace">
        <section className="garden-loading">
          <Sprout aria-hidden="true" />
          <span>The garden is catching up.</span>
        </section>
      </section>
    );
  }

  const recentEvents = [
    ...overview.recent_recovery_events.map((event) => ({
      id: event.id,
      kind: "recovery" as const,
      title: event.task_title,
      detail: `+${event.xp_amount} XP`,
      date: event.recorded_at,
    })),
    ...overview.recent_decay_events.map((event) => ({
      id: event.id,
      kind: "decay" as const,
      title: event.task_title,
      detail: `${event.decay_points} repair points`,
      date: event.recorded_at,
    })),
  ]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 5);

  return (
    <section className="workspace garden-workspace">
      <GardenRenderer overview={overview} tilesPayload={tilesPayload} onRecompute={onRecompute} />
      <section className="garden-detail-grid">
        <section className="surface-panel garden-zone-panel">
          <div className="garden-section-heading">
            <div>
              <p className="section-eyebrow">The grounds</p>
              <h4>Restoration by area</h4>
            </div>
            <span>Updated {formatDate(overview.state.last_recomputed_at)}</span>
          </div>
          <div className="garden-zone-list">
            {overview.zones.map((zone) => {
              const zoneTiles = tilesPayload.tiles.filter((tile) => tile.zone_id === zone.id);
              const restoredCount = zoneTiles.filter((tile) => tile.tile_state !== "desert").length;
              const progress = zoneTiles.length === 0 ? 0 : Math.round((restoredCount / zoneTiles.length) * 100);
              return (
                <article key={zone.id} className="garden-zone-card">
                  <div className="garden-zone-card__topline">
                    <span className="garden-zone-card__icon"><Leaf aria-hidden="true" /></span>
                    <div>
                      <strong>{zone.name}</strong>
                      <small>{zoneTiles.length > 0 && restoredCount === zoneTiles.length ? "Fully restored" : `${restoredCount} of ${zoneTiles.length} growing`}</small>
                    </div>
                    <span>{progress}%</span>
                  </div>
                  <div className="garden-zone-card__progress" aria-label={`${zone.name} ${progress}% restored`}>
                    <i style={{ width: `${progress}%` }} />
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="surface-panel garden-activity-panel">
          <div className="garden-section-heading">
            <div>
              <p className="section-eyebrow">Recent growth</p>
              <h4>What changed</h4>
            </div>
            {overview.state.overdue_task_count > 0 ? (
              <span className="garden-care-state garden-care-state--attention">
                {overview.state.overdue_task_count} need care
              </span>
            ) : (
              <span className="garden-care-state">All clear</span>
            )}
          </div>
          <div className="garden-activity-list">
            {recentEvents.map((event) => (
              <article key={event.id}>
                <span className={`garden-activity-list__marker garden-activity-list__marker--${event.kind}`} />
                <div>
                  <strong>{event.title}</strong>
                  <small>{formatDate(event.date)}</small>
                </div>
                <span>{event.detail}</span>
              </article>
            ))}
            {recentEvents.length === 0 ? (
              <div className="garden-activity-empty">
                <Sprout aria-hidden="true" />
                <p>Your next completed task will appear here.</p>
              </div>
            ) : null}
          </div>
        </section>
      </section>

      {overview.unlocks.length > 0 ? (
        <section className="garden-unlock-strip" aria-label="Garden unlocks">
          <span>{overview.unlocks.length} unlocked</span>
          {overview.unlocks.map((unlock) => (
            <span key={unlock.id}>{humanize(unlock.unlock_key)}</span>
          ))}
        </section>
      ) : null}
    </section>
  );
}
