import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/brand-mark";
import { LoginForm } from "@/components/login-form";
import { getSession } from "@/lib/session";
import { configuredUsersCount } from "@/lib/users";

function googleErrorMessage(error: string | undefined) {
  if (!error) {
    return null;
  }

  const isLocal = process.env.NODE_ENV !== "production";

  if (error === "google-not-configured" && isLocal) {
    return "로컬 Google OAuth 환경변수가 비어 있습니다. .env.local의 GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI를 Google Cloud Console 값으로 다시 채워주세요.";
  }

  if (error === "google-token" && isLocal) {
    return "Google 토큰 교환에 실패했습니다. .env.local의 GOOGLE_REDIRECT_URI가 Google Cloud Console의 허용된 리디렉션 URI와 완전히 같은지 확인하세요.";
  }

  if (error === "google-denied") {
    return "승인된 NTRANET 계정 이메일만 Google 로그인으로 접근할 수 있습니다.";
  }

  if (error === "teacher-required") {
    return "교사용 화면은 교사 또는 대표 권한이 있는 계정만 들어갈 수 있습니다.";
  }

  if (error === "archive-gate") {
    return "아카이브 접근은 별도 인증이 필요합니다. 다시 로그인한 뒤 승인된 진입 절차를 사용하세요.";
  }

  if (error === "admin-required") {
    return "대표 관리자 권한이 필요한 화면입니다. admin 계정으로 다시 인증하세요.";
  }

  if (error.startsWith("google")) {
    return "Google 로그인을 사용할 수 없습니다. 관리자에게 OAuth 설정 확인을 요청하세요.";
  }

  return null;
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const session = await getSession();
  const stayOnLogin =
    params.error === "archive-gate" || params.error === "admin-required";

  if (session && !stayOnLogin) {
    redirect("/");
  }

  const googleError = googleErrorMessage(params.error);
  const userCount = configuredUsersCount();

  return (
    <main className="h-dvh overflow-hidden bg-[#f4f6fa] text-zinc-950">
      <section className="grid h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(460px,0.95fr)] 2xl:grid-cols-[minmax(0,1.15fr)_minmax(560px,0.85fr)]">
        <div className="relative hidden min-h-0 flex-col justify-between overflow-hidden bg-zinc-950 p-8 text-white lg:flex xl:p-12 2xl:p-16">
          <div className="absolute inset-0 grid-field opacity-70" />
          <div className="brand-gradient absolute left-0 top-0 h-1 w-full" />
          <header className="relative z-10 flex items-center justify-between">
            <BrandMark dark />
            <div className="brand-display border border-white/20 px-3 py-1 text-[11px] font-black uppercase tracking-[0.18em] text-white/70">
              Intranet
            </div>
          </header>
          <div className="relative z-10">
            <div className="relative mb-8 h-[min(34vh,360px)] max-w-[760px] border border-white/12 bg-white/[0.035] p-5 backdrop-blur">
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
              학교 운영과 학습 흐름을
              <br />
              한 화면에서 정리합니다
            </h1>
            <p className="mt-5 max-w-2xl text-[15px] leading-7 text-white/68">
              수업, 프로젝트, 일정, 자료, 교사용 운영을 역할별 권한에 맞춰 제공하는 넥스트챌린지스쿨 인트라넷입니다.
            </p>
          </div>
          <div className="relative z-10 grid max-w-3xl grid-cols-3 gap-2">
            {["TECH", "GLOBAL", "STARTUP"].map((item) => (
              <div key={item} className="border border-white/12 bg-white/[0.035] p-4 backdrop-blur">
                <div className="brand-gradient mb-5 h-1.5 w-12" />
                <div className="brand-display text-[11px] font-black uppercase tracking-[0.2em]">{item}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="grid-field-light flex h-dvh min-h-0 items-center justify-center overflow-y-auto px-5 py-6 md:px-10 2xl:px-16">
          <div className="w-full max-w-[540px]">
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
              <h2 className="mt-3 text-3xl font-black tracking-normal">NTRANET 접근</h2>
              <p className="mt-3 text-sm leading-6 text-zinc-600">
                등록 사용자 {userCount}명 기준으로 학생/교사 화면을 분리합니다.
              </p>
              {googleError ? (
                <div className="mt-5 border border-rose-200 bg-rose-50 px-4 py-3 text-sm leading-6 text-rose-700">
                  {googleError}
                </div>
              ) : null}
              <div className="mt-6">
                <LoginForm />
              </div>
              <div className="mt-5 border-t border-zinc-100 pt-4 text-center text-sm text-zinc-500">
                접근 이메일을 등록하지 않았나요?{" "}
                <Link href="/signup" className="font-bold text-zinc-950 underline underline-offset-4">
                  회원가입
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
