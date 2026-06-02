"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

type RepresentativeConsoleTriggerProps = {
  enabled: boolean;
};

export function RepresentativeConsoleTrigger({
  enabled,
}: RepresentativeConsoleTriggerProps) {
  const router = useRouter();
  const [clicks, setClicks] = useState(0);
  const isArmed = useMemo(() => enabled && clicks > 0, [clicks, enabled]);

  useEffect(() => {
    if (!isArmed) {
      return;
    }

    const timer = window.setTimeout(() => setClicks(0), 1800);
    return () => window.clearTimeout(timer);
  }, [isArmed]);

  if (!enabled) {
    return (
      <div className="mt-1 text-sm font-black uppercase tracking-[0.16em]">
        Verified
      </div>
    );
  }

  return (
    <button
      type="button"
      aria-label="세션 상태 확인"
      title="세션 상태 확인"
      onClick={() => {
        const next = clicks + 1;
        setClicks(next);

        if (next >= 4) {
          router.push("/admin/representative");
        }
      }}
      className="mt-1 text-sm font-black uppercase tracking-[0.16em] outline-none transition hover:text-cyan-200"
    >
      Verified
    </button>
  );
}
