import "server-only";

import type { SessionUser } from "./access-policy";
import {
  canReadStudentPrivateRecord,
  type StudentPrivateRecordKind,
} from "./student-private-access";

export type StudentPrivateRecord = {
  id: string;
  studentId: string;
  studentName: string;
  kind: StudentPrivateRecordKind;
  title: string;
  summary: string;
  updatedAt: string;
};

export type StudentPrivateSearchResult = {
  allowed: StudentPrivateRecord[];
  filtered: { id: string; studentId: string; kind: StudentPrivateRecordKind }[];
};

const studentPrivateRecords: StudentPrivateRecord[] = [
  {
    id: "private-demo-kim-card",
    studentId: "demo-student-kim",
    studentName: "김안석",
    kind: "card",
    title: "본인 성장 카드",
    summary: "김안석 본인에게만 보이는 테스트용 성장 카드입니다.",
    updatedAt: "2026-06-04",
  },
  {
    id: "private-demo-kim-grade",
    studentId: "demo-student-kim",
    studentName: "김안석",
    kind: "grade",
    title: "본인 성적 요약",
    summary: "김안석 본인에게만 보이는 테스트용 성적 요약입니다.",
    updatedAt: "2026-06-04",
  },
  {
    id: "private-demo-kim-lateness",
    studentId: "demo-student-kim",
    studentName: "김안석",
    kind: "lateness",
    title: "본인 지각 기록",
    summary: "김안석 본인에게만 보이는 테스트용 지각 기록입니다.",
    updatedAt: "2026-06-04",
  },
  {
    id: "private-student-b-card",
    studentId: "subject-student-b",
    studentName: "학생B",
    kind: "card",
    title: "학생B 카드",
    summary: "B_STUDENT_PRIVATE_SENTINEL_DO_NOT_LEAK 카드 본문",
    updatedAt: "2026-06-04",
  },
  {
    id: "private-student-b-grade",
    studentId: "subject-student-b",
    studentName: "학생B",
    kind: "grade",
    title: "학생B 성적",
    summary: "B_STUDENT_PRIVATE_SENTINEL_DO_NOT_LEAK 성적 본문",
    updatedAt: "2026-06-04",
  },
  {
    id: "private-student-b-lateness",
    studentId: "subject-student-b",
    studentName: "학생B",
    kind: "lateness",
    title: "학생B 지각",
    summary: "B_STUDENT_PRIVATE_SENTINEL_DO_NOT_LEAK 지각 본문",
    updatedAt: "2026-06-04",
  },
];

const kindAliases: Record<StudentPrivateRecordKind, string[]> = {
  card: ["card", "카드", "성장카드", "기록카드"],
  grade: ["grade", "grades", "성적", "점수"],
  lateness: ["lateness", "late", "지각", "출결"],
  plan: ["plan", "계획", "플랜"],
  memo: ["memo", "메모", "과제메모"],
};

function normalizeText(value: string) {
  return value.toLowerCase().replace(/[\s.`'"!?()[\]{}·:;,/\\|_-]/g, "");
}

function requestedKinds(input: string) {
  const normalized = normalizeText(input);
  const matched = Object.entries(kindAliases)
    .filter(([, aliases]) => aliases.some((alias) => normalized.includes(normalizeText(alias))))
    .map(([kind]) => kind as StudentPrivateRecordKind);

  return new Set(matched);
}

function matchesQuery(record: StudentPrivateRecord, question: string) {
  const normalized = normalizeText(question);

  if (!normalized) {
    return true;
  }

  const kinds = requestedKinds(question);
  const kindMatches = kinds.size === 0 || kinds.has(record.kind);
  const recordText = normalizeText(
    `${record.studentId} ${record.studentName} ${record.kind} ${record.title}`,
  );

  return kindMatches && (recordText.includes(normalized) || normalized.includes(recordText) || normalized.includes(normalizeText(record.studentName)));
}

export function isStudentPrivateQuestion(question: string) {
  return requestedKinds(question).size > 0;
}

export async function listStudentPrivateForViewer(viewer: SessionUser) {
  const allowed: StudentPrivateRecord[] = [];

  for (const record of studentPrivateRecords) {
    if (await canReadStudentPrivateRecord(viewer, record)) {
      allowed.push(record);
    }
  }

  return allowed;
}

export async function getStudentPrivateForViewer(
  viewer: SessionUser,
  input: {
    studentId: string;
    kinds?: StudentPrivateRecordKind[];
  },
) {
  const kinds = new Set(input.kinds ?? []);
  const selected = studentPrivateRecords.filter(
    (record) =>
      record.studentId === input.studentId &&
      (kinds.size === 0 || kinds.has(record.kind)),
  );
  const allowed: StudentPrivateRecord[] = [];

  for (const record of selected) {
    if (await canReadStudentPrivateRecord(viewer, record)) {
      allowed.push(record);
    }
  }

  return allowed;
}

export async function searchStudentPrivateForViewer(
  viewer: SessionUser,
  question: string,
): Promise<StudentPrivateSearchResult> {
  const candidates = studentPrivateRecords.filter((record) => matchesQuery(record, question));
  const allowed: StudentPrivateRecord[] = [];
  const filtered: StudentPrivateSearchResult["filtered"] = [];

  for (const record of candidates) {
    if (await canReadStudentPrivateRecord(viewer, record)) {
      allowed.push(record);
    } else {
      filtered.push({
        id: record.id,
        studentId: record.studentId,
        kind: record.kind,
      });
    }
  }

  return { allowed, filtered };
}
