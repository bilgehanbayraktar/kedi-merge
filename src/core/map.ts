/** Map meta-game: which locations are open, which tasks are done, what can be bought. */
import type { GameState, LocationDef, MapDef, TaskDef } from './types';

export type TaskResult =
  'ok' | 'unknown_task' | 'locked' | 'done' | 'not_enough_stars' | 'not_enough_coins';

/** Read side of the map. Changes go through `Game` so that every one of them emits its events. */
export class MapProgress {
  constructor(
    private def: MapDef,
    private state: () => Readonly<GameState>,
  ) {}

  get locations(): readonly LocationDef[] {
    return this.def.locations;
  }
  location(id: string): LocationDef | undefined {
    return this.def.locations.find((l) => l.id === id);
  }
  task(id: string): TaskDef | undefined {
    return this.def.tasks.find((t) => t.id === id);
  }
  tasksOf(locationId: string): TaskDef[] {
    return this.def.tasks.filter((t) => t.locationId === locationId);
  }
  isUnlocked(locationId: string): boolean {
    return this.state().unlockedLocations.includes(locationId);
  }
  isDone(taskId: string): boolean {
    return this.state().completedTasks.includes(taskId);
  }
  isComplete(locationId: string): boolean {
    return this.tasksOf(locationId).every((t) => this.isDone(t.id));
  }
  allComplete(): boolean {
    return this.def.locations.every((l) => this.isComplete(l.id));
  }

  taskStatus(taskId: string): TaskResult {
    const task = this.task(taskId);
    if (!task) return 'unknown_task';
    if (this.isDone(taskId)) return 'done';
    if (!this.isUnlocked(task.locationId)) return 'locked';
    if (this.state().stars < task.costStars) return 'not_enough_stars';
    if (this.state().coins < task.costCoins) return 'not_enough_coins';
    return 'ok';
  }

  /** Is there anything the player can buy right now? */
  hasAffordableTask(): boolean {
    return this.def.tasks.some((t) => this.taskStatus(t.id) === 'ok');
  }

  /** Locations the current level should open but that are not open yet. */
  pendingUnlocks(): LocationDef[] {
    const { level } = this.state();
    return this.def.locations.filter((l) => l.unlockLevel <= level && !this.isUnlocked(l.id));
  }
}
