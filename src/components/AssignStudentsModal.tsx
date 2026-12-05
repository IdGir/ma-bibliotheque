import { useMemo, useState } from 'react';
import { CheckCircle2, Search, Users, X } from 'lucide-react';
import { teacherBank } from '../data/banks';
import { useAppStore } from '../store/useAppStore';
import { BeltBadge } from './BeltBadge';

interface AssignStudentsModalProps {
  onClose: () => void;
}

export function AssignStudentsModal({ onClose }: AssignStudentsModalProps) {
  const { school, assignStudentsToGroup } = useAppStore();

  const beltById = useMemo(() => new Map(teacherBank.belts.map((b) => [b.id, b])), []);
  const groups = useMemo(() => Object.values(school.groups), [school.groups]);
  const allStudents = useMemo(
    () =>
      Object.values(school.students)
        .filter((s) => s.student.active)
        .sort((a, b) => a.student.lastName.localeCompare(b.student.lastName, 'fr')),
    [school.students],
  );
  const classes = useMemo(() => [...new Set(allStudents.map((s) => s.student.className))].sort(), [allStudents]);

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [beltFilter, setBeltFilter] = useState('all');
  const [bulkGroupId, setBulkGroupId] = useState(groups[0]?.id ?? '');
  const [feedback, setFeedback] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allStudents.filter((s) => {
      if (classFilter !== 'all' && s.student.className !== classFilter) return false;
      if (beltFilter !== 'all' && s.currentBelt !== beltFilter) return false;
      if (q) {
        const hay = `${s.student.firstName} ${s.student.lastName} ${s.student.className}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allStudents, classFilter, beltFilter, search]);

  async function applyBulk() {
    if (!bulkGroupId || filtered.length === 0) return;
    await assignStudentsToGroup(
      filtered.map((s) => s.student.id),
      bulkGroupId,
      'Attribution par lot',
    );
    const grp = school.groups[bulkGroupId];
    setFeedback(`${filtered.length} élève(s) attribué(s) à ${grp?.teacherName ?? grp?.name ?? bulkGroupId}.`);
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-xl font-bold text-slate-900 flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-700" />
              Attribuer les élèves aux collègues
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Répartissez librement les élèves de plusieurs classes dans les groupes de niveau. L’historique est conservé.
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

        {/* Filtres + Attribution en lot */}
        <div className="p-4 bg-slate-50 border-b border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-44">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher un élève…"
                className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 text-sm bg-white"
              />
            </div>
            <select
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-sm bg-white"
            >
              <option value="all">Toutes classes</option>
              {classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={beltFilter}
              onChange={(e) => setBeltFilter(e.target.value)}
              className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-sm bg-white"
            >
              <option value="all">Toutes ceintures</option>
              {teacherBank.belts.map((b) => (
                <option key={b.id} value={b.id}>
                  Ceinture {b.name}
                </option>
              ))}
            </select>
          </div>

          {groups.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-blue-50 border border-blue-200 rounded-xl px-3.5 py-2.5 text-sm">
              <span className="font-semibold text-blue-950">
                Attribuer les <strong>{filtered.length}</strong> élève(s) affiché(s) à :
              </span>
              <div className="flex items-center gap-2">
                <select
                  value={bulkGroupId}
                  onChange={(e) => setBulkGroupId(e.target.value)}
                  className="rounded-xl border border-blue-300 bg-white px-2.5 py-1.5 text-sm font-semibold"
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.teacherName} — {g.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => void applyBulk()}
                  disabled={filtered.length === 0 || !bulkGroupId}
                  className="px-4 py-1.5 rounded-xl bg-blue-700 text-white font-bold text-sm hover:bg-blue-800 disabled:opacity-40"
                >
                  Appliquer
                </button>
              </div>
            </div>
          )}

          {feedback && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
              <CheckCircle2 className="w-4 h-4" /> {feedback}
            </div>
          )}
        </div>

        {/* Liste des élèves */}
        <div className="p-4 overflow-y-auto flex-1 divide-y divide-slate-100">
          {filtered.map((st) => {
            const belt = beltById.get(st.currentBelt)!;
            return (
              <div key={st.student.id} className="py-2.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div>
                    <div className="font-bold text-sm text-slate-900">
                      {st.student.firstName} {st.student.lastName}
                    </div>
                    <div className="text-xs text-slate-500">{st.student.className}</div>
                  </div>
                  <BeltBadge belt={belt} size="sm" />
                </div>

                <select
                  value={st.student.groupId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    void assignStudentsToGroup([st.student.id], nextId, 'Attribution groupe');
                  }}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold min-w-56"
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.teacherName} — {g.name}
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>

        <div className="px-6 py-3.5 border-t border-slate-200 bg-slate-50 text-right">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold hover:bg-slate-800"
          >
            Terminer
          </button>
        </div>
      </div>
    </div>
  );
}
