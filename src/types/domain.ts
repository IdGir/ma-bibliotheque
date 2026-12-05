export const SCHEMA_VERSION = 1;

export type BeltId =
  | 'blanche'
  | 'bleue'
  | 'rose'
  | 'violette'
  | 'jaune'
  | 'rouge'
  | 'orange'
  | 'marron'
  | 'verte';

export interface BeltMeta {
  id: BeltId;
  name: string;
  level: string;
  col: string;
  soft: string;
  ink: string;
}

export interface BankItem {
  code: string;
  belt: BeltId;
  title: string;
  idee: string;
  how: [string, string][];
  comps: string[];
  attendu: string;
}

export interface StudentQuestion {
  id: string;
  item: string;
  comp: number;
  q: string;
  hashes: string[];
}

export interface TeacherQuestion extends StudentQuestion {
  a: string;
  accept: string[];
}

export interface BankVersion<Q> {
  version: number;
  questions: Q[];
}

export interface StudentBank {
  schemaVersion: number;
  belts: BeltMeta[];
  items: BankItem[];
  positioning: Record<string, BankVersion<StudentQuestion>[]>;
  tests15: Record<BeltId, BankVersion<StudentQuestion>[]>;
}

export interface TeacherBank {
  schemaVersion: number;
  belts: BeltMeta[];
  items: BankItem[];
  positioning: Record<string, BankVersion<TeacherQuestion>[]>;
  tests15: Record<BeltId, BankVersion<TeacherQuestion>[]>;
}

export type Role = 'enseignant' | 'direction';

export interface Student {
  id: string;
  firstName: string;
  lastName: string;
  birthDate?: string;
  className: string;
  groupId: string;
  active: boolean;
  createdAt: string;
}

export interface Group {
  id: string;
  name: string;
  teacherName: string;
  beltFocus?: BeltId;
}

export interface GroupChangeRecord {
  date: string;
  fromGroupId: string;
  toGroupId: string;
  reason?: string;
  author: string;
}

export interface AnswerRecord {
  questionId: string;
  itemCode: string;
  comp: number;
  rawAnswer: string;
  isCorrect: boolean;
  confidence?: number;
}

export type PassationKind = 'test15' | 'positioning';
export type PassationSource = 'papier' | 'chromebook';

export interface PassationPayload {
  dedupKey: string;
  studentId: string;
  kind: PassationKind;
  beltId: BeltId;
  itemCode?: string;
  version: number;
  source: PassationSource;
  answers: AnswerRecord[];
  score: number;
  maxScore: number;
  passed?: boolean;
  durationSec?: number;
  validatedBy?: string;
  validatedAt?: string;
}

export type BeltEvent =
  | {
      id: string;
      schemaVersion: number;
      type: 'student.upsert';
      timestamp: string;
      deviceId: string;
      author: string;
      payload: Student;
    }
  | {
      id: string;
      schemaVersion: number;
      type: 'group.upsert';
      timestamp: string;
      deviceId: string;
      author: string;
      payload: Group;
    }
  | {
      id: string;
      schemaVersion: number;
      type: 'student.group_changed';
      timestamp: string;
      deviceId: string;
      author: string;
      payload: {
        studentId: string;
        fromGroupId: string;
        toGroupId: string;
        reason?: string;
      };
    }
  | {
      id: string;
      schemaVersion: number;
      type: 'passation.recorded';
      timestamp: string;
      deviceId: string;
      author: string;
      payload: PassationPayload;
    }
  | {
      id: string;
      schemaVersion: number;
      type: 'belt.manual_override';
      timestamp: string;
      deviceId: string;
      author: string;
      payload: {
        studentId: string;
        fromBelt: BeltId | null;
        toBelt: BeltId;
        reason: string;
      };
    };

export type ItemStatus = 'acquis' | 'fragile' | 'non_acquis' | 'non_evalue';

export interface ItemMastery {
  itemCode: string;
  score: number;
  maxScore: number;
  status: ItemStatus;
  compScores: [number, number, number, number];
  compTotals: [number, number, number, number];
  weakComps: number[];
  lastUpdated?: string;
}

export interface StudentView {
  student: Student;
  currentBelt: BeltId;
  validatedBelts: BeltId[];
  itemMastery: Record<string, ItemMastery>;
  passations: Array<PassationPayload & { eventId: string; timestamp: string }>;
  groupHistory: GroupChangeRecord[];
  manualOverrides: Array<{ date: string; fromBelt: BeltId | null; toBelt: BeltId; author: string; reason: string }>;
  lastPassationAt?: string;
  readyToPass: boolean;
  needsReview: boolean;
  stagnant: boolean;
  neverEvaluated: boolean;
  priorityComps: Array<{ itemCode: string; comp: number; label: string }>;
}

export interface RulesConfig {
  test15Total: number;
  test15PassScore: number;
  test15DurationSec: number;
  practiceDurationSec: number;
  positioningPerItem: number;
  positioningAcquiredMin: number;
  positioningFragileMin: number;
  stagnantWeeks: number;
}
