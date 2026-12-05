import { Award, CheckCircle2, Circle, AlertTriangle, HelpCircle } from 'lucide-react';
import { BeltId, BeltMeta, ItemStatus } from '../types/domain';

const BELT_SYMBOLS: Record<BeltId, string> = {
  blanche: '○',
  bleue: '◇',
  rose: '△',
  violette: '☆',
  jaune: '◈',
  rouge: '◆',
  orange: '▲',
  marron: '■',
  verte: '★',
};

export function BeltBadge({
  belt,
  size = 'md',
  showLevel = false,
}: {
  belt: BeltMeta;
  size?: 'sm' | 'md' | 'lg';
  showLevel?: boolean;
}) {
  const pad =
    size === 'sm'
      ? 'px-2 py-0.5 text-xs'
      : size === 'lg'
      ? 'px-3.5 py-1.5 text-base'
      : 'px-2.5 py-1 text-sm';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold border border-black/15 shadow-xs ${pad}`}
      style={{ backgroundColor: belt.col, color: belt.ink }}
      title={`Ceinture ${belt.name} (${belt.level})`}
    >
      <span aria-hidden="true">{BELT_SYMBOLS[belt.id]}</span>
      <span>{belt.name}</span>
      {showLevel && <span className="opacity-80 text-xs">({belt.level})</span>}
    </span>
  );
}

export function StatusPill({ status }: { status: ItemStatus }) {
  if (status === 'acquis') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 px-2 py-0.5 text-xs font-semibold">
        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
        Acquis
      </span>
    );
  }
  if (status === 'fragile') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 text-amber-950 border border-amber-300 px-2 py-0.5 text-xs font-semibold">
        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
        Fragile
      </span>
    );
  }
  if (status === 'non_acquis') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 text-rose-900 border border-rose-300 px-2 py-0.5 text-xs font-semibold">
        <Circle className="w-3.5 h-3.5 fill-rose-600" aria-hidden="true" />
        À revoir
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 text-slate-600 border border-slate-300 px-2 py-0.5 text-xs font-medium">
      <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
      Non évalué
    </span>
  );
}

export function BeltMedalIcon({ belt }: { belt: BeltMeta }) {
  return (
    <span
      className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-black/15"
      style={{ backgroundColor: belt.col, color: belt.ink }}
    >
      <Award className="w-4 h-4" />
    </span>
  );
}
