import {
  canAccess,
  type ArchiveAccessLevel,
  type ArchivePolicyItem,
  type SessionUser,
} from "./access-policy";

export type ArchiveFolderId =
  | "governance"
  | "people"
  | "election"
  | "operations"
  | "source";

export type ArchiveFolder = {
  id: ArchiveFolderId;
  title: string;
  description: string;
};

export type ArchiveDoc = {
  id: string;
  folderId: ArchiveFolderId;
  title: string;
  content: string;
  updatedAt: string;
  archiveLevel: ArchiveAccessLevel;
  approvalRequired: boolean;
  excludedSubjectNames?: string[];
};

export type PolicyWithGrant = ArchivePolicyItem & {
  granted: boolean;
};

export const archiveFolders = [
  {
    id: "governance",
    title: "01. 권력 구조",
    description: "행정 구조, 의사결정, 정보 통제",
  },
  {
    id: "people",
    title: "02. 인물 및 경계",
    description: "인사, 교사-학생 경계, 학부모 구조",
  },
  {
    id: "election",
    title: "03. 학생회 선거",
    description: "보궐선거 절차, 투표 결과, 쟁점",
  },
  {
    id: "operations",
    title: "04. 운영 분석",
    description: "재정, 커리큘럼, 종합 평가",
  },
  {
    id: "source",
    title: "05. 원문 보관",
    description: "원문 전체와 추가 메모",
  },
] satisfies ArchiveFolder[];

export const archiveFolderPolicyIds = {
  governance: ["governance-structure"],
  people: ["personnel-boundary"],
  election: ["student-election"],
  operations: ["incident-abstracts", "evidence-chain"],
  source: ["source-document"],
} satisfies Record<ArchiveFolderId, string[]>;

const explicitExclusionLabels = [
  "차단 인물",
  "접근 차단",
  "비공개 대상",
  "가해 관련자",
  "관련 가해자",
  "excluded subjects",
  "blocked subjects",
];

const selfExclusionSignals = [
  "가해",
  "가해자",
  "가해한",
  "관련 가해",
  "당사자 차단",
  "접근 차단",
];

const selfExclusionFolderIds = new Set<ArchiveFolderId>([
  "people",
  "operations",
  "election",
]);

function normalizeSubjectName(value: string) {
  return value.replace(/\s+/g, "").trim().toLowerCase();
}

function splitNames(value: string) {
  return value
    .split(/[,\n;/|·]+/g)
    .map((item) => item.replace(/[()[\]{}]/g, "").trim())
    .filter(Boolean);
}

function decodeArchiveEntities(value: string) {
  const namedEntities: Record<string, string> = {
    amp: "&",
    apos: "'",
    bull: "•",
    emsp: " ",
    ensp: " ",
    gt: ">",
    hellip: "…",
    laquo: "«",
    larr: "←",
    ldquo: "“",
    lsquo: "‘",
    lt: "<",
    mdash: "—",
    middot: "·",
    nbsp: " ",
    ndash: "–",
    raquo: "»",
    rarr: "→",
    rdquo: "”",
    rsquo: "’",
    quot: "\"",
  };

  return value
    .replace(/&#(\d+);/g, (_, decimal: string) =>
      String.fromCodePoint(Number(decimal)),
    )
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(
      /&([a-z]+);/gi,
      (match, key: string) => namedEntities[key.toLowerCase()] ?? match,
    );
}

export function plainArchiveText(content: string) {
  return decodeArchiveEntities(
    content
      .replace(/<\s*br\s*\/?>/gi, "\n")
      .replace(/<\/(p|h[1-6]|li|td|th|tr|div|pre|table)>/gi, "\n")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .trim();
}

function firstMeaningfulArchiveLine(content: string) {
  const lines = plainArchiveText(content)
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.includes("________________"));

  return lines.find((line) => !line.includes("문서개요")) ?? lines[0] ?? "";
}

function normalizeArchiveTitle(value: string, fallback: string) {
  const normalized =
    decodeArchiveEntities(value)
      .replace(/^\d+\.\s*/, "")
      .replace(/[`*_]+/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 72) || fallback;

  return normalized
    .replace(/&mdash;?/gi, "—")
    .replace(/&ndash;?/gi, "–")
    .replace(/&middot;?/gi, "·")
    .replace(/&rarr;?/gi, "→")
    .replace(/&larr;?/gi, "←");
}

function isMajorArchiveAnchor(line: string) {
  const text = plainArchiveText(line).trim();

  return (
    /^NCS\s+행정구조\s+분석안/i.test(text) ||
    /^NCS\s+교원분석/i.test(text) ||
    /^사건\s+및\s+사안들$/i.test(text) ||
    /^\d+\.\s*2026\s+NCS\s+베트남\s+스타트업위크/i.test(text) ||
    /^\d+\.\s*2026\s+NCS\s+1학기\s+학생회장\s+보궐선거/i.test(text)
  );
}

function splitPartAtMajorAnchors(content: string) {
  const lines = content.split("\n");
  const parts: string[] = [];
  let startIndex = 0;

  for (let index = 1; index < lines.length; index += 1) {
    if (!isMajorArchiveAnchor(lines[index])) {
      continue;
    }

    const previous = lines.slice(startIndex, index).join("\n").trim();

    if (previous) {
      parts.push(previous);
    }

    startIndex = index;
  }

  const last = lines.slice(startIndex).join("\n").trim();

  if (last) {
    parts.push(last);
  }

  return parts;
}

function splitPartAtArchiveHeadings(content: string) {
  return content
    .split(/(?=<(?:h[12]\b[^>]*|p\b(?=[^>]*\bclass=(?:"[^"]*\btitle\b[^"]*"|'[^']*\btitle\b[^']*'))[^>]*)>)/gi)
    .map((part) => part.trim())
    .filter((part) => plainArchiveText(part).length > 0);
}

function splitArchiveSourceParts(normalized: string) {
  const underscoreParts = normalized
    .split(/\n_{8,}\n+/g)
    .map((part) => part.trim())
    .filter(Boolean);
  const htmlRuleParts = normalized
    .split(/<hr\b[^>]*>/gi)
    .map((part) => part.trim())
    .filter(Boolean);
  const parts =
    htmlRuleParts.length > 1
      ? htmlRuleParts
      : underscoreParts.length > 1
        ? underscoreParts
        : normalized
          ? [normalized]
          : [];

  return parts.flatMap(splitPartAtArchiveHeadings).flatMap(splitPartAtMajorAnchors);
}

function grantedPolicyIds(policies: PolicyWithGrant[]) {
  return new Set(policies.filter((policy) => policy.granted).map((policy) => policy.id));
}

export function policyIdsForArchiveDoc(doc: ArchiveDoc) {
  if (doc.id === "source-full") {
    return ["source-document"];
  }

  return archiveFolderPolicyIds[doc.folderId];
}

export function archiveLevelForFolder(folderId: ArchiveFolderId): ArchiveAccessLevel {
  if (folderId === "source") {
    return 6;
  }

  if (folderId === "operations") {
    return 5;
  }

  if (folderId === "people") {
    return 4;
  }

  return 3;
}

export function archiveLevelForDoc(
  documentId: string,
  folderId: ArchiveFolderId,
): ArchiveAccessLevel {
  if (documentId === "source-full") {
    return 6;
  }

  return archiveLevelForFolder(folderId);
}

export function approvalRequiredForLevel(level: ArchiveAccessLevel) {
  return level >= 6;
}

function semanticFolderForArchiveContent(
  content: string,
  previousFolder?: ArchiveFolderId,
): ArchiveFolderId | null {
  const plainText = plainArchiveText(content);
  const title = normalizeArchiveTitle(firstMeaningfulArchiveLine(content), "");

  if (!title) {
    return previousFolder ?? "source";
  }

  if (/^문서개요$|^학생목록\s+및\s+신상/.test(title)) {
    return "source";
  }

  if (
    /^NCS\s+행정구조\s+분석안/i.test(title) ||
    /^(넥스트챌린지스쿨 내부 구조 분석|공식 행정 구조|5월 핵심 구조 변화|실질 권력 구조|정보 독점 및 통제 패턴|이사장의 행동 패턴 분석|학생 자치 구조)/.test(
      title,
    )
  ) {
    return "governance";
  }

  if (/^(인사 구조의 문제점|교사-학생 경계 문제|학부모 구조)/.test(title)) {
    return "people";
  }

  if (/^재정·운영 구조 추정/.test(title)) {
    return "operations";
  }

  if (/^종합 평가/.test(title)) {
    return previousFolder === "people" ? "people" : "operations";
  }

  if (
    /^NCS\s+교원분석/i.test(title) ||
    /^(김영록|이성우|남지수|김민지|변문주|정효진|문성준|임소연|Jannat|Mohammed)\b/i.test(
      title,
    ) ||
    /교사진\s+신뢰도|교사\s+\(상주|교사\s+\(비상주|교사\s+명목|교무부장|교수부장|교감/.test(
      title,
    )
  ) {
    return "people";
  }

  if (
    /^사건\s+및\s+사안들$/i.test(title) ||
    /베트남\s+스타트업위크|집단음주|집단 음주|사건 전말 종합 분석 보고서/.test(
      title,
    ) ||
    /^(사건 개요|등장인물|음주자|교사 권력 구조|전체 타임라인|학교 확보 증거|주요 분석|시나리오 분석|현재 진행 상황|잔여 불확실 변수)/.test(
      title,
    ) ||
    /^(D-\d|귀국|며칠 전|학교 측 인지|\d+-\d+\.)/.test(
      title,
    )
  ) {
    return "operations";
  }

  if (
    /학생회장\s+보궐선거|학생회장\s+선거|선거 비리 기록/.test(title) ||
    /^(배경|선거 과정|선거 당일 이상 징후|1차 투표 결과|재투표 강행|재투표 결과|공교육 표준과의 비교|구조적 맥락|미확인)/.test(
      title,
    )
  ) {
    return "election";
  }

  if (
    /^최종 업데이트/.test(title) ||
    /^문서 끝/.test(title) ||
    /^이 문서는 학교 운영의 투명성 확보/.test(title)
  ) {
    return previousFolder ?? "source";
  }

  if (plainText.includes("선거") || plainText.includes("투표")) {
    return "election";
  }

  if (
    plainText.includes("해고") ||
    plainText.includes("교사-학생") ||
    plainText.includes("학부모") ||
    plainText.includes("인사")
  ) {
    return "people";
  }

  if (
    plainText.includes("재정") ||
    plainText.includes("운영") ||
    plainText.includes("종합 평가") ||
    plainText.includes("커리큘럼")
  ) {
    return "operations";
  }

  if (
    plainText.includes("행정") ||
    plainText.includes("권력") ||
    plainText.includes("이사장") ||
    plainText.includes("통제")
  ) {
    return "governance";
  }

  return "source";
}

export function folderForArchiveContent(
  content: string,
  previousFolder?: ArchiveFolderId,
): ArchiveFolderId {
  return semanticFolderForArchiveContent(content, previousFolder) ?? "source";
}

export function titleForArchiveContent(content: string, index: number) {
  return normalizeArchiveTitle(
    firstMeaningfulArchiveLine(content),
    `Archive Note ${index + 1}`,
  );
}

export function extractExcludedSubjectNames(content: string) {
  const names = new Set<string>();

  for (const line of plainArchiveText(content).split(/\r?\n/g)) {
    const normalizedLine = line.trim();
    const matchedLabel = explicitExclusionLabels.find((label) =>
      normalizedLine.toLowerCase().startsWith(label.toLowerCase()),
    );

    if (!matchedLabel) {
      continue;
    }

    const rawNames = normalizedLine
      .slice(matchedLabel.length)
      .replace(/^[:：\-\s]+/, "");

    for (const name of splitNames(rawNames)) {
      names.add(name);
    }
  }

  return [...names];
}

function hasSelfExclusionContext(plainContent: string, normalizedUserName: string) {
  const lines = plainContent
    .split(/\r?\n/g)
    .map((line) => line.trim())
    .filter(Boolean);

  return lines.some((line, index) => {
    if (!normalizeSubjectName(line).includes(normalizedUserName)) {
      return false;
    }

    const context = lines
      .slice(Math.max(0, index - 1), Math.min(lines.length, index + 2))
      .join("\n");

    return selfExclusionSignals.some((signal) => context.includes(signal));
  });
}

export function splitSourceDocument(documentText: string): ArchiveDoc[] {
  const normalized = documentText
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .trim();
  const now = new Date().toISOString();
  const parts = splitArchiveSourceParts(normalized);
  let previousFolder: ArchiveFolderId | undefined;

  const docs = parts.map((content, index) => {
    const folderId = folderForArchiveContent(content, previousFolder);
    const archiveLevel = archiveLevelForFolder(folderId);
    previousFolder = folderId;

    return {
      id: `source-${index + 1}`,
      folderId,
      title: titleForArchiveContent(content, index),
      content,
      updatedAt: now,
      archiveLevel,
      approvalRequired: approvalRequiredForLevel(archiveLevel),
      excludedSubjectNames: extractExcludedSubjectNames(content),
    };
  });

  return [
    ...docs,
    {
      id: "source-full",
      folderId: "source",
      title: "Google Docs 원문 전체",
      content: normalized,
      updatedAt: now,
      archiveLevel: 6,
      approvalRequired: true,
      excludedSubjectNames: [],
    },
  ];
}

export function isArchiveDocExcludedForUser(doc: ArchiveDoc, user: SessionUser) {
  if (user.scopes.includes("admin:manage")) {
    return false;
  }

  const userName = normalizeSubjectName(user.name);

  if (!userName) {
    return false;
  }

  const explicitNames = doc.excludedSubjectNames ?? [];
  const explicitlyExcluded = explicitNames.some(
    (name) => normalizeSubjectName(name) === userName,
  );

  if (explicitlyExcluded) {
    return true;
  }

  const plainContent = plainArchiveText(doc.content);

  return (
    selfExclusionFolderIds.has(doc.folderId) &&
    hasSelfExclusionContext(plainContent, userName)
  );
}

export function filterArchiveDocsForPoliciesAndUser(
  docs: ArchiveDoc[],
  policies: PolicyWithGrant[],
  user: SessionUser,
) {
  const grantedIds = grantedPolicyIds(policies);

  return docs.filter((doc) => {
    const allowedByPolicy = policyIdsForArchiveDoc(doc).some((policyId) =>
      grantedIds.has(policyId),
    );

    return allowedByPolicy && !isArchiveDocExcludedForUser(doc, user);
  });
}

export function visibleFoldersForDocs(
  docs: ArchiveDoc[],
  policies: PolicyWithGrant[],
  canEdit: boolean,
) {
  const grantedIds = grantedPolicyIds(policies);
  const folderIdsWithDocs = new Set(docs.map((doc) => doc.folderId));

  return archiveFolders.filter(
    (folder) =>
      folderIdsWithDocs.has(folder.id) ||
      (canEdit &&
        archiveFolderPolicyIds[folder.id].some((policyId) => grantedIds.has(policyId))),
  );
}

export function grantedArchivePoliciesForUser(
  policies: ArchivePolicyItem[],
  user: SessionUser,
) {
  return policies
    .filter((policy) => canAccess(user, policy))
    .map((policy) => ({ ...policy, granted: true }));
}
