"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

export function EasterEggTrigger() {
  const router = useRouter();
  const [clicks, setClicks] = useState(0);
  const [isOpening, setIsOpening] = useState(false);
  const pulse = useMemo(() => clicks > 0 && clicks < 5, [clicks]);

  useEffect(() => {
    if (!isOpening) {
      return;
    }

    document.body.classList.add("ntranet-glitching");
    const routeTimer = window.setTimeout(() => {
      router.push("/archive");
    }, 1450);

    return () => {
      window.clearTimeout(routeTimer);
      document.body.classList.remove("ntranet-glitching");
    };
  }, [isOpening, router]);

  return (
    <>
      <button
        type="button"
        aria-label="시스템 동기화 상태 확인"
        title="시스템 동기화 상태 확인"
        disabled={isOpening}
        onClick={() => {
          if (isOpening) {
            return;
          }

          const next = clicks + 1;
          setClicks(next);

          if (next >= 5) {
            setIsOpening(true);
          }
        }}
        className="group relative flex h-8 w-8 items-center justify-center disabled:cursor-wait"
      >
        <span
          className={`absolute h-5 w-5 border border-emerald-300/50 ${
            pulse ? "animate-ping" : ""
          }`}
        />
        <span
          className={`h-2.5 w-2.5 transition ${
            isOpening
              ? "bg-fuchsia-400 shadow-[0_0_18px_rgba(214,88,159,0.9)]"
              : "bg-emerald-400 group-hover:bg-cyan-300"
          }`}
        />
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
              정상 운영 화면을 재보정하는 중입니다.
              <br />
              봉인된 문서 작업공간으로 전환합니다.
            </div>
            <div className="ntranet-glitch-meter">
              <span />
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
