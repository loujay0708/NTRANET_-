export type AccessLevel = 0 | 1 | 2 | 3 | 4 | 5;
export type ArchiveAccessLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type AccessScope =
  | "intranet:read"
  | "operations:read"
  | "reports:read"
  | "archive:read"
  | "archive:source"
  | "archive:edit"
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

export const allAccessScopes = [
  "intranet:read",
  "operations:read",
  "reports:read",
  "archive:read",
  "archive:source",
  "archive:edit",
  "audit:read",
  "admin:manage",
] satisfies AccessScope[];

export type ArchivePolicyItem = {
  id: string;
  label: string;
  archiveLevel: ArchiveAccessLevel;
  requiredUserLevel: AccessLevel;
  scope: AccessScope;
  classification: string;
  compartment: string;
  needToKnow: string;
  handling: string;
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
    id: "archive-index",
    label: "아카이브 색인 및 구조",
    archiveLevel: 1,
    requiredUserLevel: 3,
    scope: "archive:read",
    classification: "A1 / Directory",
    compartment: "CORE",
    needToKnow: "아카이브 존재, 폴더 구조, 문서 제목 수준의 확인이 필요한 사용자",
    handling: "본문 비공개, 제목/분류/갱신일만 열람",
    description: "문서 원문 없이 저장 구조와 접근 가능 여부만 확인",
  },
  {
    id: "incident-abstracts",
    label: "사건 요약 및 비식별 개요",
    archiveLevel: 2,
    requiredUserLevel: 3,
    scope: "archive:read",
    classification: "A2 / Controlled Summary",
    compartment: "CASE",
    needToKnow: "사건 흐름을 알아야 하지만 인물 식별 정보는 필요하지 않은 사용자",
    handling: "이름, 연락처, 직접 식별 단서 마스킹",
    description: "사건별 요약, 타임라인, 확인 상태를 비식별 형태로 열람",
  },
  {
    id: "governance-structure",
    label: "행정 구조 및 권력 구조",
    archiveLevel: 3,
    requiredUserLevel: 3,
    scope: "archive:read",
    classification: "A3 / Internal Case",
    compartment: "GOV",
    needToKnow: "운영 구조와 의사결정 라인을 확인해야 하는 사용자",
    handling: "조직명과 역할 중심, 개인 관련 세부 증언은 상위 등급으로 분리",
    description: "공식 행정 구조와 실질 운영 구조의 차이를 사건 단위로 열람",
  },
  {
    id: "student-election",
    label: "학생회장 보궐선거 기록",
    archiveLevel: 3,
    requiredUserLevel: 3,
    scope: "archive:read",
    classification: "A3 / Internal Case",
    compartment: "ELECT",
    needToKnow: "선거 절차와 운영상 쟁점을 검토해야 하는 사용자",
    handling: "선거 절차 중심 열람, 미성년자 관련 직접 식별 정보는 제한",
    description: "선거 절차, 투표 결과, 미확인 사항과 추가 확인 목록",
  },
  {
    id: "personnel-boundary",
    label: "인사 및 교사-학생 경계",
    archiveLevel: 4,
    requiredUserLevel: 4,
    scope: "archive:read",
    classification: "A4 / Named Restricted",
    compartment: "PEOPLE",
    needToKnow: "인물별 관련성, 피해/가해/증언 경계를 검토해야 하는 사용자",
    handling: "열람 로그 필수, 사건 당사자 본인 관련 가해 기록은 별도 차단 규칙 적용",
    description: "개별 인물명이 포함된 인사, 해고, 경계 관련 기록",
  },
  {
    id: "evidence-chain",
    label: "증거 연결 및 교차참조",
    archiveLevel: 5,
    requiredUserLevel: 4,
    scope: "archive:read",
    classification: "A5 / Evidence Chain",
    compartment: "EVID",
    needToKnow: "문서 간 증거 연결, 출처, 검증 상태를 대조해야 하는 사용자",
    handling: "복사/다운로드 제한, 변경 이력과 열람 사유 기록",
    description: "사건 원자료와 보조 증거의 출처, 신뢰도, 연결 관계를 열람",
  },
  {
    id: "source-document",
    label: "대외비 원문 전체",
    archiveLevel: 6,
    requiredUserLevel: 5,
    scope: "archive:source",
    classification: "A6 / Vault Source",
    compartment: "SOURCE",
    needToKnow: "원문 대조, 편집, 재분류, 보존 책임이 있는 사용자",
    handling: "원문 전체 열람, 편집, 내보내기는 관리자 감사 대상",
    description: "Google Docs 원문을 줄바꿈까지 유지한 전체 텍스트",
  },
  {
    id: "root-governance",
    label: "권한 정책 및 감사 기록",
    archiveLevel: 7,
    requiredUserLevel: 5,
    scope: "audit:read",
    classification: "A7 / Control Plane",
    compartment: "ROOT",
    needToKnow: "권한 변경, 열람 로그, 재분류 결정을 관리해야 하는 사용자",
    handling: "대표/작성자 식별을 직접 노출하지 않고 감사 이벤트만 분리 기록",
    description: "아카이브 접근 정책, 열람 감사, 재분류 결정 기록",
  },
] satisfies ArchivePolicyItem[];

export function canAccess(
  user: SessionUser | null,
  item: ArchivePolicyItem,
) {
  return Boolean(
    user &&
      user.level >= item.requiredUserLevel &&
      (user.scopes.includes(item.scope) || user.scopes.includes("admin:manage")),
  );
}

export function hasScope(user: SessionUser | null, scope: AccessScope) {
  return Boolean(
    user && (user.scopes.includes(scope) || user.scopes.includes("admin:manage")),
  );
}
