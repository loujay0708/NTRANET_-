"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";

export function EasterEggTrigger() {
  const router = useRouter();
  const [clicks, setClicks] = useState(0);
  const pulse = useMemo(() => clicks > 0 && clicks < 5, [clicks]);

  return (
    <button
      type="button"
      aria-label="시스템 동기화 상태 확인"
      title="시스템 동기화 상태 확인"
      onClick={() => {
        const next = clicks + 1;
        setClicks(next);

        if (next >= 5) {
          router.push("/archive");
        }
      }}
      className="group relative flex h-8 w-8 items-center justify-center"
    >
      <span
        className={`absolute h-5 w-5 border border-emerald-300/50 ${
          pulse ? "animate-ping" : ""
        }`}
      />
      <span className="h-2.5 w-2.5 bg-emerald-400 transition group-hover:bg-cyan-300" />
    </button>
  );
}
