import { BeltId, RulesConfig } from '../types/domain';

export const DEFAULT_RULES: RulesConfig = {
  test15Total: 15,
  test15PassScore: 13,
  test15DurationSec: 180,
  practiceDurationSec: 60,
  positioningPerItem: 8,
  positioningAcquiredMin: 7,
  positioningFragileMin: 5,
  stagnantWeeks: 4,
};

export const BELT_ORDER: BeltId[] = [
  'blanche',
  'bleue',
  'rose',
  'violette',
  'jaune',
  'rouge',
  'orange',
  'marron',
  'verte',
];

export const ENTRY_BELT_BY_CLASS: Record<string, BeltId> = {
  CP: 'blanche',
  CE1: 'rose',
  CE2: 'jaune',
  CM1: 'rouge',
  CM2: 'orange',
};

export function inferDefaultBeltFromClass(className: string): BeltId {
  const upper = className.toUpperCase();
  for (const [level, belt] of Object.entries(ENTRY_BELT_BY_CLASS)) {
    if (upper.includes(level)) return belt;
  }
  return 'blanche';
}
