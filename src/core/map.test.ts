import { describe, expect, it } from 'vitest';
import { EventBus } from './eventBus';
import { makeGame, recorder, testContent } from './fixtures';
import { Game } from './game';
import { mulberry32 } from './rng';

function richGame() {
  const made = makeGame();
  made.game.addStars(20);
  made.game.addCoins(100);
  made.rec.clear();
  return made;
}

describe('map', () => {
  it('opens only what the starting level allows', () => {
    const { game } = makeGame();
    expect(game.map.isUnlocked('home')).toBe(true);
    expect(game.map.isUnlocked('cafe')).toBe(false);
    expect(game.map.taskStatus('table')).toBe('locked');
  });

  it('completes a task: pays stars and coins and announces it', () => {
    const { game, rec } = richGame();
    expect(game.completeTask('sofa', 0)).toBe('ok');
    expect(game.stars).toBe(18);
    expect(game.coins).toBe(90);
    expect(game.map.isDone('sofa')).toBe(true);
    expect(rec.names()).toEqual(['StarsChanged', 'CoinsChanged', 'TaskCompleted']);
    expect(game.map.isComplete('home')).toBe(false);
  });

  it('refuses unknown, repeated, locked and unaffordable tasks without changing anything', () => {
    const { game, rec } = makeGame();
    expect(game.completeTask('nope', 0)).toBe('unknown_task');
    expect(game.completeTask('table', 0)).toBe('locked');
    expect(game.completeTask('sofa', 0)).toBe('not_enough_stars');
    game.addStars(5);
    expect(game.completeTask('sofa', 0)).toBe('not_enough_coins');
    rec.clear();
    expect(game.completeTask('lamp', 0)).toBe('ok');
    rec.clear();
    expect(game.completeTask('lamp', 0)).toBe('done');
    expect(rec.log).toEqual([]);
    expect(game.stars).toBe(2);
  });

  it('pays the location reward once, when its last task is done', () => {
    const { game, rec } = richGame();
    game.completeTask('sofa', 0);
    game.completeTask('lamp', 0);
    expect(rec.count('LocationCompleted')).toBe(1);
    expect(game.coins).toBe(100 - 10 + 50);
    expect(game.getEnergy(0)).toBe(15);
  });

  it('opens a location when the player levels up', () => {
    const { game, rec } = makeGame();
    game.addXp(20, 0);
    expect(game.map.isUnlocked('cafe')).toBe(true);
    expect(rec.count('LocationUnlocked')).toBe(1);
    game.addXp(100, 0);
    expect(rec.count('LocationUnlocked')).toBe(1);
  });

  it('opens locations silently for a loaded game that is already past their level', () => {
    const content = testContent();
    const { game } = makeGame(content);
    const state = { ...game.snapshot(), level: 3, unlockedLocations: [] };
    const bus = new EventBus();
    const rec = recorder(bus);
    const loaded = Game.fromState(content, mulberry32(1), bus, state);
    expect(loaded.map.isUnlocked('cafe')).toBe(true);
    expect(rec.log).toEqual([]);
  });

  it('knows when everything is finished and whether anything is affordable', () => {
    const { game } = richGame();
    expect(game.map.hasAffordableTask()).toBe(true);
    game.addXp(20, 0);
    for (const id of ['sofa', 'lamp', 'table']) expect(game.completeTask(id, 0)).toBe('ok');
    expect(game.map.allComplete()).toBe(true);
    expect(game.map.hasAffordableTask()).toBe(false);
  });

  it('can open everything at once for debugging, announcing each only once', () => {
    const { game, rec } = makeGame();
    game.unlockAllLocations();
    game.unlockAllLocations();
    expect(game.map.isUnlocked('cafe')).toBe(true);
    expect(rec.count('LocationUnlocked')).toBe(1);
  });
});
