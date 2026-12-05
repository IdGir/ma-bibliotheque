import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import { teacherBank } from '../data/banks';
import { exportBeltsCsv, exportNotesEtSuiviJson } from '../engine/csv';
import { decidePositioningOutcome } from '../engine/rules';
import { useAppStore } from '../store/useAppStore';
import { BeltId } from '../types/domain';
import { BeltBadge, StatusPill } from '../components/BeltBadge';

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function BeltsAndReportsPage() {
  const { school } = useAppStore();
  const [tab, setTab] = useState<'lists' | 'matrix'>('lists');
  const [selectedBelt, setSelectedBelt] = useState<BeltId>('rouge');
  const [selectedClass, setSelectedClass] = useState<string>('all');

  const students = useMemo(
    () =>
      Object.values(school.students)
        .filter((s) => s.student.active)
        .sort((a, b) => a.student.lastName.localeCompare(b.student.lastName, 'fr')),
    [school.students],
  );

  const classes = useMemo(() => [...new Set(students.map((s) => s.student.className))].sort(), [students]);
  const beltItems = useMemo(() => teacherBank.items.filter((i) => i.belt === selectedBelt), [selectedBelt]);

  const classStudents = useMemo(
    () => (selectedClass === 'all' ? students : students.filter((s) => s.student.className === selectedClass)),
    [students, selectedClass],
  );

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Listes par ceinture &amp; bilans de classe</h1>
          <p className="text-sm text-slate-600">
            Mis à jour automatiquement après chaque passation Chromebook ou validation de scan papier.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => triggerDownload('ceintures-eleves.csv', exportBeltsCsv(students, teacherBank.belts), 'text/csv;charset=utf-8')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 text-slate-900 text-sm font-semibold hover:bg-slate-200"
          >
            <FileSpreadsheet className="w-4 h-4" /> Export CSV école
          </button>
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                'export-notes-et-suivi.json',
                exportNotesEtSuiviJson(students, teacherBank.belts, teacherBank.items),
                'application/json',
              )
            }
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800"
          >
            <Download className="w-4 h-4" /> Export Notes &amp; Suivi
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 print:hidden"
          >
            <Printer className="w-4 h-4" /> Imprimer la page
          </button>
        </div>
      </div>

      {/* Bascule 2 onglets simples */}
      <div className="inline-flex rounded-xl bg-slate-200/70 p-1 print:hidden">
        <button
          type="button"
          onClick={() => setTab('lists')}
          className={`px-4 py-2 rounded-lg text-sm font-bold ${
            tab === 'lists' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          Listes par ceinture
        </button>
        <button
          type="button"
          onClick={() => setTab('matrix')}
          className={`px-4 py-2 rounded-lg text-sm font-bold ${
            tab === 'matrix' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
          }`}
        >
          Bilan détaillé par classe (/8)
        </button>
      </div>

      {/* Colonnes / cartes des ceintures */}
      {tab === 'lists' && (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {teacherBank.belts.map((belt) => {
          const list = students.filter((s) => s.currentBelt === belt.id);
          return (
            <div key={belt.id} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <BeltBadge belt={belt} showLevel />
                <span className="text-sm font-bold text-slate-700">{list.length} élève(s)</span>
              </div>
              {list.length === 0 ? (
                <p className="text-xs text-slate-400 italic">Aucun élève actuellement sur cette ceinture.</p>
              ) : (
                <ul className="space-y-1.5 text-sm">
                  {list.map((st) => (
                    <li key={st.student.id} className="flex items-center justify-between">
                      <Link to={`/eleves/${st.student.id}`} className="font-medium text-slate-800 hover:text-blue-700 hover:underline">
                        {st.student.firstName} {st.student.lastName}
                      </Link>
                      <span className="text-xs text-slate-500">{st.student.className}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
      )}

      {/* Tableau de bilan de classe (type Positionnement_6-Tableaux-de-bilan-de-classe.pdf) */}
      {tab === 'matrix' && (
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Tableau de bilan par item (façon bilan de classe)</h2>
            <p className="text-xs text-slate-500">Acquis ≥ 7/8 · Fragile 5–6/8 · Non acquis ≤ 4/8. Si un item n’a été évalué que sur quelques questions (ex. 2/2), le score est ramené à une note sur 8 au prorata.</p>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <select
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-semibold"
            >
              <option value="all">Toutes les classes</option>
              {classes.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={selectedBelt}
              onChange={(e) => setSelectedBelt(e.target.value as BeltId)}
              className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-semibold"
            >
              {teacherBank.belts.map((b) => (
                <option key={b.id} value={b.id}>
                  Ceinture {b.name} ({b.level})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-600">
              <tr>
                <th className="px-3 py-2.5">Élève</th>
                <th className="px-3 py-2.5">Classe</th>
                {beltItems.map((it) => (
                  <th key={it.code} className="px-3 py-2.5" title={it.title}>
                    {it.code}
                  </th>
                ))}
                <th className="px-3 py-2.5">Orientation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {classStudents.map((st) => {
                const statuses = beltItems.map((it) => st.itemMastery[it.code]?.status ?? 'non_evalue');
                const evaluatedAny = statuses.some((s) => s !== 'non_evalue');
                const outcome = evaluatedAny
                  ? decidePositioningOutcome(
                      selectedBelt,
                      statuses.map((s) => (s === 'non_evalue' ? 'non_acquis' : s)),
                    )
                  : null;

                return (
                  <tr key={st.student.id}>
                    <td className="px-3 py-2 font-semibold text-slate-900">
                      <Link to={`/eleves/${st.student.id}`} className="hover:underline">
                        {st.student.lastName} {st.student.firstName}
                      </Link>
                    </td>
                    <td className="px-3 py-2 text-slate-600">{st.student.className}</td>
                    {beltItems.map((it) => {
                      const m = st.itemMastery[it.code];
                      return (
                        <td key={it.code} className="px-3 py-2">
                          <div className="flex flex-col gap-0.5">
                            <StatusPill status={m?.status ?? 'non_evalue'} />
                            {m && (
                              <span className="text-[11px] text-slate-500">
                                {m.score}/{m.maxScore}
                              </span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                    <td className="px-3 py-2 text-xs font-bold">
                      {!outcome
                        ? '—'
                        : outcome.decision === 'monter'
                        ? 'Monter ↑'
                        : outcome.decision === 'descendre'
                        ? 'Descendre ↓'
                        : 'Travailler cette ceinture'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
      )}
    </div>
  );
}
