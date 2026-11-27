import test from 'node:test';
import assert from 'node:assert/strict';
import { RogueState, UPGRADES } from '../src/js/42-rogue-state.js';
import { getRoguePlayerWeapon, getRogueExplosivePayload } from '../src/js/40-rogue-balance.js';
import { getProjectileAngles, resolveWeaponProfile, getModifiedWeaponProfile } from '../src/js/10-weapon-config.js';

function fixture(superMode = true) {
  const state = new RogueState(superMode), player = { hp: 125, maxHP: 125 };
  state.tick(30, player.hp);
  state.applyStats(player);
  return { state, player };
}

test('Super can directly remove levels through zero, recalculate tradeoffs, and record net preparation changes', () => {
  const { state, player } = fixture();
  assert.equal(state.removeAbility('hull', player), false);
  for (let index = 0; index < 3; index++) assert.equal(state.chooseAbility('hull', player), true);
  player.hp = 400;
  assert.equal(state.removeAbility('hull', player), true);
  assert.equal(player.maxHP, 325); assert.equal(player.hp, 325);
  assert.equal(state.pendingRemoval, false);
  assert.equal(state.snapshotPreparation().superPicks.hull, 2);
  assert.equal(state.removeAbility('hull', player), true);
  assert.equal(state.removeAbility('hull', player), true);
  assert.equal(player.maxHP, 125); assert.equal(player.speed, 200);
  assert.equal(state.removeAbility('hull', player), false);
  assert.deepEqual(state.snapshotPreparation().superPicks, {});
  state.chooseAbility('ricochet', player); state.rollDice(() => 0); state.startRound(); state.tick(30, player.hp);
  assert.equal(state.removeAbility('ricochet', player), true);
  assert.equal(state.snapshotPreparation().superPicks.ricochet, -1);
});

test('direct removal is locked during combat, after dice and outside Super; normal Recalibration still works', () => {
  const { state, player } = fixture();
  state.chooseAbility('hull', player); state.rollDice(() => 0);
  assert.equal(state.removeAbility('hull', player), false);
  state.startRound(); assert.equal(state.removeAbility('hull', player), false);
  const normal = fixture(false);
  normal.state.abilities = ['hull']; normal.state.abilityChoices = ['recalibrate'];
  assert.equal(normal.state.removeAbility('hull', normal.player), false);
  assert.equal(normal.state.chooseAbility('recalibrate', normal.player), true);
  assert.equal(normal.state.removeAbility('hull', normal.player), true);
});

test('paid accuracy charges increasing prices, narrows actual single and multi-shell angles, and caps at zero spread', () => {
  const { state, player } = fixture(false);
  state.points = 1000;
  const base = getRoguePlayerWeapon(player);
  assert.equal(state.buy('spread', player), true);
  assert.equal(state.points, 995); assert.equal(state.cost('spread'), 7);
  const accurate = getRoguePlayerWeapon(player);
  assert.ok(Math.abs(accurate.randomSpreadRadians - base.randomSpreadRadians * .95) < 1e-12);
  assert.ok(getProjectileAngles(accurate, 0, () => 1)[0] < getProjectileAngles(base, 0, () => 1)[0]);
  state.abilities = ['storm', 'explosive', 'explosive'];
  for (let index = 1; index < UPGRADES.spread.maxLevel; index++) assert.equal(state.buy('spread', player), true);
  assert.equal(state.points, 520); // 5 + 7 + ... + 43 = 480.
  for (const profile of [getRoguePlayerWeapon(player), getRogueExplosivePayload(player)]) {
    assert.equal(profile.randomSpreadRadians, 0); assert.equal(profile.volleySpreadRadians, 0);
    assert.ok(getProjectileAngles(profile, .7).every(angle => angle === .7));
  }
  assert.equal(state.buy('spread', player), false); assert.equal(state.points, 520);
  const teamWeapon = resolveWeaponProfile('scatter');
  assert.equal(getModifiedWeaponProfile(teamWeapon).volleySpreadRadians, teamWeapon.volleySpreadRadians);
});
