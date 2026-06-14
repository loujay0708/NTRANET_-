import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import {
  getStudentPrivateForViewer,
  type StudentPrivateRecord,
} from "@/lib/student-private-store";
import type { StudentPrivateRecordKind } from "@/lib/student-private-access";

const allowedKinds = new Set<StudentPrivateRecordKind>([
  "card",
  "grade",
  "lateness",
  "plan",
  "memo",
]);

function parseKinds(url: URL) {
  const values = url.searchParams
    .getAll("kind")
    .flatMap((value) => value.split(","))
    .map((value) => value.trim())
    .filter(Boolean);

  return values.filter((value): value is StudentPrivateRecordKind =>
    allowedKinds.has(value as StudentPrivateRecordKind),
  );
}

function publicRecord(record: StudentPrivateRecord) {
  return {
    id: record.id,
    studentId: record.studentId,
    studentName: record.studentName,
    kind: record.kind,
    title: record.title,
    summary: record.summary,
    updatedAt: record.updatedAt,
  };
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ studentId: string }> },
) {
  const viewer = await getSession();

  if (!viewer) {
    return NextResponse.json({ error: "Authentication is required." }, { status: 401 });
  }

  const { studentId } = await params;
  const url = new URL(request.url);
  const records = await getStudentPrivateForViewer(viewer, {
    studentId: decodeURIComponent(studentId),
    kinds: parseKinds(url),
  });

  if (!records.length) {
    return NextResponse.json({ error: "Student record is not accessible." }, { status: 404 });
  }

  return NextResponse.json({
    records: records.map(publicRecord),
  });
}
