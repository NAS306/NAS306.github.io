import test from 'node:test';
import assert from 'node:assert/strict';
import { RogueState } from '../src/js/42-rogue-state.js';
import { RogueWorld } from '../src/js/50-rogue-world.js';
import { Bullet, Explosion } from '../src/js/30-entities.js';
import { Pool } from '../src/js/31-systems.js';
import { getVictoryReward } from '../src/js/23-progression.js';

function fixture(superMode = false) {
  const world = new RogueWorld({ width: 1280, height: 800, getContext: () => ({}) }, {
    bulletPool: new Pool(() => new Bullet(), 20), explosionPool: new Pool(() => new Explosion(), 20), audio: {},
  });
  const state = new RogueState(superMode), player = world.player;
  player.onLethalDamage = () => state.revive(player);
  return { world, state, player };
}

test('three total lives give two instant full-current-HP revivals without resetting combat or run points', () => {
  const { state, world, player } = fixture();
  state.abilities = ['hull']; state.applyStats(player); player.hp = player.maxHP;
  state.points = 1235; player.ammo = 83; player.fireCooldown = .12;
  player.x = 222; player.y = 333; player.combatElapsed = 8.5;
  const remaining = state.remaining;
  for (let death = 1; death <= 2; death++) {
    world.damageTank(player, 100000);
    assert.equal(player.hp, 225); assert.equal(state.lives, 3 - death);
    assert.equal(state.revivesUsed, death); assert.equal(state.victoryMultiplier, .5 ** death);
    assert.equal(state.points, 1235); assert.equal(state.remaining, remaining);
    assert.equal(player.ammo, 83); assert.equal(player.fireCooldown, .12);
    assert.equal(player.x, 222); assert.equal(player.y, 333); assert.equal(player.combatElapsed, 8.5);
    assert.deepEqual(state.abilities, ['hull']); assert.equal(state.phase, 'combat');
  }
  assert.equal(player.runStats.damageTaken, 450); assert.equal(player.runStats.healing, 450);
  world.damageTank(player, 100000); state.tick(1 / 60, player.hp);
  assert.equal(state.phase, 'lost'); assert.equal(state.lives, 0); assert.equal(state.revivesUsed, 2);
  assert.equal(state.revive(player), false); assert.equal(player.runStats.damageTaken, 675);
  assert.equal(new RogueState().lives, 3);
});

test('shielded and nonlethal hits consume no lives; lives carry over through preparation', () => {
  const { state, world, player } = fixture();
  player.pulseShield = true; player.combatElapsed = 3.2;
  world.damageTank(player, 10000); assert.equal(state.lives, 3);
  player.combatElapsed = 4.2; world.damageTank(player, 25); assert.equal(state.lives, 3);
  world.damageTank(player, 10000); assert.equal(state.lives, 2);
  state.tick(30, player.hp); assert.equal(state.phase, 'shop'); assert.equal(state.lives, 2);
  state.rollDice(() => 0); state.startRound(); assert.equal(state.lives, 2);
  state.phase = 'shop'; player.hp = 0; assert.equal(state.revive(player), false);
});

test('only final Roguelite victory points are halved per revival, with one integer rounding at settlement', () => {
  for (const [revivesUsed, expected] of [[0, 1235], [1, 617], [2, 308]]) {
    const result = { mode: 'roguelite', won: true, runPoints: 1235, revivesUsed };
    assert.equal(getVictoryReward(result), expected);
    assert.equal(getVictoryReward({ ...result, won: false }), 0);
    assert.equal(getVictoryReward({ ...result, superMode: true }), 0);
    assert.equal(getVictoryReward({ ...result, mode: 'frontline', kills: 10 }), 200);
  }
  for (const revivesUsed of [-1, .5, NaN, '1']) assert.equal(getVictoryReward({ mode: 'roguelite', won: true, runPoints: 100, revivesUsed }), 0);
});
