import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { hasScope } from "@/lib/access-policy";
import { getSession } from "@/lib/session";
import { listStudentAccess } from "@/lib/auth-store";
import { updateStudentAccessAction } from "./actions";

const levels = [0, 1, 2, 3, 4, 5];
const statuses = ["active", "leave", "suspended"];

export default async function AccessAdminPage() {
  const session = await getSession();

  if (!hasScope(session, "admin:manage")) {
    redirect("/login");
  }

  const students = await listStudentAccess();

  return (
    <main className="grid-field-light min-h-screen bg-[#f4f6fa] px-4 py-6 text-zinc-950 md:px-8 2xl:px-10">
      <header className="mx-auto mb-6 flex w-full max-w-[1920px] items-center justify-between gap-4">
        <BrandMark compact />
        <Link
          href="/admin/representative"
          className="brand-display border border-zinc-300 bg-white px-3 py-2 text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
        >
          Console
        </Link>
      </header>
      <section className="mx-auto w-full max-w-[1920px] border border-zinc-200 bg-white shadow-[0_24px_70px_rgba(18,22,33,0.08)]">
        <div className="border-b border-zinc-200 p-5 md:p-6">
          <div className="brand-gradient mb-5 h-1.5 w-20" />
          <p className="brand-display text-xs font-black uppercase tracking-[0.24em] text-zinc-500">
            Access Control
          </p>
          <h1 className="mt-3 text-3xl font-black tracking-normal">
            학생 접근 이메일 및 보안등급
          </h1>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-zinc-600">
            한 학생에게 접근 가능한 이메일은 하나만 지정됩니다. 이메일을
            변경하면 기존 인증 계정은 폐기되고, 학생은 새 이메일로 다시 인증해야
            합니다.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50 text-left">
                <th className="px-4 py-3 font-black">학생</th>
                <th className="px-4 py-3 font-black">기수/학년</th>
                <th className="px-4 py-3 font-black">접근 이메일</th>
                <th className="px-4 py-3 font-black">등급</th>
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
                          {status}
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
      </section>
    </main>
  );
}
