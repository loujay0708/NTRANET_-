import "server-only";

import { isRepresentativeRoot } from "./admin-policy";
import type { SessionUser } from "./access-policy";

export type StudentPrivateRecordKind = "card" | "grade" | "lateness" | "plan" | "memo";

export type StudentPrivateRecordAccessShape = {
  studentId: string;
};

export function isStudentPrivateTeacherViewer(user: SessionUser) {
  if (user.id.startsWith("teacher-")) {
    return true;
  }

  return process.env.NODE_ENV !== "production" && user.id === "demo-teacher-ops";
}

export async function canReadStudentPrivateRecord(
  viewer: SessionUser | null,
  record: StudentPrivateRecordAccessShape,
) {
  if (!viewer) {
    return false;
  }

  if (viewer.id === record.studentId) {
    return true;
  }

  if (isStudentPrivateTeacherViewer(viewer)) {
    return true;
  }

  return isRepresentativeRoot(viewer);
}

export async function assertCanReadStudentPrivateRecord(
  viewer: SessionUser | null,
  record: StudentPrivateRecordAccessShape,
) {
  if (await canReadStudentPrivateRecord(viewer, record)) {
    return;
  }

  const error = new Error("STUDENT_PRIVATE_READ_FORBIDDEN");
  error.name = "StudentPrivateReadForbidden";
  throw error;
}
