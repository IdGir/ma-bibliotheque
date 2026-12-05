import { useMemo, useState } from 'react';
import { CheckCircle2, Save, Sparkles, X } from 'lucide-react';
import { DEFAULT_RULES } from '../config/rules';
import { teacherBank } from '../data/banks';
import { nextBelt } from '../engine/rules';
import { useAppStore } from '../store/useAppStore';
import { BeltEvent, SCHEMA_VERSION, StudentView } from '../types/domain';
import { BeltBadge } from './BeltBadge';

interface QuickScoreModalProps {
  students: StudentView[];
  initialStudentId?: string;
  onClose: () => void;
}

export function QuickScoreModal({ students, initialStudentId, onClose }: QuickScoreModalProps) {
  const { deviceId, teacherName, appendManyEvents } = useAppStore();
  const beltById = useMemo(() => new Map(teacherBank.belts.map((b) => [b.id, b])), []);

  const targetStudents = useMemo(
    () => (initialStudentId ? students.filter((s) => s.student.id === initialStudentId) : students),
    [students, initialStudentId],
  );

  const [scores, setScores] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const filledCount = Object.values(scores).filter((v) => v.trim() !== '' && !Number.isNaN(Number(v))).length;

  function setScore(studentId: string, val: string) {
    setScores((prev) => ({ ...prev, [studentId]: val }));
  }

  async function handleSave() {
    if (filledCount === 0) return;
    setSaving(true);
    try {
      const now = new Date().toISOString();
      const day = now.slice(0, 10);
      const batch: BeltEvent[] = [];

      for (const st of targetStudents) {
        const raw = (scores[st.student.id] ?? '').trim();
        if (raw === '') continue;
        const num = Math.max(0, Math.min(DEFAULT_RULES.test15Total, Math.round(Number(raw))));
        if (Number.isNaN(num)) continue;
        const passed = num >= DEFAULT_RULES.test15PassScore;

        batch.push({
          id: `ev-quick-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          schemaVersion: SCHEMA_VERSION,
          type: 'passation.recorded',
          timestamp: now,
          deviceId,
          author: teacherName || 'Enseignant',
          payload: {
            dedupKey: `quick-${st.student.id}-${st.currentBelt}-${day}-${num}`,
            studentId: st.student.id,
            kind: 'test15',
            beltId: st.currentBelt,
            version: 1,
            source: 'papier',
            answers: [],
            score: num,
            maxScore: DEFAULT_RULES.test15Total,
            passed,
            validatedBy: teacherName || 'Enseignant',
            validatedAt: now,
          },
        });
      }

      if (batch.length > 0) {
        await appendManyEvents(batch);
      }
      onClose();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[88vh] flex flex-col shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {targetStudents.length === 1
                ? `Noter ${targetStudents[0].student.firstName} ${targetStudents[0].student.lastName}`
                : 'Noter les résultats (/15)'}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Cliquez sur <strong>Validé ✔</strong> ou <strong>À reprendre</strong>, ou tapez la note exacte sur 15.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:bg-slate-100"
            aria-label="Fermer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-2.5 flex-1">
          {targetStudents.map((st) => {
            const belt = beltById.get(st.currentBelt)!;
            const raw = scores[st.student.id] ?? '';
            const num = raw.trim() !== '' ? Number(raw) : null;
            const willPass = num !== null && !Number.isNaN(num) && num >= DEFAULT_RULES.test15PassScore;
            const nxtId = nextBelt(st.currentBelt);
            const nxtMeta = nxtId ? beltById.get(nxtId) : null;

            return (
              <div
                key={st.student.id}
                className={`flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl border ${
                  willPass
                    ? 'border-emerald-300 bg-emerald-50/50'
                    : num !== null
                    ? 'border-rose-200 bg-rose-50/30'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="space-y-1 min-w-44">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-sm">
                      {st.student.firstName} {st.student.lastName}
                    </span>
                    <BeltBadge belt={belt} size="sm" />
                  </div>
                  {willPass && nxtMeta && (
                    <div className="text-xs font-bold text-emerald-800 flex items-center gap-1">
                      <Sparkles className="w-3.5 h-3.5" /> Passe en ceinture {nxtMeta.name}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setScore(st.student.id, '10')}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border ${
                      num !== null && !willPass
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-white text-rose-800 border-rose-200 hover:bg-rose-50'
                    }`}
                  >
                    À reprendre
                  </button>
                  <button
                    type="button"
                    onClick={() => setScore(st.student.id, '14')}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
                      willPass
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-white text-emerald-800 border-emerald-200 hover:bg-emerald-50'
                    }`}
                  >
                    Validé ✔
                  </button>

                  <div className="flex items-center gap-1 ml-1">
                    <input
                      type="number"
                      min={0}
                      max={15}
                      value={raw}
                      onChange={(e) => setScore(st.student.id, e.target.value)}
                      placeholder="—"
                      aria-label={`Note sur 15 pour ${st.student.firstName}`}
                      className="w-14 px-2 py-1.5 rounded-xl border border-slate-300 text-center font-bold text-sm bg-white"
                    />
                    <span className="text-xs font-semibold text-slate-500">/15</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="text-xs font-semibold text-slate-600 flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
            {filledCount} note{filledCount > 1 ? 's' : ''} à enregistrer
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-100"
            >
              Annuler
            </button>
            <button
              type="button"
              disabled={saving || filledCount === 0}
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 disabled:opacity-40"
            >
              <Save className="w-4 h-4" /> Enregistrer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
