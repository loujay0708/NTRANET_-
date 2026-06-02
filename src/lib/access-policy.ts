export type AccessLevel = 0 | 1 | 2 | 3 | 4 | 5;

export type AccessScope =
  | "intranet:read"
  | "operations:read"
  | "reports:read"
  | "archive:read"
  | "archive:source"
  | "audit:read"
  | "admin:manage";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: string;
  level: AccessLevel;
  scopes: AccessScope[];
};

export type ArchivePolicyItem = {
  id: string;
  label: string;
  minLevel: AccessLevel;
  scope: AccessScope;
  classification: string;
  description: string;
};

export const accessLevels = [
  {
    level: 0,
    label: "L0 Public Shell",
    description: "공개 안내, 일정, 커리큘럼 소개처럼 외부 노출 가능한 정보",
  },
  {
    level: 1,
    label: "L1 Student",
    description: "학생별 일정, 프로젝트, 과제, 공지 확인",
  },
  {
    level: 2,
    label: "L2 Faculty",
    description: "교무 운영, 상담 메모의 익명화 요약, 학생 지원 현황",
  },
  {
    level: 3,
    label: "L3 Trusted Witness",
    description: "사건별 요약, 정황 타임라인, 이름 일부 마스킹 자료",
  },
  {
    level: 4,
    label: "L4 Investigator",
    description: "사건 원자료, 인물별 관련성, 증거 연결 정보",
  },
  {
    level: 5,
    label: "L5 Root Archivist",
    description: "원문 전체, 내보내기, 권한 변경, 감사 로그 열람",
  },
] satisfies { level: AccessLevel; label: string; description: string }[];

export const archivePolicy = [
  {
    id: "governance-structure",
    label: "행정 구조 및 권력 구조",
    minLevel: 3,
    scope: "archive:read",
    classification: "Internal / Compartment A",
    description: "공식 행정 구조와 실질 운영 구조의 차이를 사건 단위로 열람",
  },
  {
    id: "personnel-boundary",
    label: "인사 및 교사-학생 경계",
    minLevel: 4,
    scope: "archive:read",
    classification: "Restricted / Compartment B",
    description: "개별 인물명이 포함된 인사, 해고, 경계 관련 기록",
  },
  {
    id: "student-election",
    label: "학생회장 보궐선거 기록",
    minLevel: 3,
    scope: "archive:read",
    classification: "Internal / Compartment C",
    description: "선거 절차, 투표 결과, 미확인 사항과 추가 확인 목록",
  },
  {
    id: "source-document",
    label: "대외비 원문 전체",
    minLevel: 5,
    scope: "archive:source",
    classification: "Vault Source / Full Text",
    description: "Google Docs 원문을 줄바꿈까지 유지한 전체 텍스트",
  },
] satisfies ArchivePolicyItem[];

export function canAccess(
  user: SessionUser | null,
  item: ArchivePolicyItem,
) {
  return Boolean(
    user &&
      user.level >= item.minLevel &&
      (user.scopes.includes(item.scope) || user.scopes.includes("admin:manage")),
  );
}

export function hasScope(user: SessionUser | null, scope: AccessScope) {
  return Boolean(
    user && (user.scopes.includes(scope) || user.scopes.includes("admin:manage")),
  );
}
