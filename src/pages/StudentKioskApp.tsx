import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  CloudOff,
  CloudUpload,
  Delete,
  Download,
  Play,
  Sparkles,
  UserPlus,
  Wifi,
  WifiOff,
} from 'lucide-react';
import studentBankRaw from '../data/bank-student.json';
import { DEFAULT_RULES } from '../config/rules';
import { extractKioskPayloadFromHash, KioskSessionPayload } from '../engine/kioskLink';
import { isAnswerAccepted } from '../engine/normalize';
import { nextBelt } from '../engine/rules';
import { IndexedDbAdapter } from '../storage/IndexedDbAdapter';
import { WebDavAdapter } from '../storage/WebDavAdapter';
import { AnswerRecord, BeltEvent, BeltId, SCHEMA_VERSION, StudentBank, StudentQuestion } from '../types/domain';
import { BeltBadge } from '../components/BeltBadge';

const studentBank = studentBankRaw as unknown as StudentBank;
const idb = new IndexedDbAdapter();

const SESSION_KEY = 'ceintures-kiosk-session-v1';
const DRAFT_KEY = 'ceintures-kiosk-draft-v1';
const DEVICE_KEY = 'ceintures-kiosk-device-v1';

interface KioskStudent {
  id: string;
  firstName: string;
  lastInitial: string;
  className: string;
  currentBelt: BeltId;
}

interface KioskDraft {
  student: KioskStudent;
  beltId: BeltId;
  mode: 'test15' | 'practice';
  version: number;
  startedAtMs: number;
  durationSec: number;
  index: number;
  answers: AnswerRecord[];
}

function getDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_KEY);
    if (existing) return existing;
    const id = 'cb-' + Math.random().toString(36).slice(2, 9);
    localStorage.setItem(DEVICE_KEY, id);
    return id;
  } catch {
    return 'cb-guest';
  }
}

function formatSec(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function loadInitialSession(): KioskSessionPayload | null {
  try {
    const fromHash = extractKioskPayloadFromHash(window.location.hash);
    if (fromHash) {
      localStorage.setItem(SESSION_KEY, JSON.stringify(fromHash));
      return fromHash;
    }
    const saved = localStorage.getItem(SESSION_KEY);
    return saved ? (JSON.parse(saved) as KioskSessionPayload) : null;
  } catch {
    return null;
  }
}

export function StudentKioskApp() {
  const beltById = useMemo(() => new Map(studentBank.belts.map((b) => [b.id, b])), []);

  const [session, setSession] = useState<KioskSessionPayload | null>(() => loadInitialSession());
  const [selectedStudent, setSelectedStudent] = useState<KioskStudent | null>(null);
  const [freeEntryMode, setFreeEntryMode] = useState(false);
  const [freeName, setFreeName] = useState('');
  const [freeBelt, setFreeBelt] = useState<BeltId>('rouge');

  const [active, setActive] = useState<KioskDraft | null>(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      return raw ? (JSON.parse(raw) as KioskDraft) : null;
    } catch {
      return null;
    }
  });
  const [inputValue, setInputValue] = useState('');
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [practiceFlash, setPracticeFlash] = useState<'ok' | 'ko' | null>(null);
  const [outboxCount, setOutboxCount] = useState(0);
  const [syncError, setSyncError] = useState('');
  const [online, setOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [finished, setFinished] = useState<{
    student: KioskStudent;
    beltId: BeltId;
    mode: 'test15' | 'practice';
    score: number;
    total: number;
    passed: boolean;
    durationSec: number;
    eventJson: string;
    sentRemote: boolean;
  } | null>(null);

  const finishingRef = useRef(false);

  const students: KioskStudent[] = useMemo(() => {
    if (!session) return [];
    return session.e
      .map(([id, firstName, lastInitial, className, currentBelt]) => ({
        id,
        firstName,
        lastInitial,
        className,
        currentBelt: beltById.has(currentBelt) ? currentBelt : 'blanche',
      }))
      .sort((a, b) => a.firstName.localeCompare(b.firstName, 'fr'));
  }, [session, beltById]);

  // Ecoute changement de hash si nouveau lien ouvert dans le même onglet
  useEffect(() => {
    const onHash = () => {
      const next = extractKioskPayloadFromHash(window.location.hash);
      if (next) {
        try {
          localStorage.setItem(SESSION_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        setSession(next);
        setSelectedStudent(null);
        setFreeEntryMode(false);
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const on = () => {
      setOnline(true);
      void flushOutbox();
    };
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    void idb.listOutbox().then((list) => setOutboxCount(list.length)).catch(() => {});
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  useEffect(() => {
    try {
      if (active) localStorage.setItem(DRAFT_KEY, JSON.stringify(active));
      else localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
  }, [active]);

  const activeQuestions: StudentQuestion[] = useMemo(() => {
    if (!active) return [];
    const versions = studentBank.tests15[active.beltId] ?? [];
    const v = versions.find((item) => item.version === active.version) ?? versions[0];
    return v?.questions ?? [];
  }, [active]);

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

  function buildDropAdapter(): WebDavAdapter | null {
    if (!session?.d) return null;
    const norm = WebDavAdapter.normalizeDropShareUrl(session.d);
    if (!norm) return null;
    return new WebDavAdapter({
      mode: 'webdav-drop',
      url: norm.webdavUrl,
      username: norm.token,
      password: session.p ?? '',
    });
  }

  async function flushOutbox(jitterMs = 0): Promise<boolean> {
    const remote = buildDropAdapter();
    if (!remote) return false;
    setSyncError('');
    try {
      if (jitterMs > 0) await new Promise((r) => setTimeout(r, jitterMs));
      const pending = await idb.listOutbox();
      for (const ev of pending) {
        await remote.putEvent(ev);
        await idb.removeFromOutbox(ev.id);
      }
      const left = await idb.listOutbox();
      setOutboxCount(left.length);
      return left.length === 0;
    } catch (err) {
      const left = await idb.listOutbox().catch(() => []);
      setOutboxCount(left.length);
      setSyncError(err instanceof Error ? err.message : 'Envoi impossible pour le moment.');
      return false;
    }
  }

  function startSession(st: KioskStudent, chosenMode: 'test15' | 'practice') {
    finishingRef.current = false;
    const versions = studentBank.tests15[st.currentBelt] ?? [];
    const randomVer = versions[Math.floor(Math.random() * Math.max(1, versions.length))]?.version ?? 1;
    const dur = chosenMode === 'practice' ? DEFAULT_RULES.practiceDurationSec : DEFAULT_RULES.test15DurationSec;

    setFinished(null);
    setInputValue('');
    setPracticeFlash(null);
    setActive({
      student: st,
      beltId: st.currentBelt,
      mode: chosenMode,
      version: randomVer,
      startedAtMs: Date.now(),
      durationSec: dur,
      index: 0,
      answers: [],
    });
  }

  async function finishAttempt(draft: KioskDraft) {
    if (finishingRef.current) return;
    finishingRef.current = true;
    const elapsedSec = Math.min(draft.durationSec, Math.max(1, Math.round((Date.now() - draft.startedAtMs) / 1000)));
    const qs = (studentBank.tests15[draft.beltId] ?? []).find((v) => v.version === draft.version)?.questions ?? [];
    const total = draft.mode === 'practice' ? Math.max(1, draft.answers.length) : qs.length || 15;
    const score = draft.answers.filter((a) => a.isCorrect).length;
    const passed = draft.mode === 'test15' && score >= DEFAULT_RULES.test15PassScore;

    let eventJson = '';
    let sentRemote = false;

    if (draft.mode === 'test15') {
      const deviceId = getDeviceId();
      const ev: BeltEvent = {
        id: `ev-kiosk-${Date.now()}-${deviceId}-${Math.random().toString(36).slice(2, 6)}`,
        schemaVersion: SCHEMA_VERSION,
        type: 'passation.recorded',
        timestamp: new Date().toISOString(),
        deviceId,
        author: draft.student.firstName,
        payload: {
          dedupKey: `cb-${draft.student.id}-${draft.beltId}-v${draft.version}-${draft.startedAtMs}`,
          studentId: draft.student.id,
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
      };
      eventJson = JSON.stringify({ app: 'ceintures-calcul-mental', schemaVersion: SCHEMA_VERSION, events: [ev] }, null, 2);
      await idb.putEvent(ev).catch(() => {});
      if (session?.d) {
        await idb.enqueueOutbox(ev).catch(() => {});
        setOutboxCount((c) => c + 1);
        sentRemote = await flushOutbox(Math.floor(Math.random() * 2500));
      }
    }

    setActive(null);
    setInputValue('');
    setFinished({
      student: draft.student,
      beltId: draft.beltId,
      mode: draft.mode,
      score,
      total,
      passed,
      durationSec: elapsedSec,
      eventJson,
      sentRemote,
    });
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

    const nextAnswers = [...active.answers, rec];
    if (active.mode === 'practice') {
      setPracticeFlash(ok ? 'ok' : 'ko');
      window.setTimeout(() => setPracticeFlash(null), 500);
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
    setInputValue((v) => (v.length < 18 ? v + k : v));
  }

  // ---------------------------------------------------------------- En-tête minimal 100 % élève
  const header = (
    <header className="bg-white border-b border-slate-200 px-4 py-3">
      <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-700 text-white flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-slate-900 leading-tight">Ceintures de calcul mental</div>
            <div className="text-xs text-blue-700 font-semibold">
              Espace Élève{session?.g ? ` · ${session.g}` : ''}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full font-semibold ${
              online ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'
            }`}
          >
            {online ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {online ? 'Connecté' : 'Hors ligne'}
          </span>
          {outboxCount > 0 && (
            <button
              type="button"
              onClick={() => void flushOutbox(0)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-600 text-white font-bold"
            >
              <CloudUpload className="w-3.5 h-3.5" /> {outboxCount}
            </button>
          )}
        </div>
      </div>
    </header>
  );

  // ---------------------------------------------------------------- Écran de fin
  if (finished) {
    const belt = beltById.get(finished.beltId)!;
    const nxtId = finished.passed ? nextBelt(finished.beltId) : null;
    const nxt = nxtId ? beltById.get(nxtId) : null;

    return (
      <div className="min-h-screen bg-slate-50">
        {header}
        <main className="max-w-xl mx-auto p-6">
          <div className="bg-white rounded-3xl border-2 border-slate-200 p-8 text-center shadow-sm space-y-5">
            <div className="flex justify-center">
              <BeltBadge belt={belt} size="lg" />
            </div>
            <h1 className="text-3xl font-bold text-slate-900">
              {finished.mode === 'practice'
                ? `Entraînement terminé, ${finished.student.firstName} !`
                : finished.passed
                ? `Bravo ${finished.student.firstName} ! Ceinture validée !`
                : `Bien joué ${finished.student.firstName}, continue !`}
            </h1>

            <div className="inline-flex items-baseline gap-2 bg-slate-100 rounded-2xl px-8 py-4">
              <span className="text-5xl font-bold text-slate-900">{finished.score}</span>
              <span className="text-2xl font-semibold text-slate-500">/ {finished.total}</span>
            </div>

            <p className="text-slate-600 text-base">
              Temps : <strong>{formatSec(finished.durationSec)}</strong>
              {finished.mode === 'test15' && !finished.passed && (
                <span> · Il faut {DEFAULT_RULES.test15PassScore}/15 pour valider.</span>
              )}
            </p>

            {nxt && (
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-center gap-3">
                <Sparkles className="w-6 h-6 text-emerald-700" />
                <span className="font-semibold text-emerald-900">Nouvelle ceinture :</span>
                <BeltBadge belt={nxt} size="md" />
              </div>
            )}

            {finished.mode === 'test15' && (
              <div className="rounded-2xl p-4 border bg-slate-50 border-slate-200 text-left text-sm space-y-2">
                {session?.d ? (
                  finished.sentRemote || outboxCount === 0 ? (
                    <div className="flex items-center gap-2 text-emerald-800 font-semibold">
                      <CheckCircle2 className="w-5 h-5" />
                      Résultat envoyé au maître / à la maîtresse ✔
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 text-amber-800 font-semibold">
                        <CloudOff className="w-5 h-5" />
                        En attente d’envoi — ne ferme pas encore l’ordinateur !
                      </div>
                      {syncError && <p className="text-xs text-rose-700">{syncError}</p>}
                      <button
                        type="button"
                        onClick={() => void flushOutbox(0)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 text-white px-3 py-1.5 font-semibold"
                      >
                        <CloudUpload className="w-4 h-4" /> Réessayer l’envoi
                      </button>
                    </div>
                  )
                ) : (
                  <div className="flex items-center gap-2 text-blue-900 font-semibold">
                    <CheckCircle2 className="w-5 h-5" />
                    Montre ton score ({finished.score}/{finished.total}) à ton enseignant !
                  </div>
                )}

                {finished.eventJson && (
                  <button
                    type="button"
                    onClick={() => {
                      const blob = new Blob([finished.eventJson], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `resultat-${finished.student.firstName}-${finished.beltId}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="inline-flex items-center gap-1.5 text-xs rounded-lg bg-white border border-slate-300 text-slate-700 px-3 py-1.5 font-medium hover:bg-slate-100"
                  >
                    <Download className="w-3.5 h-3.5" /> Sauvegarder le fichier résultat
                  </button>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setFinished(null);
                setSelectedStudent(null);
              }}
              className="w-full py-4 rounded-2xl bg-blue-700 text-white text-xl font-bold hover:bg-blue-800"
            >
              Élève suivant
            </button>
          </div>
        </main>
      </div>
    );
  }

  // ---------------------------------------------------------------- Écran de passation active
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
      <div className="min-h-screen bg-slate-50 select-none">
        {header}
        <main className="max-w-3xl mx-auto p-3 sm:p-4 space-y-3">
          <div className="flex items-center justify-between gap-3 bg-white rounded-2xl border border-slate-200 px-4 py-3">
            <div className="flex items-center gap-3">
              <BeltBadge belt={belt} size="md" />
              <span className="text-sm font-semibold text-slate-700">
                {active.student.firstName} · Question {active.index + 1} / {activeQuestions.length}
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

          <div className="w-full h-3 bg-slate-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-600 transition-all duration-300"
              style={{ width: `${((active.index + 1) / Math.max(1, activeQuestions.length)) * 100}%` }}
            />
          </div>

          <div
            className={`bg-white rounded-3xl border-2 p-4 sm:p-5 text-center space-y-3 transition-colors ${
              practiceFlash === 'ok'
                ? 'border-emerald-500 bg-emerald-50'
                : practiceFlash === 'ko'
                ? 'border-rose-400 bg-rose-50'
                : 'border-slate-200'
            }`}
          >
            <p className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-wide leading-snug">{q?.q.replace(/ :/g, '\u00A0:')}</p>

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
                    className="w-full text-center text-3xl font-bold py-2.5 px-5 rounded-2xl border-2 border-blue-400 focus:border-blue-700 focus:outline-none bg-slate-50"
                  />
                </div>

                <div className="max-w-md mx-auto grid grid-cols-4 gap-2">
                  {['7', '8', '9', 'DEL', '4', '5', '6', ',', '1', '2', '3', '/', '0', ' ', 'r', '×'].map((k) => (
                    <button
                      key={k === ' ' ? 'SPACE' : k}
                      type="button"
                      onClick={() => pressKey(k)}
                      aria-label={k === 'DEL' ? 'Effacer' : k === ' ' ? 'Espace' : undefined}
                      className={`py-2.5 rounded-xl font-bold text-xl border active:scale-95 ${
                        k === 'DEL'
                          ? 'bg-amber-100 border-amber-300 text-amber-950 flex items-center justify-center'
                          : 'bg-slate-100 border-slate-300 text-slate-900 hover:bg-slate-200'
                      }`}
                    >
                      {k === 'DEL' ? <Delete className="w-6 h-6" aria-hidden="true" /> : k === ' ' ? '␣' : k}
                    </button>
                  ))}
                </div>

                <div className="max-w-md mx-auto">
                  <button
                    type="button"
                    onClick={() => submitCurrentAnswer()}
                    disabled={!inputValue.trim()}
                    className="w-full py-3 rounded-2xl bg-emerald-600 text-white text-2xl font-bold hover:bg-emerald-700 disabled:opacity-40"
                  >
                    Valider ✔
                  </button>
                </div>
              </>
            )}
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Quitter cette série ? Tes réponses ne seront pas enregistrées.')) {
                  finishingRef.current = true;
                  setActive(null);
                  setInputValue('');
                  setPracticeFlash(null);
                }
              }}
              className="text-sm font-semibold text-slate-500 hover:text-slate-800 underline"
            >
              Quitter la série
            </button>
          </div>
        </main>
      </div>
    );
  }

  // ---------------------------------------------------------------- Écran d'accueil « Qui es-tu ? »
  const showFreeForm = freeEntryMode || students.length === 0;

  return (
    <div className="min-h-screen bg-slate-50">
      {header}
      <main className="max-w-4xl mx-auto p-4 sm:p-6 space-y-6">
        <div className="text-center space-y-1">
          <h1 className="text-3xl font-bold text-slate-900">Qui es-tu ?</h1>
          <p className="text-slate-600 text-sm">
            {showFreeForm
              ? 'Écris ton prénom et choisis ta ceinture pour commencer.'
              : 'Clique sur ton prénom pour lancer ton entraînement ou ton test de ceinture.'}
          </p>
        </div>

        {showFreeForm ? (
          <div className="bg-white rounded-3xl border-2 border-slate-200 p-6 max-w-xl mx-auto space-y-5 shadow-xs">
            <div>
              <label className="block text-sm font-bold text-slate-700 mb-1.5">Ton prénom</label>
              <input
                type="text"
                value={freeName}
                onChange={(e) => setFreeName(e.target.value)}
                placeholder="Ex : Léa"
                autoFocus
                className="w-full text-2xl font-bold px-4 py-3 rounded-2xl border-2 border-slate-300 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <div className="text-sm font-bold text-slate-700 mb-2">Ta ceinture</div>
              <div className="grid grid-cols-3 gap-2">
                {studentBank.belts.map((b) => (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setFreeBelt(b.id)}
                    className={`p-2.5 rounded-xl border-2 flex flex-col items-center gap-1 transition-all ${
                      freeBelt === b.id ? 'border-blue-700 bg-blue-50 scale-[1.02]' : 'border-slate-200 bg-white'
                    }`}
                  >
                    <BeltBadge belt={b} size="sm" />
                    <span className="text-[11px] text-slate-500">{b.level}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                disabled={!freeName.trim()}
                onClick={() =>
                  startSession(
                    {
                      id: `libre-${freeName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
                      firstName: freeName.trim(),
                      lastInitial: '',
                      className: '',
                      currentBelt: freeBelt,
                    },
                    'practice',
                  )
                }
                className="py-3.5 px-4 rounded-2xl bg-slate-100 text-slate-900 font-bold hover:bg-slate-200 disabled:opacity-40 inline-flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4" /> Entraînement 1 min
              </button>
              <button
                type="button"
                disabled={!freeName.trim()}
                onClick={() =>
                  startSession(
                    {
                      id: `libre-${freeName.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
                      firstName: freeName.trim(),
                      lastInitial: '',
                      className: '',
                      currentBelt: freeBelt,
                    },
                    'test15',
                  )
                }
                className="py-3.5 px-4 rounded-2xl bg-blue-700 text-white font-bold hover:bg-blue-800 disabled:opacity-40 inline-flex items-center justify-center gap-2"
              >
                <Play className="w-5 h-5" /> Test 3 min (15 calculs)
              </button>
            </div>

            {students.length > 0 && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setFreeEntryMode(false)}
                  className="text-xs font-semibold text-blue-700 hover:underline"
                >
                  ← Revenir à la liste de la classe
                </button>
              </div>
            )}
          </div>
        ) : selectedStudent ? (
          <div className="bg-white rounded-3xl border-2 border-blue-600 p-8 max-w-xl mx-auto text-center space-y-6 shadow-md">
            <div className="space-y-2">
              <h2 className="text-3xl font-bold text-slate-900">Bonjour {selectedStudent.firstName} !</h2>
              <div className="flex items-center justify-center gap-2 text-slate-600">
                <span>Ta ceinture :</span>
                <BeltBadge belt={beltById.get(selectedStudent.currentBelt)!} size="lg" />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={() => startSession(selectedStudent, 'test15')}
                className="py-5 px-5 rounded-2xl bg-blue-700 text-white text-lg font-bold hover:bg-blue-800 inline-flex flex-col items-center justify-center gap-1"
              >
                <Play className="w-6 h-6" />
                <span>Passer mon test</span>
                <span className="text-xs font-normal text-blue-100">15 calculs · 3 minutes</span>
              </button>
              <button
                type="button"
                onClick={() => startSession(selectedStudent, 'practice')}
                className="py-5 px-5 rounded-2xl bg-slate-100 text-slate-900 text-lg font-bold hover:bg-slate-200 inline-flex flex-col items-center justify-center gap-1"
              >
                <Sparkles className="w-6 h-6 text-amber-600" />
                <span>M’entraîner</span>
                <span className="text-xs font-normal text-slate-500">1 minute sans note</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setSelectedStudent(null)}
              className="text-sm font-semibold text-slate-500 hover:text-blue-700"
            >
              ← Ce n’est pas moi (retour aux prénoms)
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {students.map((st) => {
                const belt = beltById.get(st.currentBelt)!;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedStudent(st)}
                    className="text-left p-4 rounded-2xl border-2 border-slate-200 bg-white hover:border-blue-500 hover:bg-blue-50/40 transition-all active:scale-98"
                  >
                    <div className="text-xl font-bold text-slate-900">
                      {st.firstName} {st.lastInitial ? `${st.lastInitial}.` : ''}
                    </div>
                    {st.className && <div className="text-xs text-slate-500 mb-2">{st.className}</div>}
                    <BeltBadge belt={belt} size="sm" />
                  </button>
                );
              })}
            </div>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setFreeEntryMode(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-700"
              >
                <UserPlus className="w-3.5 h-3.5" /> Mon prénom n’est pas dans la liste
              </button>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

