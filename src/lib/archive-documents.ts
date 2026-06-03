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
    gt: ">",
    lt: "<",
    nbsp: " ",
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

export function folderForArchiveContent(content: string): ArchiveFolderId {
  const plainText = plainArchiveText(content);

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

export function titleForArchiveContent(content: string, index: number) {
  return (
    plainArchiveText(content)
      .split("\n")
      .map((line) => line.trim())
      .find(
        (line) =>
          line &&
          !line.includes("문서개요") &&
          !line.includes("________________"),
      )
      ?.replace(/^\d+\.\s*/, "")
      .slice(0, 64) || `Archive Note ${index + 1}`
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

export function splitSourceDocument(documentText: string): ArchiveDoc[] {
  const normalized = documentText
    .replace(/^\uFEFF/, "")
    .replace(/\r\n/g, "\n")
    .trim();
  const now = new Date().toISOString();
  const underscoreParts = normalized
    .split(/\n_{8,}\n+/g)
    .map((part) => part.trim())
    .filter(Boolean);
  const htmlRuleParts = normalized
    .split(/<hr\b[^>]*>/gi)
    .map((part) => part.trim())
    .filter(Boolean);
  const headingParts = normalized
    .split(/(?=<h[12]\b[^>]*>)/gi)
    .map((part) => part.trim())
    .filter(Boolean);
  const parts =
    htmlRuleParts.length > 1
      ? htmlRuleParts
      : underscoreParts.length > 1
        ? underscoreParts
        : headingParts.length > 1
          ? headingParts
          : normalized
            ? [normalized]
            : [];

  const docs = parts.map((content, index) => {
    const folderId = folderForArchiveContent(content);
    const archiveLevel = archiveLevelForFolder(folderId);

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
  const normalizedContent = normalizeSubjectName(plainContent);
  const contentMentionsUser = normalizedContent.includes(userName);
  const hasSelfExclusionSignal = selfExclusionSignals.some((signal) =>
    plainContent.includes(signal),
  );

  return doc.folderId === "people" && contentMentionsUser && hasSelfExclusionSignal;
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
