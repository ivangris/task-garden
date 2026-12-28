import type { Suggestion } from "../src/lib/inference";
import type { Stage } from "./Oasis";
import { rewards, snapshots, plotCount, fountainXP } from "./growth.json";

export type Task = Suggestion & { done: boolean };

const artwork: Record<string, Stage> = {
  neglected_desert: "desert", recovering_plot: "recovering", healthy_garden: "healthy", lush_oasis: "lush",
};

// Each visit is one day without deadlines. Reopening removes the original award.
export function progress(tasks: Task[]) {
  const completed = tasks.filter(task => task.done);
  let xp = 0;
  let growth = 0;
  for (const task of completed) {
    const reward = rewards[task.effort][task.priority];
    xp += reward.xp;
    growth += reward.growth;
  }
  const snapshot = snapshots[Math.min(growth, snapshots.length - 1)];
  return {
    xp, done: completed.length, stage: artwork[snapshot.stage], health: snapshot.health,
    plots: snapshot.plots, plotCount, restored: xp >= fountainXP,
  };
}
