"use client";

import { useEffect, useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { useRouter } from "next/navigation";

const defaultClickCount = 5;

type EasterEggTriggerProps = {
  ariaLabel?: string;
  title?: string;
  className?: string;
  children?: ReactNode;
  clickCount?: number;
};

export function EasterEggTrigger({
  ariaLabel = "시스템 동기화 상태 확인",
  title = "시스템 동기화 상태 확인",
  className,
  children,
  clickCount = defaultClickCount,
}: EasterEggTriggerProps) {
  const router = useRouter();
  const [clicks, setClicks] = useState(0);
  const [isOpening, setIsOpening] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [passphrase, setPassphrase] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const pulse = useMemo(() => clicks > 0 && clicks < clickCount, [clickCount, clicks]);

  useEffect(() => {
    if (!isOpening) {
      return;
    }

    document.body.classList.add("ntranet-glitching");
    const gateTimer = window.setTimeout(() => {
      document.body.classList.remove("ntranet-glitching");
      setIsOpening(false);
      setGateOpen(true);
    }, 2600);

    return () => {
      window.clearTimeout(gateTimer);
      document.body.classList.remove("ntranet-glitching");
    };
  }, [isOpening]);

  function resetGate() {
    setGateOpen(false);
    setPassphrase("");
    setError("");
    setClicks(0);
  }

  async function submitGate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    const response = await fetch("/api/archive/gate", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ passphrase }),
    }).catch(() => null);

    setSubmitting(false);

    if (!response?.ok) {
      setError(
        response?.status === 401
          ? "로그인이 필요합니다."
          : "암호가 일치하지 않습니다.",
      );
      return;
    }

    window.sessionStorage.setItem("ntranet_archive_gate", "accepted");
    router.push("/archive");
  }

  return (
    <>
      <button
        type="button"
        aria-label={ariaLabel}
        title={title}
        disabled={isOpening}
        onClick={() => {
          if (isOpening) {
            return;
          }

          setClicks((current) => {
            const next = current + 1;

            if (next >= clickCount) {
              window.setTimeout(() => setIsOpening(true), 0);
            }

            return next;
          });
        }}
        className={
          className ??
          "group relative flex h-10 w-10 items-center justify-center disabled:cursor-wait"
        }
      >
        {children ?? (
          <>
            <span
              className={`absolute h-6 w-6 border border-emerald-300/50 ${
                pulse ? "animate-ping" : ""
              }`}
            />
            <span
              className={`h-3 w-3 transition ${
                isOpening
                  ? "bg-fuchsia-400 shadow-[0_0_18px_rgba(214,88,159,0.9)]"
                  : "bg-emerald-400 group-hover:bg-cyan-300"
              }`}
            />
          </>
        )}
      </button>

      {isOpening ? (
        <div
          className="ntranet-glitch-overlay"
          role="status"
          aria-live="polite"
          aria-label="대외비 아카이브 연결 중"
        >
          <div className="ntranet-glitch-noise" />
          <div className="ntranet-glitch-scanline" />
          <div className="ntranet-glitch-panel">
            <div className="brand-display ntranet-glitch-kicker">
              SYSTEM SYNC INTERRUPTED
            </div>
            <div className="ntranet-glitch-title" data-text="ARCHIVE CHANNEL">
              ARCHIVE CHANNEL
            </div>
            <div className="ntranet-glitch-copy">
              정상 운영 화면을 복구하는 중입니다.
              <br />
              별도 문서 작업공간으로 전환 준비 중...
            </div>
            <div className="ntranet-glitch-meter">
              <span />
            </div>
          </div>
        </div>
      ) : null}

      {gateOpen ? (
        <div className="ntranet-archive-gate" role="dialog" aria-modal="true">
          <form className="ntranet-archive-gate-panel" onSubmit={submitGate}>
            <div className="brand-display text-[11px] font-black uppercase tracking-[0.24em] text-cyan-200">
              Channel verification
            </div>
            <h2 className="mt-3 text-2xl font-black text-white">
              아카이브 접근 암호
            </h2>
            <p className="mt-3 text-sm leading-6 text-white/62">
              이 창은 인트라넷 세션 안에서만 열립니다. 접근 암호를 입력하면 문서 작업공간으로 이동합니다.
            </p>
            <input
              value={passphrase}
              onChange={(event) => {
                setPassphrase(event.target.value);
                setError("");
              }}
              autoFocus
              type="password"
              disabled={submitting}
              className="mt-5 h-12 w-full border border-white/20 bg-white/10 px-4 text-sm font-bold text-white outline-none transition placeholder:text-white/35 focus:border-cyan-200"
              placeholder="암호 입력"
            />
            {error ? <div className="mt-3 text-sm font-bold text-rose-200">{error}</div> : null}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={resetGate}
                disabled={submitting}
                className="h-11 border border-white/20 text-sm font-black text-white/70 transition hover:bg-white/10 hover:text-white"
              >
                취소
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-11 bg-white text-sm font-black text-zinc-950 transition hover:bg-cyan-100 disabled:cursor-wait disabled:opacity-70"
              >
                {submitting ? "확인 중" : "확인"}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </>
  );
}
