import { expect, test } from "@playwright/test";
import {
  filterArchiveDocsForPoliciesAndUser,
  isArchiveDocExcludedForUser,
  type ArchiveDoc,
  type PolicyWithGrant,
} from "../../src/lib/archive-documents";
import type { SessionUser } from "../../src/lib/access-policy";

const now = new Date("2026-06-03T00:00:00.000Z").toISOString();

function doc(
  folderId: ArchiveDoc["folderId"],
  title: string,
  content: string,
): ArchiveDoc {
  return {
    id: `${folderId}-${title}`,
    folderId,
    title,
    content,
    updatedAt: now,
    archiveLevel: folderId === "operations" ? 5 : 3,
    approvalRequired: false,
    excludedSubjectNames: [],
  };
}

const incidentPolicies: PolicyWithGrant[] = [
  {
    id: "incident-abstracts",
    label: "사건 요약",
    archiveLevel: 5,
    requiredUserLevel: 5,
    scope: "archive:read",
    needToKnow: "test",
    handling: "test",
    granted: true,
  },
  {
    id: "student-election",
    label: "학생회 선거",
    archiveLevel: 3,
    requiredUserLevel: 3,
    scope: "archive:read",
    needToKnow: "test",
    handling: "test",
    granted: true,
  },
];

const incidentUser: SessionUser = {
  id: "subject-kim-junwoo",
  email: "junwoo@ntranet.local",
  name: "김준우",
  role: "3기 고1 student",
  level: 5,
  scopes: ["intranet:read", "archive:read"],
};

const adminUser: SessionUser = {
  ...incidentUser,
  id: "representative-root-admin",
  role: "Representative root admin",
  scopes: ["intranet:read", "archive:read", "admin:manage"],
};

test.describe("archive self-exclusion", () => {
  test("hides incident and election documents when the user appears in a self-exclusion context", () => {
    const operationsDoc = doc(
      "operations",
      "사건 개요",
      "<p>가해자: 김준우</p><p>사건 조사 기록</p>",
    );
    const electionDoc = doc(
      "election",
      "선거 이의제기",
      "<p>김준우 관련 가해 진술은 본인 열람에서 차단한다.</p>",
    );
    const neutralDoc = doc(
      "operations",
      "일반 공지",
      "<p>김준우는 증언자로 언급되었지만 차단 신호는 없다.</p>",
    );

    expect(isArchiveDocExcludedForUser(operationsDoc, incidentUser)).toBe(true);
    expect(isArchiveDocExcludedForUser(electionDoc, incidentUser)).toBe(true);
    expect(isArchiveDocExcludedForUser(neutralDoc, incidentUser)).toBe(false);
    expect(
      filterArchiveDocsForPoliciesAndUser(
        [operationsDoc, electionDoc, neutralDoc],
        incidentPolicies,
        incidentUser,
      ).map((item) => item.title),
    ).toEqual(["일반 공지"]);
  });

  test("keeps representative admin access even when a document mentions the admin name", () => {
    const operationsDoc = doc(
      "operations",
      "대표 관련 사건",
      "<p>가해자: 김준우</p><p>대표 검토용</p>",
    );

    expect(isArchiveDocExcludedForUser(operationsDoc, adminUser)).toBe(false);
  });
});
