"use client";

import { useActionState } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";
import { loginAction, type LoginState } from "@/app/login/actions";

const initialState: LoginState = {};

export function LoginForm() {
  const [state, formAction, pending] = useActionState(
    loginAction,
    initialState,
  );

  return (
    <form action={formAction} className="space-y-4">
      <label className="block">
        <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
          Account
        </span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          className="h-12 w-full border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-950 outline-none transition focus:border-zinc-950"
          placeholder="name@ntranet.local"
        />
      </label>
      <label className="block">
        <span className="mb-2 block text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500">
          Access key
        </span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-12 w-full border border-zinc-300 bg-white px-4 text-sm font-medium text-zinc-950 outline-none transition focus:border-zinc-950"
          placeholder="security phrase"
        />
      </label>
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
        {pending ? "Verifying" : "Enter NTRANET"}
        <ArrowRight size={17} />
      </button>
    </form>
  );
}
