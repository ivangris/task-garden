"""Export the tour's same-day, no-deadlines garden lookup. No database or provider required."""
import json
from datetime import UTC, datetime

from app.domain.entities import Task
from app.services import garden


def garden_lookup() -> dict:
    now = datetime(2026, 5, 11, 12, tzinfo=UTC)
    rewards = {}
    for effort in garden.XP_BY_EFFORT:
        rewards[effort] = {}
        for priority in garden.PRIORITY_BONUS:
            task = Task(id="sample", title="Sample", status="completed", priority=priority,
                        effort=effort, energy="medium", created_at=now, updated_at=now, completed_at=now)
            entries, _, points = garden._build_xp_entries([task])
            rewards[effort][priority] = {"xp": entries[0].xp_amount, "growth": points}

    zones = garden._build_zones(now)
    snapshots = []
    for growth in range(garden.MAX_TILE_UNITS + 1):
        tiles = garden._build_tiles(zones, growth, 0, now)
        restored = sum(tile.tile_state != "desert" for tile in tiles)
        healthy = sum(tile.tile_state in {"healthy", "lush"} for tile in tiles)
        lush = sum(tile.tile_state == "lush" for tile in tiles)
        snapshots.append({
            "stage": garden._stage_key(restored, healthy, lush),
            "plots": restored,
            "health": round(100 * growth / garden.MAX_TILE_UNITS),
        })

    return {
        "rewards": rewards,
        "snapshots": snapshots,
        "plotCount": len(tiles),
        "fountainXP": next(xp for key, _, xp in garden.UNLOCK_DEFINITIONS if key == "fountain_repair"),
    }


if __name__ == "__main__":
    print(json.dumps(garden_lookup(), indent=2))
