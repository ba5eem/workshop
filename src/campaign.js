import { LEVELS, PARTS } from './physics.js';

export const WORLDS = {
  lab: { name: 'Assembly Lab', accent: '#a6cbe6' },
  forge: { name: 'Foundry District', accent: '#ffb278' },
  orbit: { name: 'Orbital Station', accent: '#97b9ff' },
  neon: { name: 'Neon Circuit', accent: '#e3a7ff' },
  abyss: { name: 'Abyssal Facility', accent: '#83eadc' },
  canopy: { name: 'Canopy Outpost', accent: '#a6ed91' },
};

export const catalog = Object.entries(PARTS).filter(([, part]) => part.price);
export const starterCount = 6;
export const customBases = {
  platform: 'Rail', brake: 'Brake', booster: 'Booster', conveyor: 'Conveyor',
  spring: 'Spring', gravity: 'Gravity Pad', trampoline: 'Trampoline',
};

export function worldFor(level, index) {
  return level.world ?? (index < 3 ? 'lab' : 'forge');
}

export function loadLedger(saved, legacy) {
  const scores = {};
  for (const level of LEVELS) {
    const score = saved?.scores?.[level.id];
    if (Number.isInteger(score) && score >= 900 && score <= 1750) scores[level.id] = score;
    else if (legacy.has(level.id)) scores[level.id] = 900;
  }
  const owned = catalog.filter(([type]) => Array.isArray(saved?.owned) && saved.owned.includes(type)).map(([type]) => type);
  return { scores, owned };
}

export function medals(score) {
  return score >= 1450 ? 3 : score >= 1250 ? 2 : score ? 1 : 0;
}

export function scoreRun(seconds, parts, usedHint) {
  return 900 + Math.max(0, 450 - Math.round(seconds * 55))
    + Math.max(0, 300 - parts * 75) + (usedHint ? 0 : 100);
}

export function creditsFor(score) {
  return score ? 80 + 15 * (medals(score) - 1) : 0;
}

export function balance(ledger) {
  return Object.values(ledger.scores).reduce((total, score) => total + creditsFor(score), 0)
    - ledger.owned.reduce((total, type) => total + PARTS[type].price, 0);
}

export function isUnlocked(index, completed) {
  if (index < starterCount) return true;
  if (index === starterCount) return LEVELS.slice(0, starterCount).some(level => completed.has(level.id));
  return completed.has(LEVELS[index - 1]?.id);
}

export function registerCustom(spec) {
  if (!spec || !/^custom-[a-z0-9-]+$/.test(spec.id) ||
      !Object.hasOwn(customBases, spec.base) || !/^#[0-9a-f]{6}$/i.test(spec.color)) return false;
  const label = typeof spec.name === 'string' ? spec.name.trim().slice(0, 24) : '';
  if (!label || !Number.isFinite(spec.length) || !Number.isFinite(spec.power)) return false;
  const base = PARTS[spec.base];
  PARTS[spec.id] = {
    ...base,
    label,
    behavior: spec.base,
    color: spec.color,
    length: Math.max(0.65, Math.min(4, spec.length)),
    power: Math.max(0.6, Math.min(1.4, spec.power)),
    description: `Custom ${customBases[spec.base].toLowerCase()} · ${spec.length.toFixed(2)} m`,
    custom: true,
  };
  return true;
}
