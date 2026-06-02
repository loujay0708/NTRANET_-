"use client";

import { useEffect } from "react";

type ActivityHeartbeatProps = {
  page: string;
};

export function ActivityHeartbeat({ page }: ActivityHeartbeatProps) {
  useEffect(() => {
    let cancelled = false;

    async function ping() {
      if (cancelled) {
        return;
      }

      await fetch("/api/activity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ page }),
      }).catch(() => undefined);
    }

    void ping();
    const timer = window.setInterval(() => {
      void ping();
    }, 25_000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [page]);

  return null;
}
