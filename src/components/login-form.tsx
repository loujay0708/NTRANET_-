"use client";

import { useActionState, useState } from "react";
import { ArrowRight, GraduationCap, LockKeyhole, UserRound } from "lucide-react";
import { loginAction, type LoginState } from "@/app/login/actions";

const initialState: LoginState = {};
type LoginAudience = "student" | "teacher";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, initialState);
  const [audience, setAudience] = useState<LoginAudience>("student");

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="loginAudience" value={audience} />
      <div className="grid grid-cols-2 gap-2">
        {[
          {
            id: "student",
            label: "학생 로그인",
            description: "과제, 자료, 일정 확인",
            icon: GraduationCap,
          },
          {
            id: "teacher",
            label: "교사 로그인",
            description: "공지 작성, 일정 운영",
            icon: UserRound,
          },
        ].map((item) => {
          const Icon = item.icon;
          const selected = audience === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setAudience(item.id as LoginAudience)}
              className={`border p-3 text-left transition ${
                selected
                  ? "border-zinc-950 bg-zinc-950 text-white"
                  : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-950"
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-black">
                <Icon size={16} />
                {item.label}
              </div>
              <div className={`mt-1 text-[11px] font-semibold ${selected ? "text-white/62" : "text-zinc-500"}`}>
                {item.description}
              </div>
            </button>
          );
        })}
      </div>

      <a
        href={`/api/auth/google/start?audience=${audience}`}
        className="flex h-12 w-full items-center justify-center gap-2 border border-zinc-300 bg-white px-5 text-sm font-black text-zinc-800 transition hover:border-zinc-950 hover:bg-zinc-50"
      >
        Google 계정으로 로그인
        <ArrowRight size={17} />
      </a>

      <div className="relative py-1 text-center text-xs font-bold text-zinc-400">
        <span className="bg-white px-3">또는 테스트 계정</span>
      </div>

      <label className="block">
        <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
          이메일
        </span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className="h-12 w-full border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-950 outline-none transition focus:border-zinc-950"
          placeholder={audience === "teacher" ? "teacher@ntranet.local" : "student@ntranet.local"}
        />
      </label>
      <label className="block">
        <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
          접근키
        </span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-12 w-full border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-950 outline-none transition focus:border-zinc-950"
          placeholder={audience === "teacher" ? "teacher2026" : "ntranet2026"}
        />
      </label>
      <div className="border border-zinc-200 bg-zinc-50 p-3 text-xs leading-5 text-zinc-500">
        학생 테스트: <b>student@ntranet.local</b> / <b>ntranet2026</b>
        <br />
        교사 테스트: <b>teacher@ntranet.local</b> / <b>teacher2026</b>
      </div>
      {state.error ? (
        <div className="border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {state.error}
        </div>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="brand-display flex h-12 w-full items-center justify-center gap-2 bg-zinc-950 px-5 text-xs font-black uppercase tracking-[0.16em] text-white transition hover:bg-zinc-800 disabled:cursor-wait disabled:bg-zinc-500"
      >
        <LockKeyhole size={17} />
        {pending ? "확인 중" : audience === "teacher" ? "교사용 화면으로 입장" : "학생용 화면으로 입장"}
        <ArrowRight size={17} />
      </button>
    </form>
  );
}
