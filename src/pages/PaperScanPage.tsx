import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  FileUp,
  Keyboard,
  Loader2,
  ScanLine,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { teacherBank } from '../data/banks';
import { DEFAULT_RULES } from '../config/rules';
import { isAnswerAccepted } from '../engine/normalize';
import {
  buildSyntheticScannedCanvas,
  loadPagesToCanvases,
  processScannedCanvas,
  ScannedPageResult,
} from '../paper/scanner';
import { useAppStore } from '../store/useAppStore';
import { AnswerRecord, BeltId, TeacherQuestion } from '../types/domain';
import { BeltBadge } from '../components/BeltBadge';

interface DraftCopy {
  uid: string;
  pageIndex: number;
  studentId: string;
  beltId: BeltId;
  version: number;
  fiducialsFound: number;
  rotated180: boolean;
  previewDataUrl: string;
  items: Array<{
    cropDataUrl: string;
    rawAnswer: string;
    confidence: number;
    isBlank: boolean;
    manualOk: boolean | null; // null = auto OCR/norm, true/false = forcé par enseignant
  }>;
  saved: boolean;
}

export function PaperScanPage() {
  const { school, teacherName, activeGroupId, appendEvent } = useAppStore();
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [copies, setCopies] = useState<DraftCopy[]>([]);
  const [selectedUid, setSelectedUid] = useState<string | null>(null);
  const [fastMode, setFastMode] = useState(true);
  const [confidenceThreshold, setConfidenceThreshold] = useState(0.7);
  const [showOnlyUncertain, setShowOnlyUncertain] = useState(false);

  const students = useMemo(
    () =>
      Object.values(school.students)
        .filter((s) => s.student.active)
        .sort((a, b) => a.student.lastName.localeCompare(b.student.lastName, 'fr')),
    [school.students],
  );
  const myGroupStudents = useMemo(
    () => (activeGroupId === 'all' ? students : students.filter((s) => s.student.groupId === activeGroupId)),
    [students, activeGroupId],
  );
  const otherStudents = useMemo(
    () => (activeGroupId === 'all' ? [] : students.filter((s) => s.student.groupId !== activeGroupId)),
    [students, activeGroupId],
  );
  const beltById = useMemo(() => new Map(teacherBank.belts.map((b) => [b.id, b])), []);

  function buildCopyFromScan(scan: ScannedPageResult): DraftCopy {
    const beltId = (scan.qr?.b && beltById.has(scan.qr.b as BeltId) ? scan.qr.b : 'rouge') as BeltId;
    const version = scan.qr?.v ?? 1;
    const fallbackStudentId = myGroupStudents[0]?.student.id ?? students[0]?.student.id ?? '';
    const studentId = scan.qr?.s && school.students[scan.qr.s] ? scan.qr.s : fallbackStudentId;
    return {
      uid: `scan-${Date.now()}-${scan.pageIndex}-${Math.random().toString(36).slice(2, 6)}`,
      pageIndex: scan.pageIndex,
      studentId,
      beltId,
      version,
      fiducialsFound: scan.fiducialsFound,
      rotated180: scan.rotated180,
      previewDataUrl: scan.previewDataUrl,
      items: scan.boxes.map((b) => ({
        cropDataUrl: b.cropDataUrl,
        rawAnswer: b.ocrText,
        confidence: b.confidence,
        isBlank: b.isBlank,
        manualOk: null,
      })),
      saved: false,
    };
  }

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    setStatusMsg('Lecture des pages PDF/images et détection des QR codes…');
    try {
      const next: DraftCopy[] = [];
      for (const file of Array.from(files)) {
        const canvases = await loadPagesToCanvases(file);
        for (let i = 0; i < canvases.length; i++) {
          setStatusMsg(`Analyse de ${file.name} — page ${i + 1}/${canvases.length}…`);
          const scan = processScannedCanvas(canvases[i], i);
          next.push(buildCopyFromScan(scan));
        }
      }
      setCopies((prev) => [...prev, ...next]);
      if (next.length > 0 && !selectedUid) setSelectedUid(next[0].uid);
      setStatusMsg(`${next.length} feuille(s) analysée(s). Vérifiez et validez ci-dessous.`);
    } catch (err) {
      setStatusMsg(`Erreur de lecture : ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  }

  async function runSyntheticDemoScan() {
    setBusy(true);
    setStatusMsg('Génération et lecture d’une copie simulée…');
    try {
      const sampleStudent = students.find((s) => s.student.id === 'demo-cm1-1') ?? students[0];
      const beltId: BeltId = sampleStudent?.currentBelt ?? 'rouge';
      const version = 1;
      const qs = teacherBank.tests15[beltId][0].questions;
      const simulated = qs.map((q, idx) => (idx === 4 ? '999' : idx === 11 ? '' : q.a));
      const canvas = await buildSyntheticScannedCanvas(beltId, version, sampleStudent?.student.id ?? '', simulated);
      const scan = processScannedCanvas(canvas, 0);
      const copy = buildCopyFromScan(scan);
      setCopies((prev) => [copy, ...prev]);
      setSelectedUid(copy.uid);
      setStatusMsg('Copie simulée analysée ! Comparez les vignettes avec la lecture automatique.');
    } finally {
      setBusy(false);
    }
  }

  const activeCopy = copies.find((c) => c.uid === selectedUid) ?? copies[0] ?? null;

  function getQuestionsForCopy(c: DraftCopy): TeacherQuestion[] {
    const versions = teacherBank.tests15[c.beltId] ?? [];
    return (versions.find((v) => v.version === c.version) ?? versions[0])?.questions ?? [];
  }

  function evaluateCopy(c: DraftCopy) {
    const qs = getQuestionsForCopy(c);
    const records: AnswerRecord[] = qs.map((q, idx) => {
      const item = c.items[idx];
      const autoOk = item?.rawAnswer ? isAnswerAccepted(item.rawAnswer, q.hashes) : false;
      const finalOk = item?.manualOk !== null && item?.manualOk !== undefined ? item.manualOk : autoOk;
      return {
        questionId: q.id,
        itemCode: q.item,
        comp: q.comp,
        rawAnswer: item?.rawAnswer ?? '',
        isCorrect: finalOk,
        confidence: item?.confidence,
      };
    });
    const score = records.filter((r) => r.isCorrect).length;
    return { qs, records, score };
  }

  function updateCopy(uid: string, updater: (c: DraftCopy) => DraftCopy) {
    setCopies((prev) => prev.map((c) => (c.uid === uid ? updater(c) : c)));
  }

  async function validateAndSaveCopy(c: DraftCopy) {
    if (!c.studentId) return;
    const { records, score } = evaluateCopy(c);
    const passed = score >= DEFAULT_RULES.test15PassScore;
    const day = new Date().toISOString().slice(0, 10);
    const dedupKey = `paper-${c.studentId}-${c.beltId}-v${c.version}-${day}`;

    await appendEvent({
      type: 'passation.recorded',
      payload: {
        dedupKey,
        studentId: c.studentId,
        kind: 'test15',
        beltId: c.beltId,
        version: c.version,
        source: 'papier',
        answers: records,
        score,
        maxScore: records.length || 15,
        passed,
        validatedBy: teacherName,
        validatedAt: new Date().toISOString(),
      },
    });

    updateCopy(c.uid, (cur) => ({ ...cur, saved: true }));
    const nextUnsaved = copies.find((x) => x.uid !== c.uid && !x.saved);
    if (nextUnsaved) setSelectedUid(nextUnsaved.uid);
  }

  const dayStr = new Date().toISOString().slice(0, 10);
  const alreadyRecordedToday = activeCopy
    ? (school.students[activeCopy.studentId]?.passations ?? []).some(
        (p) => p.dedupKey === `paper-${activeCopy.studentId}-${activeCopy.beltId}-v${activeCopy.version}-${dayStr}`,
      )
    : false;

  const evalRes = activeCopy ? evaluateCopy(activeCopy) : null;

  return (
    <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-5">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <ScanLine className="w-6 h-6 text-blue-700" />
            Correction papier &amp; validation scan
          </h1>
          <p className="text-sm text-slate-600">
            Glissez le PDF multi-pages du photocopieur (ou des photos). Traitement 100 % local dans le navigateur : aucune image ne quitte votre poste.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void runSyntheticDemoScan()}
            disabled={busy || students.length === 0}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-100 text-slate-800 text-sm font-semibold hover:bg-slate-200 disabled:opacity-40"
          >
            <Sparkles className="w-4 h-4" /> Tester avec une copie simulée
          </button>
          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 text-white text-sm font-bold hover:bg-blue-800 cursor-pointer">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileUp className="w-4 h-4" />}
            Importer PDF ou photos
            <input
              type="file"
              multiple
              accept=".pdf,image/*"
              className="hidden"
              onChange={(e) => void handleFiles(e.target.files)}
            />
          </label>
        </div>
      </div>

      {statusMsg && (
        <div className="rounded-xl bg-blue-50 border border-blue-200 px-4 py-2.5 text-sm text-blue-900 font-medium">
          {statusMsg}
        </div>
      )}

      {copies.length === 0 ? (
        <div className="space-y-3">
          <label className="block border-2 border-dashed border-slate-300 rounded-3xl bg-white p-12 text-center hover:border-blue-500 cursor-pointer transition-colors">
            <FileUp className="w-10 h-10 text-slate-400 mx-auto mb-3" />
            <div className="text-lg font-semibold text-slate-800">Déposez ici un PDF scanné (25 feuilles d’un coup) ou des photos</div>
            <p className="text-sm text-slate-500 mt-1">
              Chaque feuille A4 est redressée via ses 4 carrés de calage, triée par son QR code et découpée en 15 vignettes.
            </p>
            <input
              type="file"
              multiple
              accept=".pdf,image/*"
              className="hidden"
              onChange={(e) => void handleFiles(e.target.files)}
            />
          </label>
          <div className="rounded-2xl bg-slate-100 border border-slate-200 px-4 py-3 text-xs text-slate-700 text-center">
            Vous avez déjà corrigé les feuilles à la main ? Saisissez les notes directement depuis{' '}
            <strong>Mes élèves → Noter les résultats (/15)</strong>.
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Liste des feuilles du lot */}
          <div className="lg:col-span-4 space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <h2 className="font-bold text-slate-800 text-sm uppercase tracking-wide">
                Lot scanné ({copies.filter((c) => c.saved).length}/{copies.length} validées)
              </h2>
              <button
                type="button"
                onClick={() => {
                  setCopies([]);
                  setSelectedUid(null);
                }}
                className="text-xs text-slate-500 hover:text-rose-700"
              >
                Vider le lot
              </button>
            </div>
            <div className="space-y-2 max-h-[70vh] overflow-y-auto pr-1">
              {copies.map((c, idx) => {
                const st = school.students[c.studentId];
                const belt = beltById.get(c.beltId)!;
                const res = evaluateCopy(c);
                const isSel = activeCopy?.uid === c.uid;
                return (
                  <button
                    key={c.uid}
                    type="button"
                    onClick={() => setSelectedUid(c.uid)}
                    className={`w-full text-left p-3 rounded-2xl border-2 transition-all ${
                      isSel
                        ? 'border-blue-700 bg-blue-50'
                        : c.saved
                        ? 'border-emerald-200 bg-emerald-50/50'
                        : 'border-slate-200 bg-white hover:border-blue-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 text-sm">
                        #{idx + 1} · {st ? `${st.student.firstName} ${st.student.lastName}` : 'Élève à identifier'}
                      </span>
                      {c.saved ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                      ) : (
                        <span className="text-xs font-bold text-slate-700">{res.score}/15</span>
                      )}
                    </div>
                    <div className="flex items-center justify-between mt-1.5 text-xs text-slate-600">
                      <BeltBadge belt={belt} size="sm" />
                      <span>
                        {c.fiducialsFound >= 3 ? 'Feuille bien lue ✔' : 'Vérifier le cadrage'}
                        {c.rotated180 ? ' · redressée' : ''}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Écran de validation de la copie sélectionnée */}
          {activeCopy && evalRes && (
            <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500">Élève</label>
                    <select
                      value={activeCopy.studentId}
                      onChange={(e) => updateCopy(activeCopy.uid, (c) => ({ ...c, studentId: e.target.value }))}
                      className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-semibold"
                    >
                      {otherStudents.length > 0 ? (
                        <>
                          <optgroup label="Mes élèves">
                            {myGroupStudents.map((s) => (
                              <option key={s.student.id} value={s.student.id}>
                                {s.student.lastName} {s.student.firstName} ({s.student.className})
                              </option>
                            ))}
                          </optgroup>
                          <optgroup label="Autres élèves de l’école">
                            {otherStudents.map((s) => (
                              <option key={s.student.id} value={s.student.id}>
                                {s.student.lastName} {s.student.firstName} ({s.student.className})
                              </option>
                            ))}
                          </optgroup>
                        </>
                      ) : (
                        students.map((s) => (
                          <option key={s.student.id} value={s.student.id}>
                            {s.student.lastName} {s.student.firstName} ({s.student.className})
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500">Ceinture</label>
                    <select
                      value={activeCopy.beltId}
                      onChange={(e) => updateCopy(activeCopy.uid, (c) => ({ ...c, beltId: e.target.value as BeltId }))}
                      className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-semibold"
                    >
                      {teacherBank.belts.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500">Version</label>
                    <select
                      value={activeCopy.version}
                      onChange={(e) => updateCopy(activeCopy.uid, (c) => ({ ...c, version: Number(e.target.value) }))}
                      className="rounded-xl border border-slate-300 px-3 py-1.5 text-sm font-semibold"
                    >
                      {[1, 2, 3, 4, 5, 6].map((v) => (
                        <option key={v} value={v}>
                          v{v}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-2xl font-bold text-slate-900">{evalRes.score} / 15</div>
                  <div className={`text-xs font-bold ${evalRes.score >= DEFAULT_RULES.test15PassScore ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {evalRes.score >= DEFAULT_RULES.test15PassScore ? 'Ceinture validée ✔' : 'Sous le seuil (13/15)'}
                  </div>
                </div>
              </div>

              {alreadyRecordedToday && !activeCopy.saved && (
                <div className="rounded-xl bg-amber-50 border border-amber-300 px-4 py-2.5 text-sm text-amber-950 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Cette copie a déjà été enregistrée aujourd’hui (aucun doublon ne sera créé).
                </div>
              )}

              {/* Barre d'outils simple : Tout marquer juste + mode avancé discret */}
              <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 rounded-xl p-3 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      updateCopy(activeCopy.uid, (c) => ({
                        ...c,
                        items: c.items.map((it) => ({ ...it, manualOk: true })),
                      }))
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100"
                  >
                    <Check className="w-4 h-4" /> Tout marquer juste
                  </button>
                  <button
                    type="button"
                    onClick={() => setFastMode((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold text-xs text-slate-600 hover:bg-slate-200/70"
                  >
                    <Keyboard className="w-4 h-4" />
                    {fastMode ? 'Mode avancé (OCR)' : 'Revenir au mode simple'}
                  </button>
                </div>

                {!fastMode && (
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <label className="inline-flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={showOnlyUncertain}
                        onChange={(e) => setShowOnlyUncertain(e.target.checked)}
                      />
                      Cas incertains (&lt; {Math.round(confidenceThreshold * 100)} %)
                    </label>
                    <input
                      type="range"
                      min={0.5}
                      max={0.9}
                      step={0.05}
                      value={confidenceThreshold}
                      onChange={(e) => setConfidenceThreshold(Number(e.target.value))}
                    />
                  </div>
                )}
              </div>

              {/* Grille des 15 vignettes */}
              <div className="space-y-2">
                {evalRes.qs.map((q, idx) => {
                  const item = activeCopy.items[idx];
                  const rec = evalRes.records[idx];
                  const uncertain = !item.isBlank && item.confidence < confidenceThreshold && item.manualOk === null;
                  if (showOnlyUncertain && !uncertain) return null;

                  return (
                    <div
                      key={q.id}
                      className={`grid grid-cols-12 items-center gap-2 p-2.5 rounded-xl border ${
                        uncertain
                          ? 'border-amber-400 bg-amber-50/70'
                          : rec.isCorrect
                          ? 'border-emerald-200 bg-emerald-50/30'
                          : 'border-rose-200 bg-rose-50/30'
                      }`}
                    >
                      <div className="col-span-4 sm:col-span-4">
                        <div className="text-xs font-bold text-slate-500">
                          #{idx + 1} · {q.item}
                        </div>
                        <div className="text-sm font-semibold text-slate-900">{q.q}</div>
                        <div className="text-xs text-emerald-800 font-medium">Attendu : {q.a}</div>
                      </div>

                      <div className="col-span-4 sm:col-span-3">
                        <img
                          src={item.cropDataUrl}
                          alt={`Réponse ${idx + 1}`}
                          className="h-11 w-full object-contain bg-white border border-slate-300 rounded-lg"
                        />
                      </div>

                      <div className="col-span-4 sm:col-span-5 flex items-center justify-end gap-2">
                        {!fastMode && (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={item.rawAnswer}
                              onChange={(e) => {
                                const val = e.target.value;
                                updateCopy(activeCopy.uid, (c) => {
                                  const items = [...c.items];
                                  items[idx] = { ...items[idx], rawAnswer: val, manualOk: null };
                                  return { ...c, items };
                                });
                              }}
                              placeholder="(vide)"
                              className="w-24 px-2 py-1.5 text-sm font-bold border border-slate-300 rounded-lg bg-white text-center"
                            />
                            <span
                              className={`text-[11px] font-semibold px-1.5 py-0.5 rounded ${
                                uncertain ? 'bg-amber-200 text-amber-950' : 'bg-slate-200 text-slate-700'
                              }`}
                              title="Confiance OCR locale"
                            >
                              {item.isBlank ? 'vide' : `${Math.round(item.confidence * 100)}%`}
                            </span>
                          </div>
                        )}

                        <button
                          type="button"
                          onClick={() =>
                            updateCopy(activeCopy.uid, (c) => {
                              const items = [...c.items];
                              items[idx] = { ...items[idx], manualOk: true };
                              return { ...c, items };
                            })
                          }
                          className={`p-2 rounded-lg border ${
                            rec.isCorrect
                              ? 'bg-emerald-600 text-white border-emerald-600'
                              : 'bg-white text-slate-500 border-slate-300 hover:bg-emerald-50'
                          }`}
                          title="Marquer juste"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            updateCopy(activeCopy.uid, (c) => {
                              const items = [...c.items];
                              items[idx] = { ...items[idx], manualOk: false };
                              return { ...c, items };
                            })
                          }
                          className={`p-2 rounded-lg border ${
                            !rec.isCorrect
                              ? 'bg-rose-600 text-white border-rose-600'
                              : 'bg-white text-slate-500 border-slate-300 hover:bg-rose-50'
                          }`}
                          title="Marquer faux"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setCopies((prev) => prev.filter((c) => c.uid !== activeCopy.uid))}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="w-4 h-4" /> Retirer cette feuille
                </button>
                <button
                  type="button"
                  onClick={() => void validateAndSaveCopy(activeCopy)}
                  disabled={activeCopy.saved || !activeCopy.studentId}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 text-white font-bold hover:bg-emerald-700 disabled:opacity-50"
                >
                  <CheckCircle2 className="w-5 h-5" />
                  {activeCopy.saved
                    ? 'Déjà enregistrée ✔'
                    : `Valider cette copie (${evalRes.score}/15 — ${
                        evalRes.score >= DEFAULT_RULES.test15PassScore ? 'Ceinture validée ✔' : 'À reprendre'
                      })`}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
