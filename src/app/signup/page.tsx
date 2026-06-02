import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { SignupForm } from "@/components/signup-form";
import { getSession } from "@/lib/session";
import { allowedStudentsCount } from "@/lib/student-registry";

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const session = await getSession();

  if (session) {
    redirect("/");
  }

  const params = await searchParams;
  const hasInvalidToken = params.error === "invalid-token";

  return (
    <main className="grid-field-light min-h-dvh overflow-y-auto bg-[#f4f6fa] px-5 py-6 text-zinc-950 md:px-10 lg:px-12 2xl:px-16">
      <section className="mx-auto grid min-h-[calc(100dvh-3rem)] w-full max-w-[1680px] items-center gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(460px,0.75fr)] 2xl:grid-cols-[minmax(0,1.1fr)_minmax(560px,0.7fr)]">
        <div className="relative hidden min-h-[620px] overflow-hidden bg-zinc-950 p-8 text-white shadow-[0_24px_70px_rgba(18,22,33,0.16)] lg:flex lg:flex-col lg:justify-between 2xl:p-12">
          <div className="absolute inset-0 grid-field opacity-70" />
          <div className="brand-gradient absolute left-0 top-0 h-1 w-full" />
          <header className="relative z-10 flex items-center justify-between">
            <BrandMark dark />
            <div className="brand-display border border-white/20 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-white/70">
              Verified
            </div>
          </header>
          <div className="relative z-10">
            <p className="brand-display text-xs font-black uppercase tracking-[0.28em] text-cyan-200">
              NCS official access
            </p>
            <h1 className="mt-5 max-w-4xl text-[clamp(2.35rem,4vw,5rem)] font-black leading-[1.08] tracking-normal">
              학교 운영 포털에
              <br />
              안전하게 합류하세요
            </h1>
            <p className="mt-6 max-w-2xl text-[15px] leading-7 text-white/68 2xl:text-base">
              등록된 학생 명단과 이메일 인증을 함께 확인해, 한 사람에게 하나의
              접근 이메일만 연결합니다.
            </p>
          </div>
          <div className="relative z-10 grid max-w-3xl grid-cols-3 gap-3">
            {[
              ["Roster", `${allowedStudentsCount()}명`],
              ["Mail", "Verified"],
              ["Session", "Signed"],
            ].map(([label, value]) => (
              <div
                key={label}
                className="border border-white/12 bg-white/[0.035] p-4 backdrop-blur"
              >
                <div className="brand-gradient mb-5 h-1.5 w-12" />
                <div className="brand-display text-[10px] font-black uppercase tracking-[0.2em] text-white/55">
                  {label}
                </div>
                <div className="mt-2 text-sm font-black">{value}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="w-full">
          <div className="mb-7 flex items-center justify-between gap-4">
            <BrandMark compact />
            <Link
              href="/login"
              className="brand-display border border-zinc-300 px-3 py-2 text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
            >
              Sign in
            </Link>
          </div>
          <div className="border border-zinc-200 bg-white p-6 shadow-[0_24px_70px_rgba(18,22,33,0.08)] md:p-7 2xl:p-9">
            <div className="brand-gradient mb-6 h-1.5 w-20" />
            <p className="brand-display text-xs font-black uppercase tracking-[0.24em] text-zinc-500">
              Verified registration
            </p>
            <h1 className="mt-3 text-3xl font-black tracking-normal">
              NTRANET 회원가입
            </h1>
            <p className="mt-3 text-sm leading-6 text-zinc-600">
              현재 접근 허용 명단에 있는 학생만 가입할 수 있습니다. 한 학생에게
              연결되는 접근 이메일은 하나이며, 메일 인증 후 활성화됩니다.
            </p>
            <p className="mt-2 text-xs text-zinc-500">
              현재 허용 명단: {allowedStudentsCount()}명
            </p>
            {hasInvalidToken ? (
              <div className="mt-5 border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                인증 링크가 만료되었거나 올바르지 않습니다. 다시 가입 요청을
                보내주세요.
              </div>
            ) : null}
            <div className="mt-6">
              <SignupForm />
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
