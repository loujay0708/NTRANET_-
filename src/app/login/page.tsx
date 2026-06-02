import Image from "next/image";
import Link from "next/link";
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
    <main className="h-dvh overflow-hidden bg-[#f4f6fa] text-zinc-950">
      <section className="grid h-dvh lg:grid-cols-[minmax(0,1.08fr)_minmax(460px,0.92fr)] 2xl:grid-cols-[minmax(0,1.18fr)_minmax(560px,0.82fr)]">
        <div className="relative hidden min-h-0 flex-col justify-between overflow-hidden bg-zinc-950 p-8 text-white lg:flex xl:p-12 2xl:p-16">
          <div className="absolute inset-0 grid-field opacity-70" />
          <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-zinc-950 via-zinc-950/70 to-transparent" />
          <div className="brand-gradient absolute left-0 top-0 h-1 w-full" />
          <header className="relative z-10 flex items-center justify-between">
            <BrandMark dark />
            <div className="brand-display border border-white/20 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-white/70">
              Intranet
            </div>
          </header>
          <div className="relative z-10 min-h-0">
            <div className="relative mb-8 h-[min(34vh,360px)] max-w-[760px] border border-white/12 bg-white/[0.035] p-5 backdrop-blur 2xl:h-[min(36vh,440px)]">
              <Image
                src="/brand/ncs-logo-basic.png"
                alt="Next Challenge School CI"
                fill
                priority
                sizes="(min-width: 1536px) 760px, 620px"
                className="object-contain p-5"
              />
            </div>
            <p className="brand-display mb-5 text-xs font-black uppercase tracking-[0.28em] text-cyan-200">
              Secure school workspace
            </p>
            <h1 className="max-w-4xl text-[clamp(2rem,4.4vw,5.25rem)] font-black leading-[1.08] tracking-normal">
              AI와 인간이 공존하는
              <br />
              유일한 학교 운영 허브
            </h1>
            <p className="mt-5 max-w-2xl text-[15px] leading-7 text-white/68 2xl:text-base">
              수업, 프로젝트, 글로벌 일정, 내부 운영 신호를 한 화면에서
              확인하는 넥스트챌린지스쿨 전용 워크스페이스입니다.
            </p>
          </div>
          <div className="relative z-10 grid max-w-3xl grid-cols-3 gap-2 2xl:gap-3">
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
        <div className="grid-field-light flex h-dvh min-h-0 items-center justify-center overflow-y-auto px-5 py-6 md:px-10 2xl:px-16">
          <div className="w-full max-w-[520px] 2xl:max-w-[580px]">
            <div className="mb-7 flex items-center justify-between gap-4">
              <BrandMark compact />
              <div className="brand-display text-right text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">
                Private
                <br />
                Session
              </div>
            </div>
            <div className="border border-zinc-200 bg-white p-6 shadow-[0_24px_70px_rgba(18,22,33,0.08)] md:p-7 2xl:p-9">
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
              <div className="mt-5 border-t border-zinc-100 pt-4 text-center text-sm text-zinc-500">
                접근 이메일을 등록하지 않았나요?{" "}
                <Link
                  href="/signup"
                  className="font-bold text-zinc-950 underline underline-offset-4"
                >
                  회원가입
                </Link>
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
