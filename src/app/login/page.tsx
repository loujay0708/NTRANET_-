import Image from "next/image";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { LoginForm } from "@/components/login-form";
import { getSession } from "@/lib/session";
import { configuredUsersCount } from "@/lib/users";

export default async function LoginPage() {
  const session = await getSession();

  if (session) {
    redirect("/");
  }

  const userCount = configuredUsersCount();

  return (
    <main className="min-h-screen bg-[#f4f6fa] text-zinc-950">
      <section className="grid min-h-screen lg:grid-cols-[1.05fr_0.95fr]">
        <div className="relative order-2 flex min-h-[520px] flex-col justify-between overflow-hidden bg-zinc-950 p-7 text-white md:p-12 lg:order-1">
          <div className="absolute inset-0 grid-field opacity-70" />
          <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-zinc-950 via-zinc-950/70 to-transparent" />
          <div className="brand-gradient absolute left-0 top-0 h-1 w-full" />
          <header className="relative z-10 flex items-center justify-between">
            <BrandMark dark />
            <div className="brand-display border border-white/20 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-white/70">
              Intranet
            </div>
          </header>
          <div className="relative z-10">
            <div className="mb-10 max-w-[620px] border border-white/12 bg-white/[0.035] p-5 backdrop-blur">
              <Image
                src="/brand/ncs-logo-basic.png"
                alt="Next Challenge School CI"
                width={826}
                height={481}
                priority
                className="h-auto w-full"
              />
            </div>
            <p className="brand-display mb-5 text-xs font-black uppercase tracking-[0.28em] text-cyan-200">
              Secure school workspace
            </p>
            <h1 className="max-w-2xl text-4xl font-black leading-[1.08] tracking-normal md:text-6xl">
              AI와 인간이 공존하는
              <br />
              유일한 학교 운영 허브
            </h1>
            <p className="mt-6 max-w-xl text-[15px] leading-7 text-white/68">
              수업, 프로젝트, 글로벌 일정, 내부 운영 신호를 한 화면에서
              확인하는 넥스트챌린지스쿨 전용 워크스페이스입니다.
            </p>
          </div>
          <div className="relative z-10 grid max-w-xl grid-cols-3 gap-2">
            {["TECH", "GLOBAL", "STARTUP"].map((item) => (
              <div
                key={item}
                className="border border-white/12 bg-white/[0.035] p-4 backdrop-blur"
              >
                <div className="brand-gradient mb-5 h-1.5 w-12" />
                <div className="brand-display text-[11px] font-black uppercase tracking-[0.2em]">
                  {item}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="grid-field-light order-1 flex min-h-screen items-center justify-center px-5 py-10 md:px-10 lg:order-2">
          <div className="w-full max-w-md">
            <div className="mb-7 flex items-center justify-between gap-4">
              <BrandMark compact />
              <div className="brand-display text-right text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">
                Private
                <br />
                Session
              </div>
            </div>
            <div className="border border-zinc-200 bg-white p-6 shadow-[0_24px_70px_rgba(18,22,33,0.08)] md:p-7">
              <div className="brand-gradient mb-6 h-1.5 w-20" />
              <p className="brand-display text-xs font-black uppercase tracking-[0.24em] text-zinc-500">
                Secure sign in
              </p>
              <h2 className="mt-3 text-3xl font-black tracking-normal">
                NTRANET 접근
              </h2>
              <p className="mt-3 text-sm leading-6 text-zinc-600">
                개인별 권한과 세션 서명을 확인합니다. 등록된 사용자는 현재{" "}
                {userCount}명입니다.
              </p>
              <div className="mt-6">
                <LoginForm />
              </div>
            </div>
            <p className="mt-5 text-center text-xs leading-6 text-zinc-500">
              NEXT CHALLENGE SCHOOL · 서울특별시교육청 등록 대안교육기관
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}
