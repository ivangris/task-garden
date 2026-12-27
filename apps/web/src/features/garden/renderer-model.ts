import { decorationManifest, plantManifest, terrainManifest } from "./asset-manifest";
import type { GardenOverview, GardenTile, GardenTilesPayload } from "../../lib/types";

export type Stage = GardenTile["tile_state"];
export const stages: Stage[] = ["desert", "recovering", "healthy", "lush"];

function atmosphereForStage(key: string): Stage {
  switch (key) {
    case "lush_oasis": return "lush";
    case "healthy_garden": return "healthy";
    case "recovering_plot": return "recovering";
    default: return "desert";
  }
}

// Ground contact points in percent of the painted 2:1 landscape. Tile order is local to each zone.
type Planting = { x: number; y: number; flower: number };
const beds: Record<string, Planting[]> = {
  west_patch: [
    { x: 21, y: 54, flower: 0 }, { x: 11, y: 65, flower: 1 },
    { x: 25, y: 75, flower: 2 }, { x: 28, y: 31, flower: 3 },
  ],
  fountain_court: [
    { x: 39, y: 75, flower: 3 }, { x: 60, y: 69, flower: 2 },
    { x: 37, y: 36, flower: 1 }, { x: 61, y: 36, flower: 0 },
  ],
  east_grove: [
    { x: 74, y: 62, flower: 1 }, { x: 86, y: 59, flower: 3 },
    { x: 89, y: 35, flower: 0 }, { x: 76, y: 77, flower: 2 },
  ],
};

export function buildGardenSceneModel(overview: GardenOverview, payload: GardenTilesPayload) {
  const zones = new Map(payload.zones.map(zone => [zone.id, zone]));
  const tiles = payload.tiles.flatMap(tile => {
    const zone = zones.get(tile.zone_id);
    const spot = zone && beds[zone.zone_key]?.[tile.tile_index];
    if (!spot) return [];

    const plant = payload.plants.find(item => item.garden_tile_id === tile.id);
    const decor = payload.decorations.find(item => item.garden_tile_id === tile.id);
    const terrain = terrainManifest[tile.tile_state] ?? terrainManifest.desert;
    return [{
      ...tile,
      ...spot,
      zoneName: zone.name,
      terrain,
      plant: plant && plantManifest[plant.plant_key as keyof typeof plantManifest]?.label,
      decoration: decor && decorationManifest[decor.decoration_key as keyof typeof decorationManifest]?.label,
    }];
  });
  return {
    tiles,
    stage: atmosphereForStage(overview.state.stage_key),
    fountainRestored: payload.decorations.some(item => item.decoration_key === "fountain_core"),
  };
}
