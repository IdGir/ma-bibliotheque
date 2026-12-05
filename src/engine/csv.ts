import { BankItem, BeltMeta, Student, StudentView } from '../types/domain';

export interface CsvImportResult {
  imported: Array<{
    firstName: string;
    lastName: string;
    className: string;
    birthDate?: string;
    suggestedId: string;
  }>;
  duplicates: Array<{
    row: number;
    fullName: string;
    className: string;
    reason: string;
  }>;
  errors: string[];
}

function slugify(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function makeStudentId(lastName: string, firstName: string, className: string, existingIds: Set<string>): string {
  const base = `el-${slugify(lastName)}-${slugify(firstName)}-${slugify(className)}`;
  if (!existingIds.has(base)) return base;
  let k = 2;
  while (existingIds.has(`${base}-${k}`)) k += 1;
  return `${base}-${k}`;
}

export function parseStudentsCsv(rawText: string, existingStudents: Student[]): CsvImportResult {
  const text = rawText.replace(/^\uFEFF/, '').trim();
  if (!text) return { imported: [], duplicates: [], errors: ['Fichier CSV vide.'] };

  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return { imported: [], duplicates: [], errors: ['Aucune ligne d’élève détectée après l’en-tête.'] };
  }

  const sep = lines[0].includes(';') ? ';' : ',';
  const headers = lines[0].split(sep).map((h) => h.trim().toLowerCase());

  const idxNom = headers.findIndex((h) => h.includes('nom') && !h.includes('pr'));
  const idxPrenom = headers.findIndex((h) => h.includes('prénom') || h.includes('prenom'));
  const idxClasse = headers.findIndex((h) => h.includes('classe'));
  const idxBirth = headers.findIndex((h) => h.includes('naissance') || h.includes('date'));

  if (idxNom < 0 || idxPrenom < 0) {
    return {
      imported: [],
      duplicates: [],
      errors: ['Colonnes requises introuvables : attendu "Nom;Prénom;Classe;Date de naissance".'],
    };
  }

  const existingIds = new Set(existingStudents.map((s) => s.id));
  const existingKeys = new Set(
    existingStudents.map((s) => `${slugify(s.lastName)}|${slugify(s.firstName)}|${slugify(s.className)}`),
  );
  const existingNames = new Set(existingStudents.map((s) => `${slugify(s.lastName)}|${slugify(s.firstName)}`));

  const seenInCsv = new Set<string>();
  const imported: CsvImportResult['imported'] = [];
  const duplicates: CsvImportResult['duplicates'] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(sep).map((c) => c.trim());
    const lastName = cols[idxNom] ?? '';
    const firstName = cols[idxPrenom] ?? '';
    const className = idxClasse >= 0 ? cols[idxClasse] ?? 'Sans classe' : 'Sans classe';
    const birthDate = idxBirth >= 0 ? cols[idxBirth] ?? '' : '';

    if (!lastName || !firstName) {
      errors.push(`Ligne ${i + 1} ignorée : nom ou prénom vide.`);
      continue;
    }

    const fullKey = `${slugify(lastName)}|${slugify(firstName)}|${slugify(className)}`;
    const nameKey = `${slugify(lastName)}|${slugify(firstName)}`;

    if (seenInCsv.has(fullKey) || existingKeys.has(fullKey)) {
      duplicates.push({
        row: i + 1,
        fullName: `${firstName} ${lastName}`,
        className,
        reason: 'Déjà présent dans cette classe',
      });
      continue;
    }
    if (existingNames.has(nameKey)) {
      duplicates.push({
        row: i + 1,
        fullName: `${firstName} ${lastName}`,
        className,
        reason: 'Homonyme détecté dans une autre classe (importé avec identifiant distinct)',
      });
    }

    seenInCsv.add(fullKey);
    const id = makeStudentId(lastName, firstName, className, existingIds);
    existingIds.add(id);
    imported.push({
      firstName,
      lastName,
      className,
      birthDate: birthDate || undefined,
      suggestedId: id,
    });
  }

  return { imported, duplicates, errors };
}

export function exportBeltsCsv(views: StudentView[], belts: BeltMeta[]): string {
  const beltNames = new Map(belts.map((b) => [b.id, b.name]));
  const header = ['Nom', 'Prénom', 'Classe', 'Groupe', 'Ceinture actuelle', 'Ceintures validées', 'Dernière passation', 'Statut'];
  const rows = views.map((v) => {
    const statut = v.neverEvaluated
      ? 'Jamais évalué'
      : v.readyToPass
      ? 'Prêt à passer'
      : v.needsReview
      ? 'À reprendre'
      : v.stagnant
      ? 'Stagnant'
      : 'En cours';
    return [
      v.student.lastName,
      v.student.firstName,
      v.student.className,
      v.student.groupId,
      beltNames.get(v.currentBelt) ?? v.currentBelt,
      v.validatedBelts.map((b) => beltNames.get(b) ?? b).join(' / '),
      v.lastPassationAt ? v.lastPassationAt.slice(0, 10) : '',
      statut,
    ]
      .map((cell) => `"${String(cell).replaceAll('"', '""')}"`)
      .join(';');
  });
  return '\uFEFF' + [header.join(';'), ...rows].join('\n');
}

export function exportNotesEtSuiviJson(views: StudentView[], belts: BeltMeta[], bankItems: BankItem[]): string {
  const beltNames = new Map(belts.map((b) => [b.id, b.name]));
  const payload = {
    source: 'ceintures-calcul-mental',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    students: views.map((v) => ({
      nom: v.student.lastName,
      prenom: v.student.firstName,
      classe: v.student.className,
      ceintureCode: v.currentBelt,
      ceintureLibelle: beltNames.get(v.currentBelt) ?? v.currentBelt,
      ceinturesValidees: v.validatedBelts,
      competencesAPrioriser: v.priorityComps.map((pc) => {
        const it = bankItems.find((b) => b.code === pc.itemCode);
        return `${pc.itemCode}.${pc.comp} (${it?.title ?? ''}) : ${pc.label}`;
      }),
      dernierePassation: v.lastPassationAt ?? null,
    })),
  };
  return JSON.stringify(payload, null, 2);
}
