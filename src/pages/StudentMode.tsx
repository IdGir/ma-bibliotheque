import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle2, Clock, CloudOff, CloudUpload, Delete, Download, Play, RotateCcw, Sparkles, Wifi, WifiOff } from 'lucide-react';
import { studentBank } from '../data/banks';
import { DEFAULT_RULES } from '../config/rules';
import { isAnswerAccepted } from '../engine/normalize';
import { nextBelt } from '../engine/rules';
import { useAppStore } from '../store/useAppStore';
import { AnswerRecord, BeltId, StudentQuestion, StudentView } from '../types/domain';
import { BeltBadge } from '../components/BeltBadge';

const DRAFT_KEY = 'ceintures-chromebook-draft-v1';

interface AttemptDraft {
  studentId: string;
  beltId: BeltId;
  mode: 'test15' | 'practice';
  version: number;
  startedAtMs: number;
  durationSec: number;
  index: number;
  answers: AnswerRecord[];
}

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

export function StudentMode() {
  const [searchParams] = useSearchParams();
  const { school, activeGroupId, outboxCount, syncStatus, syncError, appendEvent, syncNow } = useAppStore();

  const urlGroup = searchParams.get('group') ?? '';
  const urlBelt = (searchParams.get('belt') ?? '') as BeltId | '';
  const urlMode = searchParams.get('mode') === 'practice' ? 'practice' : 'test15';

  const allStudents = useMemo(
    () =>
      Object.values(school.students)
        .filter((s) => s.student.active)
        .sort((a, b) => a.student.firstName.localeCompare(b.student.firstName, 'fr')),
    [school.students],
  );

  const classes = useMemo(() => [...new Set(allStudents.map((s) => s.student.className))].sort(), [allStudents]);
  const groups = useMemo(() => Object.values(school.groups), [school.groups]);

  const [filterScope, setFilterScope] = useState<string>(
    () => urlGroup || (activeGroupId !== 'all' ? activeGroupId : 'all'),
  );
  const [selectedStudent, setSelectedStudent] = useState<StudentView | null>(null);
  const [mode, setMode] = useState<'test15' | 'practice'>(urlMode);
  const [allowBack, setAllowBack] = useState(false);

  const [active, setActive] = useState<AttemptDraft | null>(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      return raw ? (JSON.parse(raw) as AttemptDraft) : null;
    } catch {
      return null;
    }
  });
  const [inputValue, setInputValue] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [practiceFlash, setPracticeFlash] = useState<'ok' | 'ko' | null>(null);
  const [finishedResult, setFinishedResult] = useState<{
    student: StudentView;
    beltId: BeltId;
    mode: 'test15' | 'practice';
    score: number;
    total: number;
    passed: boolean;
    durationSec: number;
    eventJson: string;
  } | null>(null);

  const [online, setOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const finishingRef = useRef(false);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  const visibleStudents = useMemo(() => {
    if (filterScope === 'all') return allStudents;
    if (filterScope.startsWith('cls:')) {
      const cls = filterScope.slice(4);
      return allStudents.filter((s) => s.student.className === cls);
    }
    return allStudents.filter((s) => s.student.groupId === filterScope);
  }, [allStudents, filterScope]);

  const activeQuestions: StudentQuestion[] = useMemo(() => {
    if (!active) return [];
    const versions = studentBank.tests15[active.beltId] ?? [];
    const v = versions.find((item) => item.version === active.version) ?? versions[0];
    return v?.questions ?? [];
  }, [active]);

  // Sauvegarde automatique locale à chaque changement
  useEffect(() => {
    try {
      if (active) localStorage.setItem(DRAFT_KEY, JSON.stringify(active));
      else localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
  }, [active]);

  // Chronomètre 1 seconde
  useEffect(() => {
    if (!active) return;
    const tick = () => {
      const elapsed = Math.floor((Date.now() - active.startedAtMs) / 1000);
      const left = Math.max(0, active.durationSec - elapsed);
      setSecondsLeft(left);
      if (left <= 0 && !finishingRef.current) {
        void finishAttempt(active);
      }
    };
    tick();
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  function startSession(st: StudentView, chosenMode: 'test15' | 'practice') {
    finishingRef.current = false;
    const beltId = (urlBelt || st.currentBelt) as BeltId;
    const pastVersions = new Set(
      st.passations.filter((p) => p.kind === 'test15' && p.beltId === beltId).map((p) => p.version),
    );
    const available = studentBank.tests15[beltId] ?? [];
    const nextVer = available.find((v) => !pastVersions.has(v.version))?.version ?? available[0]?.version ?? 1;
    const dur = chosenMode === 'practice' ? DEFAULT_RULES.practiceDurationSec : DEFAULT_RULES.test15DurationSec;

    setFinishedResult(null);
    setInputValue('');
    setPracticeFlash(null);
    setActive({
      studentId: st.student.id,
      beltId,
      mode: chosenMode,
      version: nextVer,
      startedAtMs: Date.now(),
      durationSec: dur,
      index: 0,
      answers: [],
    });
  }

  async function finishAttempt(draft: AttemptDraft) {
    if (finishingRef.current) return;
    finishingRef.current = true;
    const st = school.students[draft.studentId] ?? selectedStudent;
    const elapsedSec = Math.min(draft.durationSec, Math.max(1, Math.round((Date.now() - draft.startedAtMs) / 1000)));
    const qs = (studentBank.tests15[draft.beltId] ?? []).find((v) => v.version === draft.version)?.questions ?? [];
    const total = draft.mode === 'practice' ? Math.max(1, draft.answers.length) : qs.length || 15;
    const score = draft.answers.filter((a) => a.isCorrect).length;
    const passed = draft.mode === 'test15' && score >= DEFAULT_RULES.test15PassScore;

    let eventJson = '';
    if (draft.mode === 'test15' && st) {
      const ev = await appendEvent(
        {
          type: 'passation.recorded',
          payload: {
            dedupKey: `cb-${draft.studentId}-${draft.beltId}-v${draft.version}-${draft.startedAtMs}`,
            studentId: draft.studentId,
            kind: 'test15',
            beltId: draft.beltId,
            version: draft.version,
            source: 'chromebook',
            answers: draft.answers,
            score,
            maxScore: total,
            passed,
            durationSec: elapsedSec,
          },
        },
        { jitterSend: true },
      );
      eventJson = JSON.stringify(ev, null, 2);
    }

    setActive(null);
    setInputValue('');
    if (st) {
      setFinishedResult({
        student: st,
        beltId: draft.beltId,
        mode: draft.mode,
        score,
        total,
        passed,
        durationSec: elapsedSec,
        eventJson,
      });
    }
  }

  function submitCurrentAnswer(customRaw?: string) {
    if (!active) return;
    const q = activeQuestions[active.index];
    if (!q) return;
    const raw = (customRaw ?? inputValue).trim();
    const ok = isAnswerAccepted(raw, q.hashes);
    const rec: AnswerRecord = {
      questionId: q.id,
      itemCode: q.item,
      comp: q.comp,
      rawAnswer: raw,
      isCorrect: ok,
    };

    const nextAnswers = [...active.answers];
    const existingIdx = nextAnswers.findIndex((a) => a.questionId === q.id);
    if (existingIdx >= 0) nextAnswers[existingIdx] = rec;
    else nextAnswers.push(rec);

    if (active.mode === 'practice') {
      setPracticeFlash(ok ? 'ok' : 'ko');
      window.setTimeout(() => setPracticeFlash(null), 550);
    }

    const nextIdx = active.index + 1;
    if (nextIdx >= activeQuestions.length) {
      void finishAttempt({ ...active, answers: nextAnswers });
    } else {
      setInputValue('');
      setActive({ ...active, answers: nextAnswers, index: nextIdx });
    }
  }

  function pressKey(k: string) {
    if (k === 'DEL') {
      setInputValue((v) => v.slice(0, -1));
      return;
    }
    if (k === 'CLR') {
      setInputValue('');
      return;
    }
    setInputValue((v) => (v.length < 18 ? v + k : v));
  }

  const beltById = useMemo(() => new Map(studentBank.belts.map((b) => [b.id, b])), []);

  // ---------------------------------------------------------------- Vue fin de test
  if (finishedResult) {
    const belt = beltById.get(finishedResult.beltId)!;
    const nxtId = finishedResult.passed ? nextBelt(finishedResult.beltId) : null;
    const nxt = nxtId ? beltById.get(nxtId) : null;

    return (
      <div className="max-w-2xl mx-auto p-6 space-y-6">
        <div className="bg-white rounded-3xl border-2 border-slate-200 p-8 text-center shadow-sm space-y-5">
          <div className="flex justify-center">
            <BeltBadge belt={belt} size="lg" />
          </div>
          <h1 className="text-3xl font-bold text-slate-900">
            {finishedResult.mode === 'practice'
              ? `Entraînement terminé, ${finishedResult.student.student.firstName} !`
              : finishedResult.passed
              ? `Bravo ${finishedResult.student.student.firstName} ! Ceinture validée !`
              : `Bien joué ${finishedResult.student.student.firstName}, continue !`}
          </h1>

          <div className="inline-flex items-baseline gap-2 bg-slate-100 rounded-2xl px-8 py-4">
            <span className="text-5xl font-bold text-slate-900">{finishedResult.score}</span>
            <span className="text-2xl font-semibold text-slate-500">/ {finishedResult.total}</span>
          </div>

          <p className="text-slate-600 text-lg">
            Temps réalisé : <strong>{formatSec(finishedResult.durationSec)}</strong>
            {finishedResult.mode === 'test15' && !finishedResult.passed && (
              <span> · Il faut {DEFAULT_RULES.test15PassScore}/15 pour valider. Entraîne-toi avec tes cartes !</span>
            )}
          </p>

          {nxt && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-center gap-3">
              <Sparkles className="w-6 h-6 text-emerald-700" />
              <span className="font-semibold text-emerald-900">Nouvelle ceinture :</span>
              <BeltBadge belt={nxt} size="md" />
            </div>
          )}

          {finishedResult.mode === 'test15' && (
            <div className="rounded-2xl p-4 border text-left text-sm space-y-2 bg-slate-50 border-slate-200">
              {outboxCount === 0 && syncStatus !== 'error' ? (
                <div className="flex items-center gap-2 text-emerald-800 font-semibold">
                  <CheckCircle2 className="w-5 h-5" />
                  Résultat enregistré et envoyé ✔
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-amber-800 font-semibold">
                    <CloudOff className="w-5 h-5" />
                    En attente d’envoi ({outboxCount}) — ne ferme pas le Chromebook avant l’envoi !
                  </div>
                  {syncError && <p className="text-xs text-rose-700">{syncError}</p>}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void syncNow()}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 text-white px-3 py-1.5 font-semibold hover:bg-amber-700"
                    >
                      <CloudUpload className="w-4 h-4" /> Réessayer l’envoi
                    </button>
                    {finishedResult.eventJson && (
                      <button
                        type="button"
                        onClick={() => {
                          const blob = new Blob([finishedResult.eventJson], { type: 'application/json' });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `resultat-${finishedResult.student.student.firstName}-${finishedResult.beltId}.json`;
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-300 text-slate-800 px-3 py-1.5 font-medium hover:bg-slate-100"
                      >
                        <Download className="w-4 h-4" /> Sauvegarder fichier secours
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setFinishedResult(null);
              setSelectedStudent(null);
            }}
            className="w-full py-4 rounded-2xl bg-blue-700 text-white text-xl font-bold hover:bg-blue-800"
          >
            Élève suivant
          </button>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------- Vue passation active
  if (active) {
    const q = activeQuestions[active.index];
    const belt = beltById.get(active.beltId)!;
    const isUrgent = secondsLeft <= 30;
    const quickChoice =
      q?.q.includes('…') && /\d+\s+…\s+\d+/.test(q.q)
        ? ['<', '>']
        : q?.q.toLowerCase().includes('multiple')
        ? ['oui', 'non']
        : null;

    return (
      <div className="max-w-3xl mx-auto p-4 sm:p-6 space-y-4 select-none">
        <div className="flex items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 px-4 py-3">
          <div className="flex items-center gap-3">
            <BeltBadge belt={belt} size="md" />
            <span className="text-sm font-semibold text-slate-700">
              Question {active.index + 1} / {activeQuestions.length}
            </span>
          </div>
          <div
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-bold text-lg ${
              isUrgent ? 'bg-rose-100 text-rose-800 animate-pulse' : 'bg-slate-100 text-slate-800'
            }`}
          >
            <Clock className="w-5 h-5" />
            {formatSec(secondsLeft)}
          </div>
        </div>

        {/* Barre de progression */}
        <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-600 transition-all duration-300"
            style={{ width: `${((active.index + 1) / Math.max(1, activeQuestions.length)) * 100}%` }}
          />
        </div>

        {/* Carte question */}
        <div
          className={`bg-white rounded-3xl border-2 p-6 sm:p-8 text-center space-y-6 transition-colors ${
            practiceFlash === 'ok'
              ? 'border-emerald-500 bg-emerald-50'
              : practiceFlash === 'ko'
              ? 'border-rose-400 bg-rose-50'
              : 'border-slate-200'
          }`}
        >
          <p className="text-3xl sm:text-5xl font-bold text-slate-900 tracking-wide leading-snug">{q?.q}</p>

          {quickChoice ? (
            <div className="flex justify-center gap-4">
              {quickChoice.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => submitCurrentAnswer(opt)}
                  className="min-w-32 py-5 px-8 rounded-2xl bg-blue-700 text-white text-3xl font-bold hover:bg-blue-800 active:scale-95"
                >
                  {opt}
                </button>
              ))}
            </div>
          ) : (
            <>
              <div className="max-w-md mx-auto">
                <input
                  type="text"
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && inputValue.trim()) submitCurrentAnswer();
                  }}
                  placeholder="Ta réponse…"
                  autoFocus
                  className="w-full text-center text-3xl sm:text-4xl font-bold py-4 px-5 rounded-2xl border-2 border-blue-400 focus:border-blue-700 focus:outline-none bg-slate-50"
                />
              </div>

              {/* Clavier tactile adapté primaire */}
              <div className="max-w-md mx-auto grid grid-cols-4 gap-2.5">
                {['7', '8', '9', 'DEL', '4', '5', '6', ',', '1', '2', '3', '/', '0', ' ', 'r', '×'].map((k) => (
                  <button
                    key={k === ' ' ? 'SPACE' : k}
                    type="button"
                    onClick={() => pressKey(k)}
                    className={`py-3.5 rounded-xl font-bold text-xl border active:scale-95 ${
                      k === 'DEL'
                        ? 'bg-amber-100 border-amber-300 text-amber-950 flex items-center justify-center'
                        : 'bg-slate-100 border-slate-300 text-slate-900 hover:bg-slate-200'
                    }`}
                  >
                    {k === 'DEL' ? <Delete className="w-6 h-6" /> : k === ' ' ? '␣' : k}
                  </button>
                ))}
              </div>

              <div className="max-w-md mx-auto flex gap-3">
                {allowBack && active.index > 0 && (
                  <button
                    type="button"
                    onClick={() => setActive({ ...active, index: active.index - 1 })}
                    className="px-4 py-4 rounded-2xl bg-slate-200 text-slate-800 font-semibold hover:bg-slate-300"
                  >
                    <RotateCcw className="w-5 h-5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => submitCurrentAnswer()}
                  disabled={!inputValue.trim()}
                  className="flex-1 py-4 rounded-2xl bg-emerald-600 text-white text-2xl font-bold hover:bg-emerald-700 disabled:opacity-40"
                >
                  Valider ✔
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------- Vue sélection élève (« Qui es-tu ? »)
  return (
    <div className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 p-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Mode Élève — Qui es-tu ?</h1>
          <p className="text-sm text-slate-600">
            Passation hors ligne · Envoi automatique groupé dès que le wifi est disponible.
          </p>
        </div>
        <div className="flex items-center gap-2 text-sm">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-medium ${
              online ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'
            }`}
          >
            {online ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
            {online ? 'Wifi connecté' : 'Hors ligne'}
          </span>
          {outboxCount > 0 && (
            <button
              type="button"
              onClick={() => void syncNow()}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-600 text-white font-semibold"
            >
              <CloudUpload className="w-4 h-4" /> {outboxCount} en attente
            </button>
          )}
        </div>
      </div>

      {/* Filtre Classe / Groupe */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFilterScope('all')}
          className={`px-3.5 py-2 rounded-xl text-sm font-semibold border ${
            filterScope === 'all' ? 'bg-blue-700 text-white border-blue-700' : 'bg-white text-slate-700 border-slate-300'
          }`}
        >
          Toute l’école ({allStudents.length})
        </button>
        {groups.map((g) => (
          <button
            key={g.id}
            type="button"
            onClick={() => setFilterScope(g.id)}
            className={`px-3.5 py-2 rounded-xl text-sm font-semibold border ${
              filterScope === g.id ? 'bg-blue-700 text-white border-blue-700' : 'bg-white text-slate-700 border-slate-300'
            }`}
          >
            {g.name}
          </button>
        ))}
        {classes.map((cls) => (
          <button
            key={cls}
            type="button"
            onClick={() => setFilterScope(`cls:${cls}`)}
            className={`px-3.5 py-2 rounded-xl text-sm font-semibold border ${
              filterScope === `cls:${cls}`
                ? 'bg-blue-700 text-white border-blue-700'
                : 'bg-white text-slate-700 border-slate-300'
            }`}
          >
            {cls}
          </button>
        ))}
      </div>

      {allStudents.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-600">
          Aucun élève chargé sur cet appareil. Importez la liste CSV ou chargez le jeu de démonstration dans les réglages.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
          {visibleStudents.map((st) => {
            const belt = beltById.get((urlBelt || st.currentBelt) as BeltId)!;
            const isSel = selectedStudent?.student.id === st.student.id;
            return (
              <button
                key={st.student.id}
                type="button"
                onClick={() => setSelectedStudent(st)}
                className={`text-left p-4 rounded-2xl border-2 transition-all active:scale-98 ${
                  isSel
                    ? 'border-blue-700 bg-blue-50 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-blue-300'
                }`}
              >
                <div className="text-xl font-bold text-slate-900">
                  {st.student.firstName} {st.student.lastName[0]}.
                </div>
                <div className="text-xs text-slate-500 mb-2">{st.student.className}</div>
                <BeltBadge belt={belt} size="sm" />
              </button>
            );
          })}
        </div>
      )}

      {selectedStudent && (
        <div className="bg-white rounded-2xl border-2 border-blue-600 p-5 flex flex-wrap items-center justify-between gap-4 shadow-md">
          <div>
            <div className="text-lg font-bold text-slate-900">
              {selectedStudent.student.firstName} {selectedStudent.student.lastName} ({selectedStudent.student.className})
            </div>
            <div className="text-sm text-slate-600 flex items-center gap-3 mt-1">
              <span>Ceinture visée :</span>
              <BeltBadge belt={beltById.get((urlBelt || selectedStudent.currentBelt) as BeltId)!} size="sm" />
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 ml-2">
                <input
                  type="checkbox"
                  checked={allowBack}
                  onChange={(e) => setAllowBack(e.target.checked)}
                />
                Autoriser retour arrière
              </label>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('practice');
                startSession(selectedStudent, 'practice');
              }}
              className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-slate-100 text-slate-900 font-semibold hover:bg-slate-200"
            >
              <Play className="w-4 h-4" /> Entraînement 1 min
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('test15');
                startSession(selectedStudent, 'test15');
              }}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-blue-700 text-white text-lg font-bold hover:bg-blue-800"
            >
              <Play className="w-5 h-5" /> {mode === 'practice' ? 'Lancer test 3 min (15 calculs)' : 'Commencer le test (3 min)'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
