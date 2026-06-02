import Image from "next/image";
import { redirect } from "next/navigation";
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
    <main className="min-h-screen bg-[#f5f7fb] text-zinc-950">
      <section className="grid min-h-screen lg:grid-cols-[1.1fr_0.9fr]">
        <div className="relative flex min-h-[420px] flex-col justify-between overflow-hidden bg-zinc-950 p-8 text-white md:p-12">
          <div className="absolute inset-0 grid-field opacity-35" />
          <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-zinc-950 to-transparent" />
          <header className="relative z-10 flex items-center justify-between">
            <div className="text-sm font-black uppercase tracking-[0.22em]">
              NEXT CHALLENGE SCHOOL
            </div>
            <div className="border border-white/25 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-white/75">
              Intranet
            </div>
          </header>
          <div className="relative z-10 max-w-3xl">
            <p className="mb-6 text-sm font-semibold uppercase tracking-[0.28em] text-cyan-200">
              Entrepreneurial inspiration
            </p>
            <h1 className="max-w-2xl text-5xl font-black uppercase leading-[0.95] tracking-normal md:text-7xl">
              AI와 인간이 공존하는 운영 허브
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-white/72">
              수업, 프로젝트, 글로벌 일정, 내부 운영 신호를 한 화면에서
              확인하는 넥스트챌린지스쿨 전용 워크스페이스입니다.
            </p>
          </div>
          <div className="relative z-10 grid max-w-xl grid-cols-3 gap-3">
            {["TECH", "GLOBAL", "STARTUP"].map((item, index) => (
              <div
                key={item}
                className="border border-white/15 bg-white/5 p-4 backdrop-blur"
              >
                <div
                  className="mb-5 h-2 w-12"
                  style={{
                    background:
                      index === 0
                        ? "#61d8f2"
                        : index === 1
                          ? "#b79ce7"
                          : "#df66ad",
                  }}
                />
                <div className="text-xs font-black uppercase tracking-[0.2em]">
                  {item}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="flex items-center justify-center px-6 py-12">
          <div className="w-full max-w-md">
            <Image
              src="https://cdn.imweb.me/thumbnail/20260128/d36310df00c5f.png"
              alt="Innovative School Summit visual identity"
              width={901}
              height={525}
              priority
              className="mb-8 h-32 w-full object-cover"
            />
            <div className="border border-zinc-200 bg-white p-6 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-zinc-500">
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
          </div>
        </div>
      </section>
    </main>
  );
}
