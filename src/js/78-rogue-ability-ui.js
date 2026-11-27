import { ABILITIES, abilityRarity, abilityIcon, previewAbility } from './41-rogue-abilities.js';

import { t, tx, getI18n } from './24-i18n.js';
import { abilityName, abilityDescription, rarityName, statValue } from './75-localized-game-text.js';

export function renderRogueAbilityChoices(game, ended, { previews = true } = {}) {
  const { state } = game;
  const before = state.isSuperMode ? state.abilities : state.abilitiesBeforeChoice ?? state.abilities;
  const counts = new Map();
  for (const id of state.abilities) counts.set(id, (counts.get(id) ?? 0) + 1);
  for (const [index, card] of game.abilityCards.entries()) {
    const id = state.abilityChoices[index], ability = ABILITIES[id];
    card.hidden = ended || !ability;
    if (card.hidden) continue;
    const selected = !state.isSuperMode && state.selectedAbility === id;
    const level = counts.get(id) ?? 0;
    const rarity = abilityRarity(id);
    const identityChanged = card.dataset.ability !== id || card.dataset.locale !== getI18n().locale;
    card.dataset.ability = id; card.dataset.rarity = rarity;
    card.disabled = state.diceRolled || state.pendingRemoval || !state.canChooseAbility(id);
    card.classList.toggle('selected', selected);
    card.setAttribute('aria-pressed', String(selected));
    if (identityChanged) {
      card.dataset.locale = getI18n().locale;
      card.querySelector('.rogue-ability-icon').innerHTML = abilityIcon(id);
      card.querySelector('h2').textContent = abilityName(id);
      card.querySelector('p').textContent = abilityDescription(id, state.isSuperMode);
    }
    card.querySelector('.rogue-ability-status').textContent = `${rarityName(rarity)} · ${selected ? t('ability.selected') : level ? `Lv.${level} → ${level + 1}` : t('ability.free')}`;
    if (!previews) continue;
    const changes = ability.action ? [] : previewAbility(state.levels, before, id).filter(change => !state.isSuperMode || !['points', 'pointsCap', 'roundIncome'].includes(change.key));
    card.title = changes.map(change => `${tx(change.label)}: ${statValue(change.before)} → ${statValue(change.after)}`).join('\n');
    const list = card.querySelector('.rogue-ability-changes');
    list.replaceChildren();
    for (const change of changes.slice(0, 3)) {
      const row = document.createElement('li'), label = document.createElement('span'), value = document.createElement('strong');
      label.textContent = tx(change.label); value.textContent = `${statValue(change.before)} → ${statValue(change.after)}`;
      row.append(label, value); list.append(row);
    }
    if (!list.children.length) {
      const row = document.createElement('li');
      row.textContent = ability.action ? state.removedAbility ? t('ability.removed', { name: abilityName(state.removedAbility) }) : t('ability.pickTarget') : t('ability.limit');
      list.append(row);
    }
  }
  const owned = game.root.querySelector('.rogue-owned');
  owned.setAttribute('aria-label', state.abilities.length ? 'Acquired abilities' : 'No acquired abilities');
  for (const badge of owned.querySelectorAll('[data-owned-ability]')) {
    if (!counts.has(badge.dataset.ownedAbility)) badge.remove();
  }
  for (const [id, count] of counts) {
    let badge = owned.querySelector(`[data-owned-ability="${id}"]`);
    if (!badge) {
      badge = document.createElement('span'); badge.className = 'rogue-owned-ability'; badge.dataset.ownedAbility = id; badge.dataset.rarity = abilityRarity(id);
      badge.innerHTML = `${abilityIcon(id)}<span class="rogue-owned-label"></span>`;
      owned.append(badge);
    }
    badge.querySelector('.rogue-owned-label').textContent = `Lv.${count}`;
    badge.title = `${abilityName(id)} Lv.${count}: ${abilityDescription(id, state.isSuperMode)}`;
    badge.setAttribute('aria-label', badge.title);
  }
  const panel = game.el?.('recalibration');
  if (!panel) return;
  panel.hidden = ended || !state.pendingRemoval;
  if (panel.hidden) return;
  const targets = panel.querySelector('.rogue-removal-targets'); targets.replaceChildren();
  for (const [id, level] of counts) {
    const button = document.createElement('button'); button.type = 'button'; button.dataset.removeAbility = id;
    button.textContent = `${abilityName(id)} · ${level === 1 ? t('ability.remove') : `Lv.${level} → ${level - 1}`}`;
    button.addEventListener('click', () => { if (state.removeAbility(id, game.world.player)) game.renderPanel(); });
    targets.append(button);
  }
}
