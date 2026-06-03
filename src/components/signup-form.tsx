"use client";

import { useActionState } from "react";
import { ArrowRight, MailCheck, UserPlus } from "lucide-react";
import { signupAction, type SignupState } from "@/app/signup/actions";

const initialState: SignupState = {};

export function SignupForm() {
  const [state, formAction, pending] = useActionState(
    signupAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-4">
      <label className="block">
        <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
          이름
        </span>
        <input
          name="name"
          type="text"
          autoComplete="name"
          required
          className="h-12 w-full border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-950 outline-none transition focus:border-zinc-950"
          placeholder="이름 입력"
        />
      </label>
      <label className="block">
        <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
          Access email
        </span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className="h-12 w-full border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-950 outline-none transition focus:border-zinc-950"
          placeholder="name@example.com"
        />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
            Access key
          </span>
          <input
            name="password"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            className="h-12 w-full border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-950 outline-none transition focus:border-zinc-950"
            placeholder="8자 이상"
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
            Confirm
          </span>
          <input
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            className="h-12 w-full border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-950 outline-none transition focus:border-zinc-950"
            placeholder="다시 입력"
          />
        </label>
      </div>
      <label className="flex items-start gap-3 border border-zinc-200 bg-zinc-50 p-3 text-sm leading-6 text-zinc-700">
        <input
          name="primaryEmailConfirmed"
          type="checkbox"
          value="yes"
          required
          className="mt-1 h-4 w-4 shrink-0 accent-zinc-950"
        />
        <span>
          이 이메일이 당신의 대표 이메일이 맞습니까? 이 계정에는 하나의 접근
          이메일만 연결됩니다.
        </span>
      </label>
      {state.error ? (
        <div className="border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {state.error}
        </div>
      ) : null}
      {state.message ? (
        <div className="border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm leading-6 text-emerald-800">
          <MailCheck className="mr-2 inline" size={16} />
          {state.message}
          {state.verifyUrl ? (
            <a
              href={state.verifyUrl}
              className="mt-3 flex h-10 items-center justify-center bg-zinc-950 px-4 text-xs font-black uppercase tracking-[0.14em] text-white transition hover:bg-zinc-800"
            >
              인증 링크 열기
            </a>
          ) : null}
        </div>
      ) : null}
      <button
        type="submit"
        disabled={pending}
        className="brand-display flex h-12 w-full items-center justify-center gap-2 bg-zinc-950 px-5 text-xs font-black uppercase tracking-[0.16em] text-white transition hover:bg-zinc-800 disabled:cursor-wait disabled:bg-zinc-500"
      >
        <UserPlus size={17} />
        {pending ? "Sending mail" : "Create account"}
        <ArrowRight size={17} />
      </button>
    </form>
  );
}
