import { BeltEvent, SCHEMA_VERSION } from '../types/domain';

/**
 * Jeu de données de démonstration réaliste (7 classes, groupes de niveau multi-classes, passations variées)
 * pour former les collègues en 1 clic sans exposer de vrais noms d'élèves.
 */
export function buildDemoEvents(): BeltEvent[] {
  const now = Date.now();
  const daysAgo = (d: number) => new Date(now - d * 86400 * 1000).toISOString();
  const device = 'demo-seed';
  const author = 'M. Dupont (Démo)';

  const groups = [
    { id: 'grp-cp-base', name: 'Groupe CP (Blanche / Bleue)', teacherName: 'Mme Martin', beltFocus: 'blanche' as const },
    { id: 'grp-ce1-ce2', name: 'Groupe CE1-CE2 (Rose / Violette)', teacherName: 'M. Bernard', beltFocus: 'violette' as const },
    { id: 'grp-cm1-rouge', name: 'Groupe Rouge / Orange', teacherName: 'M. Dupont', beltFocus: 'rouge' as const },
    { id: 'grp-cm2-expert', name: 'Groupe Marron / Verte', teacherName: 'Mme Leroy', beltFocus: 'marron' as const },
  ];

  const students = [
    { id: 'demo-cp-1', firstName: 'Lina', lastName: 'Aubert', className: 'CP A', groupId: 'grp-cp-base' },
    { id: 'demo-cp-2', firstName: 'Adam', lastName: 'Moreau', className: 'CP A', groupId: 'grp-cp-base' },
    { id: 'demo-cp-3', firstName: 'Chloé', lastName: 'Girard', className: 'CP B', groupId: 'grp-cp-base' },
    { id: 'demo-ce1-1', firstName: 'Noah', lastName: 'Petit', className: 'CE1 A', groupId: 'grp-ce1-ce2' },
    { id: 'demo-ce1-2', firstName: 'Jade', lastName: 'Robert', className: 'CE1 A', groupId: 'grp-ce1-ce2' },
    { id: 'demo-ce2-1', firstName: 'Léa', lastName: 'Martin', className: 'CE2 A', groupId: 'grp-ce1-ce2' },
    { id: 'demo-ce2-2', firstName: 'Hugo', lastName: 'Bernard', className: 'CE2 A', groupId: 'grp-cm1-rouge' },
    { id: 'demo-ce2-3', firstName: 'Inès', lastName: 'Dubois', className: 'CE2 B', groupId: 'grp-cm1-rouge' },
    { id: 'demo-cm1-1', firstName: 'Maël', lastName: 'Laurent', className: 'CM1 A', groupId: 'grp-cm1-rouge' },
    { id: 'demo-cm1-2', firstName: 'Zoé', lastName: 'Simon', className: 'CM1 A', groupId: 'grp-cm1-rouge' },
    { id: 'demo-cm1-3', firstName: 'Léo', lastName: 'Michel', className: 'CM1 B', groupId: 'grp-cm2-expert' },
    { id: 'demo-cm2-1', firstName: 'Camille', lastName: 'Lefebvre', className: 'CM2 A', groupId: 'grp-cm2-expert' },
    { id: 'demo-cm2-2', firstName: 'Arthur', lastName: 'Garcia', className: 'CM2 A', groupId: 'grp-cm2-expert' },
    { id: 'demo-cm2-3', firstName: 'Sarah', lastName: 'Roux', className: 'CM2 B', groupId: 'grp-cm1-rouge' },
  ];

  const events: BeltEvent[] = [];

  for (const g of groups) {
    events.push({
      id: `demo-grp-${g.id}`,
      schemaVersion: SCHEMA_VERSION,
      type: 'group.upsert',
      timestamp: daysAgo(45),
      deviceId: device,
      author,
      payload: g,
    });
  }

  for (const s of students) {
    events.push({
      id: `demo-st-${s.id}`,
      schemaVersion: SCHEMA_VERSION,
      type: 'student.upsert',
      timestamp: daysAgo(44),
      deviceId: device,
      author,
      payload: { ...s, active: true, createdAt: daysAgo(44) },
    });
  }

  // Passations réalistes :
  // 1) Lina (CP A) réussit blanche en test15 -> passe en bleue
  events.push({
    id: 'demo-pass-lina-1',
    schemaVersion: SCHEMA_VERSION,
    type: 'passation.recorded',
    timestamp: daysAgo(12),
    deviceId: device,
    author,
    payload: {
      dedupKey: 'demo-lina-blanche-v1',
      studentId: 'demo-cp-1',
      kind: 'test15',
      beltId: 'blanche',
      version: 1,
      source: 'papier',
      score: 14,
      maxScore: 15,
      passed: true,
      durationSec: 162,
      validatedBy: author,
      validatedAt: daysAgo(12),
      answers: [
        { questionId: 'blanche-t15-v1-q1', itemCode: 'B1', comp: 1, rawAnswer: '3', isCorrect: true },
        { questionId: 'blanche-t15-v1-q2', itemCode: 'B2', comp: 2, rawAnswer: '8', isCorrect: true },
        { questionId: 'blanche-t15-v1-q3', itemCode: 'B3', comp: 1, rawAnswer: '7', isCorrect: true },
        { questionId: 'blanche-t15-v1-q4', itemCode: 'B4', comp: 1, rawAnswer: '>', isCorrect: true },
      ],
    },
  });

  // 2) Maël (CM1 A) : positionnement rouge acquis sur R1, R2, R3, fragile sur R4 -> prêt à passer !
  events.push({
    id: 'demo-pass-mael-1',
    schemaVersion: SCHEMA_VERSION,
    type: 'passation.recorded',
    timestamp: daysAgo(5),
    deviceId: device,
    author,
    payload: {
      dedupKey: 'demo-mael-rouge-pos',
      studentId: 'demo-cm1-1',
      kind: 'positioning',
      beltId: 'rouge',
      version: 1,
      source: 'papier',
      score: 29,
      maxScore: 32,
      answers: [
        ...Array.from({ length: 8 }, (_, k) => ({
          questionId: `R1-v1-${k}`,
          itemCode: 'R1',
          comp: (k % 4) + 1,
          rawAnswer: 'ok',
          isCorrect: true,
        })),
        ...Array.from({ length: 8 }, (_, k) => ({
          questionId: `R2-v1-${k}`,
          itemCode: 'R2',
          comp: (k % 4) + 1,
          rawAnswer: 'ok',
          isCorrect: true,
        })),
        ...Array.from({ length: 8 }, (_, k) => ({
          questionId: `R3-v1-${k}`,
          itemCode: 'R3',
          comp: (k % 4) + 1,
          rawAnswer: 'ok',
          isCorrect: k !== 7,
        })),
        ...Array.from({ length: 8 }, (_, k) => ({
          questionId: `R4-v1-${k}`,
          itemCode: 'R4',
          comp: (k % 4) + 1,
          rawAnswer: k < 6 ? 'ok' : '?',
          isCorrect: k < 6,
        })),
      ],
    },
  });

  // 3) Zoé (CM1 A) : test15 rouge raté (10/15, R3 et R4 faibles) -> à reprendre
  events.push({
    id: 'demo-pass-zoe-1',
    schemaVersion: SCHEMA_VERSION,
    type: 'passation.recorded',
    timestamp: daysAgo(3),
    deviceId: device,
    author,
    payload: {
      dedupKey: 'demo-zoe-rouge-t15',
      studentId: 'demo-cm1-2',
      kind: 'test15',
      beltId: 'rouge',
      version: 2,
      source: 'chromebook',
      score: 10,
      maxScore: 15,
      passed: false,
      durationSec: 180,
      answers: [
        { questionId: 'rouge-t15-v2-q1', itemCode: 'R1', comp: 1, rawAnswer: '42', isCorrect: true },
        { questionId: 'rouge-t15-v2-q2', itemCode: 'R1', comp: 2, rawAnswer: '56', isCorrect: true },
        { questionId: 'rouge-t15-v2-q3', itemCode: 'R2', comp: 1, rawAnswer: '4500', isCorrect: true },
        { questionId: 'rouge-t15-v2-q4', itemCode: 'R3', comp: 1, rawAnswer: '6', isCorrect: false },
        { questionId: 'rouge-t15-v2-q5', itemCode: 'R3', comp: 2, rawAnswer: '5', isCorrect: false },
        { questionId: 'rouge-t15-v2-q6', itemCode: 'R4', comp: 2, rawAnswer: '3', isCorrect: false },
        { questionId: 'rouge-t15-v2-q7', itemCode: 'R4', comp: 3, rawAnswer: '4', isCorrect: false },
        { questionId: 'rouge-t15-v2-q8', itemCode: 'R4', comp: 4, rawAnswer: '1/2', isCorrect: false },
      ],
    },
  });

  // 4) Hugo (CE2 A) : stagnant depuis 35 jours (pas de progression)
  events.push({
    id: 'demo-pass-hugo-1',
    schemaVersion: SCHEMA_VERSION,
    type: 'passation.recorded',
    timestamp: daysAgo(35),
    deviceId: device,
    author,
    payload: {
      dedupKey: 'demo-hugo-jaune-t15',
      studentId: 'demo-ce2-2',
      kind: 'test15',
      beltId: 'jaune',
      version: 1,
      source: 'papier',
      score: 11,
      maxScore: 15,
      passed: false,
      durationSec: 180,
      answers: [
        { questionId: 'jaune-t15-v1-q1', itemCode: 'J1', comp: 1, rawAnswer: '42', isCorrect: true },
        { questionId: 'jaune-t15-v1-q2', itemCode: 'J3', comp: 2, rawAnswer: '55', isCorrect: false },
        { questionId: 'jaune-t15-v1-q3', itemCode: 'J5', comp: 3, rawAnswer: '50', isCorrect: false },
      ],
    },
  });

  // 5) Camille (CM2 A) : valide orange puis marron -> est en verte !
  events.push({
    id: 'demo-pass-camille-1',
    schemaVersion: SCHEMA_VERSION,
    type: 'passation.recorded',
    timestamp: daysAgo(20),
    deviceId: device,
    author,
    payload: {
      dedupKey: 'demo-camille-orange',
      studentId: 'demo-cm2-1',
      kind: 'test15',
      beltId: 'orange',
      version: 1,
      source: 'chromebook',
      score: 15,
      maxScore: 15,
      passed: true,
      durationSec: 141,
      answers: [{ questionId: 'orange-t15-v1-q1', itemCode: 'O1', comp: 1, rawAnswer: '1200', isCorrect: true }],
    },
  });
  events.push({
    id: 'demo-pass-camille-2',
    schemaVersion: SCHEMA_VERSION,
    type: 'passation.recorded',
    timestamp: daysAgo(6),
    deviceId: device,
    author,
    payload: {
      dedupKey: 'demo-camille-marron',
      studentId: 'demo-cm2-1',
      kind: 'test15',
      beltId: 'marron',
      version: 1,
      source: 'papier',
      score: 14,
      maxScore: 15,
      passed: true,
      durationSec: 168,
      answers: [{ questionId: 'marron-t15-v1-q1', itemCode: 'M1', comp: 1, rawAnswer: '446', isCorrect: true }],
    },
  });

  return events;
}
