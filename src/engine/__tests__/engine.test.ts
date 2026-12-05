import { describe, expect, it } from 'vitest';
import { studentBank, teacherBank } from '../../data/banks';
import { buildDemoEvents } from '../../data/demoSeed';
import { BeltEvent, SCHEMA_VERSION } from '../../types/domain';
import { hashAnswer, isAnswerAccepted, normalizeAnswer } from '../normalize';
import { classifyItemScore, decidePositioningOutcome, reconstructSchoolState } from '../rules';
import { exportBeltsCsv, exportNotesEtSuiviJson, parseStudentsCsv } from '../csv';
import { buildKioskUrl, decodeKioskPayload, encodeKioskPayload, extractKioskPayloadFromHash } from '../kioskLink';

describe('Normalisation et empreintes', () => {
  it('normalise décimaux, espaces de milliers, restes et produits', () => {
    expect(normalizeAnswer('0,5')).toBe('0,5');
    expect(normalizeAnswer('0.50')).toBe('0,5');
    expect(normalizeAnswer(',5')).toBe('0,5');
    expect(normalizeAnswer('57 100')).toBe('57100');
    expect(normalizeAnswer('57\u202f100')).toBe('57100');
    expect(normalizeAnswer('7, reste 3')).toBe('7r3');
    expect(normalizeAnswer('7 r 3')).toBe('7r3');
    expect(normalizeAnswer('9 x 4')).toBe('4x9');
    expect(normalizeAnswer('4 × 9')).toBe('4x9');
    expect(normalizeAnswer('12 €')).toBe('12');
  });

  it('vérifie que chaque question élève accepte la réponse enseignant via SHA-256 sans exposer la réponse en clair', () => {
    let checked = 0;
    for (const belt of teacherBank.belts) {
      const tVersions = teacherBank.tests15[belt.id];
      const sVersions = studentBank.tests15[belt.id];
      expect(tVersions).toHaveLength(6);
      tVersions.forEach((tv, vIdx) => {
        tv.questions.forEach((tq, qIdx) => {
          const sq = sVersions[vIdx].questions[qIdx];
          expect('a' in sq).toBe(false);
          expect(isAnswerAccepted(tq.a, sq.hashes)).toBe(true);
          expect(sq.hashes).toContain(hashAnswer(normalizeAnswer(tq.a)));
          checked += 1;
        });
      });
    }
    expect(checked).toBe(9 * 6 * 15);
  });
});

describe('Règles ceintures et reconstruction événementielle', () => {
  it('applique les seuils de positionnement du guide enseignant', () => {
    expect(classifyItemScore(8, 8)).toBe('acquis');
    expect(classifyItemScore(7, 8)).toBe('acquis');
    expect(classifyItemScore(6, 8)).toBe('fragile');
    expect(classifyItemScore(5, 8)).toBe('fragile');
    expect(classifyItemScore(4, 8)).toBe('non_acquis');

    expect(decidePositioningOutcome('rouge', ['acquis', 'acquis', 'acquis', 'acquis']).decision).toBe('monter');
    expect(decidePositioningOutcome('rouge', ['acquis', 'fragile', 'acquis', 'non_acquis']).decision).toBe('rester');
    expect(decidePositioningOutcome('rouge', ['non_acquis', 'non_acquis', 'acquis', 'acquis']).decision).toBe('descendre');
  });

  it('est idempotent face aux doublons (double scan ou double envoi Chromebook) et indépendant de l’ordre', () => {
    const base = buildDemoEvents();
    const passEvent = base.find((e) => e.id === 'demo-pass-lina-1')!;
    const duplicateScan: BeltEvent = {
      ...passEvent,
      id: 'demo-pass-lina-1-rescan',
      timestamp: new Date(Date.now() - 1000).toISOString(),
    };

    const s1 = reconstructSchoolState(base, teacherBank.items);
    const s2 = reconstructSchoolState([...base, duplicateScan].reverse(), teacherBank.items);

    expect(s1.students['demo-cp-1'].currentBelt).toBe('bleue');
    expect(s2.students['demo-cp-1'].currentBelt).toBe('bleue');
    expect(s2.students['demo-cp-1'].passations.length).toBe(1);
    expect(s2.dedupedPassationCount).toBe(s1.dedupedPassationCount);
  });

  it('conserve l’historique de changement de groupe et de correction manuelle', () => {
    const events = buildDemoEvents();
    events.push({
      id: 'ev-grp-chg',
      schemaVersion: SCHEMA_VERSION,
      type: 'student.group_changed',
      timestamp: new Date().toISOString(),
      deviceId: 'test',
      author: 'Direction',
      payload: {
        studentId: 'demo-cp-1',
        fromGroupId: 'grp-cp-base',
        toGroupId: 'grp-ce1-ce2',
        reason: 'Progression rapide',
      },
    });
    const state = reconstructSchoolState(events, teacherBank.items);
    expect(state.students['demo-cp-1'].student.groupId).toBe('grp-ce1-ce2');
    expect(state.students['demo-cp-1'].groupHistory).toHaveLength(1);
    expect(state.students['demo-cm1-1'].readyToPass).toBe(true);
    expect(state.students['demo-cm1-2'].needsReview).toBe(true);
    expect(state.students['demo-ce2-2'].stagnant).toBe(true);
  });

  it('réattribue plusieurs élèves d’un coup en conservant leur historique de groupe', () => {
    const events = buildDemoEvents();
    const targets = ['demo-cp-2', 'demo-cp-3'];
    const now = new Date().toISOString();
    for (const stId of targets) {
      events.push({
        id: `ev-bulk-${stId}`,
        schemaVersion: SCHEMA_VERSION,
        type: 'student.group_changed',
        timestamp: now,
        deviceId: 'test',
        author: 'Direction',
        payload: {
          studentId: stId,
          fromGroupId: 'grp-cp-base',
          toGroupId: 'grp-ce1-ce2',
          reason: 'Attribution par lot',
        },
      });
    }
    const state = reconstructSchoolState(events, teacherBank.items);
    for (const stId of targets) {
      expect(state.students[stId].student.groupId).toBe('grp-ce1-ce2');
      expect(state.students[stId].groupHistory).toHaveLength(1);
      expect(state.students[stId].groupHistory[0].fromGroupId).toBe('grp-cp-base');
    }
  });
});

describe('Import / Export CSV et interopérabilité', () => {
  it('importe les CSV eleves-*.csv en détectant doublons et homonymes', () => {
    const csv = `Nom;Prénom;Classe;Date de naissance\nMartin;Léa;CE2 A;\nMartin;Léa;CE2 A;\nMartin;Léa;CM1 B;\n`;
    const res = parseStudentsCsv(csv, []);
    expect(res.imported).toHaveLength(2);
    expect(res.duplicates.some((d) => d.reason.includes('Déjà présent'))).toBe(true);
  });

  it('exporte les listes et le JSON Notes & Suivi sans erreur', () => {
    const state = reconstructSchoolState(buildDemoEvents(), teacherBank.items);
    const views = Object.values(state.students);
    const csvOut = exportBeltsCsv(views, teacherBank.belts);
    expect(csvOut).toContain('Aubert');
    const jsonOut = exportNotesEtSuiviJson(views, teacherBank.belts, teacherBank.items);
    const parsed = JSON.parse(jsonOut);
    expect(parsed.students.length).toBe(views.length);
  });
});

describe('Lien kiosque 100 % élève (eleve.html#s=...)', () => {
  it('encode et décode les prénoms accentués sans exposer le nom complet', () => {
    const payload = {
      g: 'Groupe Rouge / Orange',
      e: [
        ['el-1', 'Léa', 'M', 'CM1 A', 'rouge'] as [string, string, string, string, 'rouge'],
        ['el-2', 'Maël', 'L', 'CM1 B', 'orange'] as [string, string, string, string, 'orange'],
      ],
      d: 'https://nuage.apps.education.fr/s/TokenTest',
    };
    const url = buildKioskUrl('https://idgir.github.io/ma-bibliotheque/#/mes-eleves', payload);
    expect(url.startsWith('https://idgir.github.io/ma-bibliotheque/eleve.html#s=')).toBe(true);
    const hash = url.slice(url.indexOf('#'));
    const decoded = extractKioskPayloadFromHash(hash);
    expect(decoded).toEqual(payload);
    expect(decodeKioskPayload(encodeKioskPayload(payload))?.e[1][1]).toBe('Maël');
  });
});
