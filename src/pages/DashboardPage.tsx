import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Award,
  ClipboardCheck,
  Eye,
  Laptop,
  Printer,
  QrCode,
  Search,
  Sparkles,
  UserCog,
  Users,
} from 'lucide-react';
import { teacherBank } from '../data/banks';
import { buildKioskBaseUrl, buildKioskUrl } from '../engine/kioskLink';
import { openPrintableDiploma, openPrintableSheetsWindow, PrintableSheetEntry } from '../paper/sheetGeometry';
import { useAppStore } from '../store/useAppStore';
import { BeltId, StudentView } from '../types/domain';
import { BeltBadge } from '../components/BeltBadge';
import { ColleaguePicker } from '../components/ColleaguePicker';
import { QuickScoreModal } from '../components/QuickScoreModal';
import { AssignStudentsModal } from '../components/AssignStudentsModal';

type SimpleFilter = 'all' | 'priority' | 'ready';

function getShortStatus(st: StudentView): { label: string; cls: string } | null {
  if (st.readyToPass) return { label: 'Prêt ✔', cls: 'bg-emerald-100 text-emerald-900' };
  if (st.needsReview) return { label: 'À reprendre', cls: 'bg-rose-100 text-rose-900' };
  if (st.stagnant) return { label: 'Stagnant', cls: 'bg-amber-100 text-amber-950' };
  if (st.neverEvaluated) return { label: 'À évaluer', cls: 'bg-slate-100 text-slate-600' };
  return null;
}

export function DashboardPage() {
  const { school, activeGroupId, role, teacherName, profileChosen, syncConfig, loadDemoDataset } = useAppStore();

  const [scope, setScope] = useState<'group' | 'school'>(() =>
    activeGroupId !== 'all' ? 'group' : 'school',
  );
  const [search, setSearch] = useState('');
  const [simpleFilter, setSimpleFilter] = useState<SimpleFilter>('all');
  const [classFilter, setClassFilter] = useState('all');
  const [beltFilter, setBeltFilter] = useState('all');
  const [groupFilterSchool, setGroupFilterSchool] = useState('all');

  const [quickScoreTargetId, setQuickScoreTargetId] = useState<string | null | undefined>(undefined);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showChromebookModal, setShowChromebookModal] = useState(false);
  const [sessionQrUrl, setSessionQrUrl] = useState('');
  const [sessionLink, setSessionLink] = useState('');

  useEffect(() => {
    setScope(activeGroupId !== 'all' ? 'group' : 'school');
  }, [activeGroupId]);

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

  const myStudents = useMemo(
    () => (activeGroupId === 'all' ? allStudents : allStudents.filter((s) => s.student.groupId === activeGroupId)),
    [allStudents, activeGroupId],
  );

  const scopedStudents = scope === 'group' ? myStudents : allStudents;

  const counts = useMemo(
    () => ({
      total: scopedStudents.length,
      priority: scopedStudents.filter((s) => s.needsReview || s.stagnant).length,
      ready: scopedStudents.filter((s) => s.readyToPass).length,
    }),
    [scopedStudents],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedStudents.filter((s) => {
      if (simpleFilter === 'priority' && !s.needsReview && !s.stagnant) return false;
      if (simpleFilter === 'ready' && !s.readyToPass) return false;
      if (scope === 'school') {
        if (classFilter !== 'all' && s.student.className !== classFilter) return false;
        if (beltFilter !== 'all' && s.currentBelt !== beltFilter) return false;
        if (groupFilterSchool !== 'all' && s.student.groupId !== groupFilterSchool) return false;
      }
      if (q) {
        const hay = `${s.student.firstName} ${s.student.lastName} ${s.student.className}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [scopedStudents, simpleFilter, scope, classFilter, beltFilter, groupFilterSchool, search]);

  if (allStudents.length === 0) {
    return (
      <div className="max-w-3xl mx-auto p-6">
        <div className="bg-white rounded-3xl border border-slate-200 p-10 text-center space-y-4">
          <Users className="w-12 h-12 text-blue-600 mx-auto" />
          <h1 className="text-2xl font-bold text-slate-900">Bienvenue dans Ceintures</h1>
          <p className="text-slate-600 max-w-md mx-auto text-sm">
            Importez la liste des élèves de l’école ou chargez l’exemple de démonstration pour essayer tout de suite.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void loadDemoDataset()}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-700 text-white font-bold hover:bg-blue-800"
            >
              <Sparkles className="w-4 h-4" /> Charger l’exemple (14 élèves)
            </button>
            <Link
              to="/reglages"
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-100 text-slate-900 font-semibold hover:bg-slate-200"
            >
              Importer mes élèves (CSV)
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!profileChosen) {
    return <ColleaguePicker />;
  }

  const readOnlyView = scope === 'school' && role !== 'direction';
  const activeGroup = activeGroupId !== 'all' ? school.groups[activeGroupId] : undefined;

  async function printSheetsFor(list: StudentView[]) {
    if (list.length === 0) return;
    const entries: PrintableSheetEntry[] = list.map((st) => {
      const beltId = st.currentBelt as BeltId;
      const belt = beltById.get(beltId)!;
      const pastV = new Set(
        st.passations.filter((p) => p.kind === 'test15' && p.beltId === beltId).map((p) => p.version),
      );
      const versions = teacherBank.tests15[beltId] ?? [];
      const chosen = versions.find((v) => !pastV.has(v.version)) ?? versions[0];
      return {
        student: st,
        belt,
        version: chosen.version,
        questions: chosen.questions,
      };
    });
    await openPrintableSheetsWindow(entries);
  }

  async function openChromebookQr() {
    const groupTitle = activeGroup ? activeGroup.name : 'École';
    const url = buildKioskUrl(window.location.href, {
      g: groupTitle,
      e: myStudents.map((st) => [
        st.student.id,
        st.student.firstName,
        st.student.lastName ? st.student.lastName[0] : '',
        st.student.className,
        st.currentBelt,
      ]),
      d: syncConfig.dropShareUrl || undefined,
      p: syncConfig.dropPassword || undefined,
    });
    setSessionLink(url);
    setSessionQrUrl(await QRCode.toDataURL(url, { width: 220, margin: 1 }));
    setShowChromebookModal(true);
  }

  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-5">
      {/* En-tête sobre */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {scope === 'school'
              ? 'Toute l’école'
              : activeGroup
              ? `Mes élèves — ${activeGroup.name}`
              : `Mes élèves (${teacherName || 'Enseignant'})`}
          </h1>
          <p className="text-sm text-slate-500">
            {scopedStudents.length} élève{scopedStudents.length > 1 ? 's' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeGroupId !== 'all' && (
            <div className="inline-flex rounded-xl bg-slate-200/70 p-1">
              <button
                type="button"
                onClick={() => setScope('group')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${
                  scope === 'group' ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-600'
                }`}
              >
                Mes élèves ({myStudents.length})
              </button>
              <button
                type="button"
                onClick={() => setScope('school')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 ${
                  scope === 'school' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                <Eye className="w-3.5 h-3.5" /> Toute l’école
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowAssignModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 text-xs font-bold hover:bg-slate-100"
          >
            <UserCog className="w-4 h-4" /> Répartir les groupes
          </button>
        </div>
      </div>

      {/* 3 grandes actions nettes (sans duplication) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <button
          type="button"
          onClick={() => void printSheetsFor(myStudents)}
          disabled={myStudents.length === 0 || readOnlyView}
          className="flex items-center gap-3.5 p-4 rounded-2xl bg-blue-700 hover:bg-blue-800 text-white text-left transition-colors disabled:opacity-40"
        >
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <Printer className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-sm">Imprimer les feuilles</div>
            <div className="text-xs text-blue-100">1 feuille par élève (15 calculs)</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => setQuickScoreTargetId(null)}
          disabled={myStudents.length === 0 || readOnlyView}
          className="flex items-center gap-3.5 p-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white text-left transition-colors disabled:opacity-40"
        >
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <ClipboardCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-sm">Noter les résultats (/15)</div>
            <div className="text-xs text-emerald-100">Saisie rapide sans scanner</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => void openChromebookQr()}
          disabled={myStudents.length === 0 || readOnlyView}
          className="flex items-center gap-3.5 p-4 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white text-left transition-colors disabled:opacity-40"
        >
          <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <Laptop className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-sm">Lancer sur Chromebooks</div>
            <div className="text-xs text-slate-300">Lien &amp; QR 100 % élève</div>
          </div>
        </button>
      </div>

      {/* Ligne de recherche & 3 filtres simples */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['all', `Tous (${counts.total})`],
              ['priority', `À voir en priorité (${counts.priority})`],
              ['ready', `Prêts pour le test (${counts.ready})`],
            ] as [SimpleFilter, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSimpleFilter(key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition-colors ${
                simpleFilter === key
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher…"
              className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-300 bg-white text-sm w-44"
            />
          </div>

          {scope === 'school' && (
            <>
              <select
                value={groupFilterSchool}
                onChange={(e) => setGroupFilterSchool(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
              >
                <option value="all">Tous groupes</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.teacherName} — {g.name}
                  </option>
                ))}
              </select>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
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
                className="rounded-xl border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
              >
                <option value="all">Toutes ceintures</option>
                {teacherBank.belts.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
      </div>

      {scope === 'school' && role !== 'direction' && (
        <div className="rounded-xl bg-slate-100 border border-slate-200 px-3.5 py-2 text-xs text-slate-600">
          Vue de toute l’école en lecture. Revenez sur <strong>Mes élèves</strong> pour travailler avec votre groupe.
        </div>
      )}

      {/* Liste en lignes propres et aérées */}
      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100 overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">Aucun élève ne correspond à ce filtre.</div>
        ) : (
          filtered.map((st) => {
            const belt = beltById.get(st.currentBelt)!;
            const badge = getShortStatus(st);
            const grp = school.groups[st.student.groupId];
            const lastPass = st.passations.length > 0 ? st.passations[st.passations.length - 1] : null;
            const lastValidated =
              st.validatedBelts.length > 0 ? beltById.get(st.validatedBelts[st.validatedBelts.length - 1]) : null;

            return (
              <div
                key={st.student.id}
                className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/80 transition-colors"
              >
                <div className="min-w-44 flex-1">
                  <Link
                    to={`/eleves/${st.student.id}`}
                    className="font-bold text-slate-900 hover:text-blue-700 hover:underline text-base"
                  >
                    {st.student.firstName} {st.student.lastName}
                  </Link>
                  <div className="text-xs text-slate-500">
                    {st.student.className}
                    {scope === 'school' && grp ? ` · ${grp.teacherName}` : ''}
                    {lastPass ? ` · Dernier test : ${lastPass.score}/${lastPass.maxScore}` : ''}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <BeltBadge belt={belt} size="sm" />
                  {badge && (
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${badge.cls}`}>{badge.label}</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setQuickScoreTargetId(st.student.id)}
                    disabled={readOnlyView}
                    className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-bold disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Noter /15
                  </button>
                  <button
                    type="button"
                    onClick={() => void printSheetsFor([st])}
                    className="p-2 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                    title="Imprimer sa feuille (15 calculs)"
                  >
                    <Printer className="w-4 h-4" />
                  </button>
                  {lastValidated && (
                    <button
                      type="button"
                      onClick={() => openPrintableDiploma(st, lastValidated, new Date().toLocaleDateString('fr-FR'))}
                      className="p-2 rounded-xl text-amber-600 hover:bg-amber-50"
                      title={`Imprimer le diplôme ${lastValidated.name}`}
                    >
                      <Award className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Modale Saisie rapide /15 */}
      {quickScoreTargetId !== undefined && (
        <QuickScoreModal
          students={scopedStudents}
          initialStudentId={quickScoreTargetId ?? undefined}
          onClose={() => setQuickScoreTargetId(undefined)}
        />
      )}

      {/* Modale Attribution des élèves */}
      {showAssignModal && <AssignStudentsModal onClose={() => setShowAssignModal(false)} />}

      {/* Modale QR / Lien 100 % Élève */}
      {showChromebookModal && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-xl text-center">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <QrCode className="w-5 h-5 text-blue-700" /> Accès 100 % Élève (Chromebooks)
              </h2>
              <button
                type="button"
                onClick={() => setShowChromebookModal(false)}
                className="text-slate-500 hover:text-slate-900 font-bold px-2 py-1"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Ce lien ouvre uniquement l’<strong>Espace Élève</strong> (sans menu enseignant) avec les prénoms de{' '}
              <strong>{activeGroup ? activeGroup.name : 'l’école'}</strong>.
            </p>
            {sessionQrUrl && (
              <img src={sessionQrUrl} alt="QR Chromebook" className="w-44 h-44 mx-auto rounded-xl border p-2 bg-white" />
            )}
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => navigator.clipboard?.writeText(sessionLink)}
                className="px-4 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-bold hover:bg-blue-800"
              >
                Copier le lien élève
              </button>
              <a
                href={sessionLink}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-2.5 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
              >
                Ouvrir l’espace élève ↗
              </a>
            </div>
            <div className="text-[11px] text-slate-500 pt-2 border-t border-slate-100">
              Favori permanent Chromebook (accès libre) :{' '}
              <a
                href={buildKioskBaseUrl(window.location.href)}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-blue-700 hover:underline break-all"
              >
                {buildKioskBaseUrl(window.location.href)}
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


