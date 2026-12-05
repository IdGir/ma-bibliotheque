import { BELT_ORDER, DEFAULT_RULES, inferDefaultBeltFromClass } from '../config/rules';
import {
  AnswerRecord,
  BankItem,
  BeltEvent,
  BeltId,
  Group,
  GroupChangeRecord,
  ItemMastery,
  ItemStatus,
  RulesConfig,
  Student,
  StudentView,
} from '../types/domain';

export function nextBelt(belt: BeltId): BeltId | null {
  const idx = BELT_ORDER.indexOf(belt);
  if (idx < 0 || idx >= BELT_ORDER.length - 1) return null;
  return BELT_ORDER[idx + 1];
}

export function prevBelt(belt: BeltId): BeltId | null {
  const idx = BELT_ORDER.indexOf(belt);
  if (idx <= 0) return null;
  return BELT_ORDER[idx - 1];
}

export function classifyItemScore(score: number, maxScore: number, cfg: RulesConfig = DEFAULT_RULES): ItemStatus {
  if (maxScore === 0) return 'non_evalue';
  const scaled = (score / maxScore) * cfg.positioningPerItem;
  if (scaled >= cfg.positioningAcquiredMin) return 'acquis';
  if (scaled >= cfg.positioningFragileMin) return 'fragile';
  return 'non_acquis';
}

export function decidePositioningOutcome(
  belt: BeltId,
  itemStatuses: ItemStatus[],
): { decision: 'monter' | 'rester' | 'descendre'; nextTarget: BeltId } {
  if (itemStatuses.length === 0) return { decision: 'rester', nextTarget: belt };
  const allAcquired = itemStatuses.every((s) => s === 'acquis');
  if (allAcquired) {
    return { decision: 'monter', nextTarget: nextBelt(belt) ?? belt };
  }
  const nonAcq = itemStatuses.filter((s) => s === 'non_acquis').length;
  if (nonAcq >= 2) {
    return { decision: 'descendre', nextTarget: prevBelt(belt) ?? belt };
  }
  return { decision: 'rester', nextTarget: belt };
}

export interface ReconstructedSchool {
  students: Record<string, StudentView>;
  groups: Record<string, Group>;
  eventCount: number;
  dedupedPassationCount: number;
  lastEventAt?: string;
}

export function deduplicateAndSortEvents(events: BeltEvent[]): BeltEvent[] {
  const byId = new Map<string, BeltEvent>();
  for (const ev of events) {
    if (!ev?.id) continue;
    if (!byId.has(ev.id)) byId.set(ev.id, ev);
  }
  return [...byId.values()].sort((a, b) => {
    const t = a.timestamp.localeCompare(b.timestamp);
    return t !== 0 ? t : a.id.localeCompare(b.id);
  });
}

export function reconstructSchoolState(
  rawEvents: BeltEvent[],
  bankItems: BankItem[],
  cfg: RulesConfig = DEFAULT_RULES,
  nowMs: number = Date.now(),
): ReconstructedSchool {
  const events = deduplicateAndSortEvents(rawEvents);
  const itemByCode = new Map(bankItems.map((i) => [i.code, i]));

  const studentsRaw = new Map<string, Student>();
  const groups = new Map<string, Group>();
  const groupHistory = new Map<string, GroupChangeRecord[]>();
  const passationsByStudent = new Map<string, StudentView['passations']>();
  const overridesByStudent = new Map<string, StudentView['manualOverrides']>();
  const seenDedupKeys = new Set<string>();

  for (const ev of events) {
    switch (ev.type) {
      case 'group.upsert': {
        groups.set(ev.payload.id, ev.payload);
        break;
      }
      case 'student.upsert': {
        studentsRaw.set(ev.payload.id, ev.payload);
        break;
      }
      case 'student.group_changed': {
        const st = studentsRaw.get(ev.payload.studentId);
        if (st) {
          studentsRaw.set(st.id, { ...st, groupId: ev.payload.toGroupId });
        }
        const list = groupHistory.get(ev.payload.studentId) ?? [];
        list.push({
          date: ev.timestamp,
          fromGroupId: ev.payload.fromGroupId,
          toGroupId: ev.payload.toGroupId,
          reason: ev.payload.reason,
          author: ev.author,
        });
        groupHistory.set(ev.payload.studentId, list);
        break;
      }
      case 'passation.recorded': {
        const dk = ev.payload.dedupKey;
        if (dk && seenDedupKeys.has(dk)) continue;
        if (dk) seenDedupKeys.add(dk);
        const list = passationsByStudent.get(ev.payload.studentId) ?? [];
        list.push({ ...ev.payload, eventId: ev.id, timestamp: ev.timestamp });
        passationsByStudent.set(ev.payload.studentId, list);
        break;
      }
      case 'belt.manual_override': {
        const list = overridesByStudent.get(ev.payload.studentId) ?? [];
        list.push({
          date: ev.timestamp,
          fromBelt: ev.payload.fromBelt,
          toBelt: ev.payload.toBelt,
          author: ev.author,
          reason: ev.payload.reason,
        });
        overridesByStudent.set(ev.payload.studentId, list);
        break;
      }
    }
  }

  const students: Record<string, StudentView> = {};
  const stagnantMs = cfg.stagnantWeeks * 7 * 24 * 3600 * 1000;

  for (const [id, st] of studentsRaw.entries()) {
    let currentBelt: BeltId = inferDefaultBeltFromClass(st.className);
    const validatedSet = new Set<BeltId>();
    const itemMastery: Record<string, ItemMastery> = {};

    const passList = passationsByStudent.get(id) ?? [];
    const ovList = overridesByStudent.get(id) ?? [];

    // Rejoue chronologiquement passations + overrides pour calculer la ceinture courante
    type Action =
      | { t: string; kind: 'p'; p: StudentView['passations'][number] }
      | { t: string; kind: 'o'; o: StudentView['manualOverrides'][number] };
    const timeline: Action[] = [
      ...passList.map((p) => ({ t: p.timestamp, kind: 'p' as const, p })),
      ...ovList.map((o) => ({ t: o.date, kind: 'o' as const, o })),
    ].sort((a, b) => a.t.localeCompare(b.t));

    let lastBeltAdvanceAt: string | undefined;

    for (const act of timeline) {
      if (act.kind === 'o') {
        currentBelt = act.o.toBelt;
        const idx = BELT_ORDER.indexOf(currentBelt);
        for (let i = 0; i < idx; i++) validatedSet.add(BELT_ORDER[i]);
        lastBeltAdvanceAt = act.t;
        continue;
      }
      const p = act.p;
      updateMasteryFromAnswers(itemMastery, p.answers, p.timestamp, cfg);

      if (p.kind === 'test15') {
        const passed = p.passed ?? p.score >= cfg.test15PassScore;
        if (passed) {
          validatedSet.add(p.beltId);
          const curIdx = BELT_ORDER.indexOf(currentBelt);
          const passIdx = BELT_ORDER.indexOf(p.beltId);
          if (passIdx >= curIdx) {
            const nxt = nextBelt(p.beltId);
            currentBelt = nxt ?? p.beltId;
            lastBeltAdvanceAt = p.timestamp;
          }
        }
      } else if (p.kind === 'positioning') {
        if (p.itemCode) {
          const m = itemMastery[p.itemCode];
          if (m && m.status === 'acquis') {
            // Item acquis en positionnement : si tous les items de la ceinture sont acquis, on valide la ceinture
            const beltItems = bankItems.filter((it) => it.belt === p.beltId);
            const allAcq = beltItems.every((it) => itemMastery[it.code]?.status === 'acquis');
            if (allAcq) {
              validatedSet.add(p.beltId);
              const curIdx = BELT_ORDER.indexOf(currentBelt);
              const pIdx = BELT_ORDER.indexOf(p.beltId);
              if (pIdx >= curIdx) {
                currentBelt = nextBelt(p.beltId) ?? p.beltId;
                lastBeltAdvanceAt = p.timestamp;
              }
            }
          }
        } else {
          // Positionnement ceinture entière
          const beltItems = bankItems.filter((it) => it.belt === p.beltId);
          const statuses = beltItems.map((it) => itemMastery[it.code]?.status ?? 'non_evalue');
          const { decision, nextTarget } = decidePositioningOutcome(p.beltId, statuses);
          if (decision === 'monter') {
            validatedSet.add(p.beltId);
            currentBelt = nextTarget;
            lastBeltAdvanceAt = p.timestamp;
          } else if (decision === 'descendre') {
            currentBelt = nextTarget;
          } else {
            currentBelt = p.beltId;
          }
        }
      }
    }

    const curBeltItems = bankItems.filter((it) => it.belt === currentBelt);
    const evaluatedCur = curBeltItems.filter((it) => itemMastery[it.code] && itemMastery[it.code].status !== 'non_evalue');
    const lastPass = passList.length > 0 ? passList[passList.length - 1].timestamp : undefined;
    const neverEvaluated = passList.length === 0;

    const failedRecent15 =
      passList.length > 0 &&
      passList[passList.length - 1].kind === 'test15' &&
      passList[passList.length - 1].beltId === currentBelt &&
      !(passList[passList.length - 1].passed ?? passList[passList.length - 1].score >= cfg.test15PassScore);

    const hasNonAcquis = curBeltItems.some((it) => itemMastery[it.code]?.status === 'non_acquis');
    const allCurAcqOrFragile =
      evaluatedCur.length > 0 &&
      curBeltItems.every((it) => {
        const st2 = itemMastery[it.code]?.status;
        return st2 === 'acquis' || st2 === 'fragile';
      });

    const readyToPass = !neverEvaluated && !failedRecent15 && allCurAcqOrFragile && !validatedSet.has(currentBelt);
    const needsReview = hasNonAcquis || failedRecent15;

    const refTimeStr = lastBeltAdvanceAt ?? lastPass;
    const stagnant =
      !neverEvaluated &&
      refTimeStr !== undefined &&
      nowMs - Date.parse(refTimeStr) > stagnantMs &&
      !validatedSet.has('verte');

    const priorityComps: StudentView['priorityComps'] = [];
    for (const it of curBeltItems) {
      const m = itemMastery[it.code];
      if (!m) continue;
      for (const compNum of m.weakComps) {
        const meta = itemByCode.get(it.code);
        const label = meta?.comps[compNum - 1] ?? `${it.code}.${compNum}`;
        priorityComps.push({ itemCode: it.code, comp: compNum, label });
      }
    }

    students[id] = {
      student: st,
      currentBelt,
      validatedBelts: BELT_ORDER.filter((b) => validatedSet.has(b)),
      itemMastery,
      passations: passList,
      groupHistory: groupHistory.get(id) ?? [],
      manualOverrides: ovList,
      lastPassationAt: lastPass,
      readyToPass,
      needsReview,
      stagnant,
      neverEvaluated,
      priorityComps,
    };
  }

  return {
    students,
    groups: Object.fromEntries(groups.entries()),
    eventCount: events.length,
    dedupedPassationCount: seenDedupKeys.size,
    lastEventAt: events.length > 0 ? events[events.length - 1].timestamp : undefined,
  };
}

function updateMasteryFromAnswers(
  map: Record<string, ItemMastery>,
  answers: AnswerRecord[],
  timestamp: string,
  cfg: RulesConfig,
): void {
  const grouped = new Map<string, AnswerRecord[]>();
  for (const a of answers) {
    const arr = grouped.get(a.itemCode) ?? [];
    arr.push(a);
    grouped.set(a.itemCode, arr);
  }
  for (const [itemCode, list] of grouped.entries()) {
    const prev = map[itemCode];
    const compScores: [number, number, number, number] = prev ? [...prev.compScores] : [0, 0, 0, 0];
    const compTotals: [number, number, number, number] = prev ? [...prev.compTotals] : [0, 0, 0, 0];

    // On remplace par les données de la dernière évaluation de cet item si c'est un test complet (>=4 q),
    // ou on cumule sur le test15.
    const isFullItemEval = list.length >= 4;
    if (isFullItemEval) {
      compScores.fill(0);
      compTotals.fill(0);
    }
    for (const ans of list) {
      const idx = Math.max(0, Math.min(3, ans.comp - 1));
      compTotals[idx] += 1;
      if (ans.isCorrect) compScores[idx] += 1;
    }
    const score = compScores.reduce((acc, v) => acc + v, 0);
    const maxScore = compTotals.reduce((acc, v) => acc + v, 0);
    const weakComps: number[] = [];
    for (let i = 0; i < 4; i++) {
      if (compTotals[i] > 0 && compScores[i] / compTotals[i] < 0.75) {
        weakComps.push(i + 1);
      }
    }
    map[itemCode] = {
      itemCode,
      score,
      maxScore,
      status: classifyItemScore(score, maxScore, cfg),
      compScores,
      compTotals,
      weakComps,
      lastUpdated: timestamp,
    };
  }
}
