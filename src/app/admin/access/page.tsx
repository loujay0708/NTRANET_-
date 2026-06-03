import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminNav } from "@/components/admin-nav";
import { canUseRepresentativeConsole } from "@/lib/admin-policy";
import { getSession } from "@/lib/session";
import { listStudentAccess, listTeacherAccess } from "@/lib/auth-store";
import {
  updateStudentAccessAction,
  updateTeacherAccessAction,
} from "./actions";

const levels = [0, 1, 2, 3, 4, 5];
const statuses = ["active", "leave", "suspended"];

function statusCopy(status: string) {
  if (status === "active") {
    return "활성";
  }

  if (status === "leave") {
    return "휴학/휴직";
  }

  return "정지";
}

function modeLink(mode: "students" | "teachers", activeMode: "students" | "teachers") {
  const active = mode === activeMode;

  return (
    <Link
      href={`/admin/access?mode=${mode}`}
      aria-current={active ? "page" : undefined}
      className={`inline-flex h-11 items-center justify-center border px-4 text-xs font-black transition ${
        active
          ? "border-zinc-950 bg-zinc-950 text-white"
          : "border-zinc-200 bg-white text-zinc-500 hover:border-zinc-950 hover:text-zinc-950"
      }`}
    >
      {mode === "students" ? "학생 접근" : "교사 접근"}
    </Link>
  );
}

export default async function AccessAdminPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; audience?: string }>;
}) {
  const session = await getSession();

  if (!(await canUseRepresentativeConsole(session))) {
    redirect("/login?error=admin-required");
  }

  const params = await searchParams;
  const mode =
    params.mode === "teachers" || params.audience === "teachers"
      ? "teachers"
      : "students";
  const [students, teachers] = await Promise.all([
    listStudentAccess(),
    listTeacherAccess(),
  ]);

  return (
    <main className="grid-field-light min-h-screen bg-[#f4f6fa] px-4 py-6 text-zinc-950 md:px-8 2xl:px-10">
      <AdminNav active="access" />
      <section className="mx-auto w-full max-w-[1920px] border border-zinc-200 bg-white shadow-[0_24px_70px_rgba(18,22,33,0.08)]">
        <div className="border-b border-zinc-200 p-5 md:p-6">
          <div className="brand-gradient mb-5 h-1.5 w-20" />
          <p className="brand-display text-xs font-black uppercase tracking-[0.24em] text-zinc-500">
            Access Control
          </p>
          <h1 className="mt-3 text-3xl font-black tracking-normal">
            접근 이메일 및 보안등급
          </h1>
          <p className="mt-3 max-w-4xl text-sm leading-6 text-zinc-600">
            학생과 교직원의 접근 이메일을 분리 관리합니다. 학생은 개인별 보안등급을
            조정할 수 있고, 교사는 공식 인트라넷 운영을 위한 계정만 열어두며
            아카이브 보안등급은 기본 L0으로 고정합니다.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {modeLink("students", mode)}
            {modeLink("teachers", mode)}
          </div>
        </div>

        <div className="grid gap-4 border-b border-zinc-200 p-5 md:grid-cols-4">
          {[
            ["학생", `${students.length}명`],
            ["교직원", `${teachers.length}명`],
            ["현재 화면", mode === "students" ? "학생 접근" : "교사 접근"],
            ["교사 기본등급", "L0"],
          ].map(([label, value]) => (
            <div key={label} className="border border-zinc-200 bg-[#fbfcfe] p-4">
              <div className="text-xs font-bold uppercase tracking-[0.18em] text-zinc-500">
                {label}
              </div>
              <div className="mt-3 text-2xl font-black">{value}</div>
            </div>
          ))}
        </div>

        {mode === "students" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-left">
                  <th className="px-4 py-3 font-black">학생</th>
                  <th className="px-4 py-3 font-black">기수/학년</th>
                  <th className="px-4 py-3 font-black">접근 이메일</th>
                  <th className="px-4 py-3 font-black">보안등급</th>
                  <th className="px-4 py-3 font-black">상태</th>
                  <th className="px-4 py-3 font-black">인증</th>
                  <th className="px-4 py-3 font-black">저장</th>
                </tr>
              </thead>
              <tbody>
                {students.map((student) => (
                  <tr key={student.subjectId} className="border-b border-zinc-100">
                    <td className="px-4 py-3 font-bold">{student.name}</td>
                    <td className="px-4 py-3 text-zinc-500">
                      {student.cohort} · {student.grade}
                    </td>
                    <td className="px-4 py-3">
                      <form
                        id={`access-${student.subjectId}`}
                        action={updateStudentAccessAction}
                        className="contents"
                      >
                        <input
                          type="hidden"
                          name="subjectId"
                          value={student.subjectId}
                        />
                        <input
                          name="assignedEmail"
                          defaultValue={student.assignedEmail ?? ""}
                          className="h-10 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
                          placeholder="email@example.com"
                        />
                      </form>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        form={`access-${student.subjectId}`}
                        name="level"
                        defaultValue={student.level}
                        className="h-10 border border-zinc-300 bg-white px-3 text-sm outline-none focus:border-zinc-950"
                      >
                        {levels.map((level) => (
                          <option key={level} value={level}>
                            L{level}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        form={`access-${student.subjectId}`}
                        name="status"
                        defaultValue={student.status}
                        className="h-10 border border-zinc-300 bg-white px-3 text-sm outline-none focus:border-zinc-950"
                      >
                        {statuses.map((status) => (
                          <option key={status} value={status}>
                            {statusCopy(status)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-500">
                      {student.emailVerifiedAt ? "verified" : "not verified"}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="submit"
                        form={`access-${student.subjectId}`}
                        className="brand-display h-10 bg-zinc-950 px-4 text-[10px] font-black uppercase tracking-[0.16em] text-white transition hover:bg-zinc-800"
                      >
                        Save
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-left">
                  <th className="px-4 py-3 font-black">교직원</th>
                  <th className="px-4 py-3 font-black">직책</th>
                  <th className="px-4 py-3 font-black">접근 이메일</th>
                  <th className="px-4 py-3 font-black">보안등급</th>
                  <th className="px-4 py-3 font-black">상태</th>
                  <th className="px-4 py-3 font-black">인증</th>
                  <th className="px-4 py-3 font-black">저장</th>
                </tr>
              </thead>
              <tbody>
                {teachers.map((teacher) => (
                  <tr key={teacher.teacherId} className="border-b border-zinc-100">
                    <td className="px-4 py-3 font-bold">{teacher.name}</td>
                    <td className="px-4 py-3 text-zinc-500">{teacher.title}</td>
                    <td className="px-4 py-3">
                      <form
                        id={`teacher-access-${teacher.teacherId}`}
                        action={updateTeacherAccessAction}
                        className="contents"
                      >
                        <input
                          type="hidden"
                          name="teacherId"
                          value={teacher.teacherId}
                        />
                        <input
                          name="assignedEmail"
                          defaultValue={teacher.assignedEmail ?? ""}
                          className="h-10 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
                          placeholder="teacher@example.com"
                        />
                      </form>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex h-10 items-center border border-zinc-200 bg-zinc-50 px-3 text-sm font-black text-zinc-600">
                        L0
                      </span>
                      <div className="mt-1 text-[11px] font-semibold text-zinc-400">
                        archive blocked
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        form={`teacher-access-${teacher.teacherId}`}
                        name="status"
                        defaultValue={teacher.status}
                        className="h-10 border border-zinc-300 bg-white px-3 text-sm outline-none focus:border-zinc-950"
                      >
                        {statuses.map((status) => (
                          <option key={status} value={status}>
                            {statusCopy(status)}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-xs text-zinc-500">
                      {teacher.assignedEmail
                        ? teacher.emailVerifiedAt
                          ? "Google allowed"
                          : "email assigned"
                        : "not assigned"}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="submit"
                        form={`teacher-access-${teacher.teacherId}`}
                        className="brand-display h-10 bg-zinc-950 px-4 text-[10px] font-black uppercase tracking-[0.16em] text-white transition hover:bg-zinc-800"
                      >
                        Save
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
