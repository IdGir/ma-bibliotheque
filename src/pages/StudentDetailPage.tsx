import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Award, BookOpen, CheckCircle2, History, Layers, Printer, Save, ShieldAlert } from 'lucide-react';
import { teacherBank } from '../data/banks';
import { openPrintableDiploma, openPrintableSheetsWindow } from '../paper/sheetGeometry';
import { useAppStore } from '../store/useAppStore';
import { AnswerRecord, BeltId } from '../types/domain';
import { BeltBadge, StatusPill } from '../components/BeltBadge';

const TRAINING_PDF_BELTS = new Set<BeltId>(['violette', 'jaune', 'rouge', 'orange', 'marron', 'verte']);

export function StudentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { school, role, appendEvent } = useAppStore();
  const studentView = id ? school.students[id] : undefined;

  const beltById = useMemo(() => new Map(teacherBank.belts.map((b) => [b.id, b])), []);
  const groups = useMemo(() => Object.values(school.groups), [school.groups]);

  const [overrideBelt, setOverrideBelt] = useState<BeltId>('rouge');
  const [overrideReason, setOverrideReason] = useState('');
  const [newGroupId, setNewGroupId] = useState('');
  const [groupReason, setGroupReason] = useState('');

  // Saisie rapide d'un positionnement papier (par item /8)
  const [posBelt, setPosBelt] = useState<BeltId>('rouge');
  const [posScores, setPosScores] = useState<Record<string, number>>({});
  const [feedback, setFeedback] = useState('');

  if (!studentView) {
    return (
      <div className="max-w-4xl mx-auto p-6 space-y-4">
        <Link to="/" className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline">
          <ArrowLeft className="w-4 h-4" /> Retour au tableau de bord
        </Link>
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-600">
          Élève introuvable.
        </div>
      </div>
    );
  }

  const curBeltMeta = beltById.get(studentView.currentBelt)!;
  const curBeltItems = teacherBank.items.filter((i) => i.belt === studentView.currentBelt);
  const posBeltItems = teacherBank.items.filter((i) => i.belt === posBelt);

  async function saveManualOverride() {
    if (!studentView || !overrideReason.trim()) return;
    await appendEvent({
      type: 'belt.manual_override',
      payload: {
        studentId: studentView.student.id,
        fromBelt: studentView.currentBelt,
        toBelt: overrideBelt,
        reason: overrideReason.trim(),
      },
    });
    setOverrideReason('');
    setFeedback('Correction manuelle enregistrée et tracée.');
  }

  async function saveGroupChange() {
    if (!studentView || !newGroupId || newGroupId === studentView.student.groupId) return;
    await appendEvent({
      type: 'student.group_changed',
      payload: {
        studentId: studentView.student.id,
        fromGroupId: studentView.student.groupId,
        toGroupId: newGroupId,
        reason: groupReason.trim() || undefined,
      },
    });
    setGroupReason('');
    setFeedback('Changement de groupe enregistré avec conservation de l’historique.');
  }

  async function savePositioningScores() {
    if (!studentView) return;
    const answers: AnswerRecord[] = [];
    let totalScore = 0;
    for (const it of posBeltItems) {
      const sc = Math.max(0, Math.min(8, posScores[it.code] ?? 8));
      totalScore += sc;
      for (let q = 0; q < 8; q++) {
        answers.push({
          questionId: `manual-pos-${it.code}-${q + 1}`,
          itemCode: it.code,
          comp: (q % 4) + 1,
          rawAnswer: q < sc ? 'juste' : 'faux',
          isCorrect: q < sc,
        });
      }
    }
    await appendEvent({
      type: 'passation.recorded',
      payload: {
        dedupKey: `pos-manual-${studentView.student.id}-${posBelt}-${Date.now()}`,
        studentId: studentView.student.id,
        kind: 'positioning',
        beltId: posBelt,
        version: 1,
        source: 'papier',
        answers,
        score: totalScore,
        maxScore: posBeltItems.length * 8,
      },
    });
    setFeedback(`Positionnement ${beltById.get(posBelt)?.name} enregistré (${totalScore}/${posBeltItems.length * 8}).`);
  }

  return (
    <div className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={() => navigate(-1)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:underline">
          <ArrowLeft className="w-4 h-4" /> Retour
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const versions = teacherBank.tests15[studentView.currentBelt] ?? [];
              const chosen = versions[0];
              if (chosen) {
                void openPrintableSheetsWindow([
                  { student: studentView, belt: curBeltMeta, version: chosen.version, questions: chosen.questions },
                ]);
              }
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-800 font-semibold text-sm hover:bg-slate-100"
          >
            <Printer className="w-4 h-4" /> Sa feuille (15 calculs)
          </button>
          {studentView.validatedBelts.length > 0 && (
            <button
              type="button"
              onClick={() => {
                const b = beltById.get(studentView.validatedBelts[studentView.validatedBelts.length - 1])!;
                openPrintableDiploma(studentView, b, new Date().toLocaleDateString('fr-FR'));
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 text-slate-950 font-bold text-sm hover:bg-amber-400"
            >
              <Award className="w-4 h-4" /> Imprimer le diplôme
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-sm font-semibold text-emerald-900">
          {feedback}
        </div>
      )}

      {/* En-tête fiche élève + Livret longitudinal CP -> CM2 */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {studentView.student.firstName} {studentView.student.lastName}
            </h1>
            <p className="text-sm text-slate-600">
              Classe : <strong>{studentView.student.className}</strong> · Groupe :{' '}
              <strong>{school.groups[studentView.student.groupId]?.name ?? studentView.student.groupId}</strong>
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold uppercase text-slate-500">Ceinture en cours</span>
            <BeltBadge belt={curBeltMeta} size="lg" showLevel />
          </div>
        </div>

        {/* Frise du livret scolaire CP -> CM2 */}
        <div>
          <h2 className="text-xs font-bold uppercase text-slate-500 mb-2">Livret de progression CP → CM2</h2>
          <div className="flex flex-wrap gap-2">
            {teacherBank.belts.map((b) => {
              const done = studentView.validatedBelts.includes(b.id);
              const current = studentView.currentBelt === b.id;
              return (
                <div
                  key={b.id}
                  className={`px-3 py-2 rounded-xl border text-xs flex items-center gap-1.5 ${
                    done
                      ? 'border-emerald-400 bg-emerald-50 font-bold text-emerald-950'
                      : current
                      ? 'border-blue-600 bg-blue-50 font-bold text-blue-950 ring-2 ring-blue-200'
                      : 'border-slate-200 bg-slate-50 text-slate-500'
                  }`}
                >
                  <span className="w-3 h-3 rounded-full border border-black/20" style={{ backgroundColor: b.col }} />
                  <span>{b.name}</span>
                  {done && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />}
                  {current && <span>(en cours)</span>}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Compétences à travailler d'abord + renvoi vers Cartes/Mémos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-blue-700" />
            Compétences à travailler d’abord ({curBeltMeta.name})
          </h2>

          {curBeltItems.map((it) => {
            const mastery = studentView.itemMastery[it.code];
            const hasSupport = TRAINING_PDF_BELTS.has(it.belt);
            return (
              <div key={it.code} className="rounded-xl border border-slate-200 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-bold text-slate-900">
                    {it.code} — {it.title}
                  </div>
                  <StatusPill status={mastery?.status ?? 'non_evalue'} />
                </div>
                <p className="text-xs text-slate-600 italic">Je retiens : {it.idee}</p>
                <div className="text-xs text-slate-700 space-y-1">
                  {it.comps.map((c, ci) => {
                    const compScore = mastery?.compScores[ci] ?? 0;
                    const compTot = mastery?.compTotals[ci] ?? 0;
                    const weak = compTot > 0 && compScore / compTot < 0.75;
                    return (
                      <div
                        key={ci}
                        className={`flex items-center justify-between px-2 py-1 rounded ${
                          weak ? 'bg-amber-50 text-amber-950 font-semibold' : ''
                        }`}
                      >
                        <span>
                          {it.code}.{ci + 1} · {c}
                        </span>
                        {compTot > 0 && (
                          <span className="ml-2 shrink-0">
                            {compScore}/{compTot}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
                <div className="text-[11px] text-blue-800 bg-blue-50 rounded-lg px-2.5 py-1.5">
                  {hasSupport
                    ? `Supports CEINTURES : Memos-A5_${it.belt}.pdf · Cartes-A6_${it.belt}.pdf · Cartes-Leitner_${it.belt}.pdf (${it.code})`
                    : `Ceinture ${it.belt} (${curBeltMeta.level}) : mémos et exercices prêts dans la banque (PDF A5/A6 à générer selon le même modèle).`}
                </div>
              </div>
            );
          })}
        </div>

        <div className="space-y-4">
          {/* Saisie rapide d'un positionnement papier /8 (replié par défaut) */}
          <details className="bg-white rounded-2xl border border-slate-200 p-4 group">
            <summary className="list-none cursor-pointer flex items-center justify-between font-bold text-slate-900">
              <span className="flex items-center gap-2">
                <Layers className="w-5 h-5 text-emerald-700" />
                Saisir une feuille de positionnement (/8 par item)
              </span>
              <span className="text-xs text-slate-500 group-open:hidden whitespace-nowrap">Ouvrir ▾</span>
              <span className="text-xs text-slate-500 hidden group-open:inline">Fermer ▴</span>
            </summary>
            <div className="mt-4 space-y-3">
              <select
                value={posBelt}
                onChange={(e) => {
                  setPosBelt(e.target.value as BeltId);
                  setPosScores({});
                }}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-semibold"
              >
                {teacherBank.belts.map((b) => (
                  <option key={b.id} value={b.id}>
                    Ceinture {b.name} ({b.level})
                  </option>
                ))}
              </select>
              <div className="space-y-2">
                {posBeltItems.map((it) => (
                  <div key={it.code} className="flex items-center justify-between gap-2 text-sm">
                    <span className="truncate font-medium text-slate-800">
                      {it.code} · {it.title}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <input
                        type="number"
                        min={0}
                        max={8}
                        value={posScores[it.code] ?? 8}
                        onChange={(e) => setPosScores((p) => ({ ...p, [it.code]: Number(e.target.value) }))}
                        className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-center font-bold"
                      />
                      <span className="text-xs text-slate-500">/ 8</span>
                    </div>
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void savePositioningScores()}
                className="w-full py-2.5 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700"
              >
                Enregistrer ce positionnement
              </button>
            </div>
          </details>

          {/* Correction manuelle tracée + changement de groupe (replié par défaut) */}
          <details className="bg-white rounded-2xl border border-slate-200 p-4 group">
            <summary className="list-none cursor-pointer flex items-center justify-between font-bold text-slate-900">
              <span className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-amber-600" />
                Changer manuellement de ceinture ou de groupe
              </span>
              <span className="text-xs text-slate-500 group-open:hidden whitespace-nowrap">Ouvrir ▾</span>
              <span className="text-xs text-slate-500 hidden group-open:inline">Fermer ▴</span>
            </summary>
            <div className="mt-4 space-y-4">
              <div className="space-y-2 border-b border-slate-200 pb-4">
                <div className="text-xs font-bold uppercase text-slate-500">Changer manuellement la ceinture</div>
                <div className="flex gap-2">
                  <select
                    value={overrideBelt}
                    onChange={(e) => setOverrideBelt(e.target.value as BeltId)}
                    className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-sm font-semibold"
                  >
                    {teacherBank.belts.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="Motif (ex: erreur d’homonyme)"
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => void saveManualOverride()}
                    disabled={!overrideReason.trim()}
                    className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-sm font-bold disabled:opacity-40"
                  >
                    <Save className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold uppercase text-slate-500">
                  Changer de groupe {role !== 'direction' ? '' : '(Direction)'}
                </div>
                <div className="flex gap-2">
                  <select
                    value={newGroupId || studentView.student.groupId}
                    onChange={(e) => setNewGroupId(e.target.value)}
                    className="rounded-xl border border-slate-300 px-2.5 py-1.5 text-sm font-semibold"
                  >
                    {groups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={groupReason}
                    onChange={(e) => setGroupReason(e.target.value)}
                    placeholder="Note optionnelle"
                    className="flex-1 rounded-xl border border-slate-300 px-3 py-1.5 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => void saveGroupChange()}
                    className="px-3 py-1.5 rounded-xl bg-blue-700 text-white text-sm font-bold"
                  >
                    OK
                  </button>
                </div>
              </div>
            </div>
          </details>

          {/* Historique complet */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <History className="w-5 h-5 text-slate-600" />
              Historique des passations &amp; décisions
            </h2>
            {studentView.passations.length === 0 && studentView.manualOverrides.length === 0 ? (
              <p className="text-sm text-slate-500">Aucune passation enregistrée.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {studentView.passations
                  .slice()
                  .reverse()
                  .map((p) => (
                    <li key={p.eventId} className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <div>
                        <span className="font-semibold">
                          {p.kind === 'test15' ? 'Test 15 calculs' : 'Positionnement'} ·{' '}
                          {beltById.get(p.beltId)?.name} (v{p.version})
                        </span>
                        <div className="text-xs text-slate-500">
                          {new Date(p.timestamp).toLocaleString('fr-FR')} · {p.source}
                          {p.durationSec ? ` · ${p.durationSec} s` : ''}
                        </div>
                      </div>
                      <span className="font-bold">
                        {p.score}/{p.maxScore} {p.passed ? '✔' : ''}
                      </span>
                    </li>
                  ))}
                {studentView.manualOverrides.map((o, idx) => (
                  <li key={idx} className="text-xs bg-amber-50 border border-amber-200 rounded-lg p-2">
                    <strong>Correction manuelle</strong> vers {beltById.get(o.toBelt)?.name} par {o.author} (
                    {new Date(o.date).toLocaleDateString('fr-FR')}) : {o.reason}
                  </li>
                ))}
                {studentView.groupHistory.map((g, idx) => (
                  <li key={idx} className="text-xs bg-slate-50 border border-slate-200 rounded-lg p-2">
                    Changement de groupe ({new Date(g.date).toLocaleDateString('fr-FR')}) : {g.fromGroupId} → {g.toGroupId}{' '}
                    {g.reason ? `(${g.reason})` : ''}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
