"use client";

import { useEffect, useRef } from "react";

type ActivityHeartbeatProps = {
  page: string;
};

type ClientLocation = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  capturedAt: string;
};

export function ActivityHeartbeat({ page }: ActivityHeartbeatProps) {
  const locationRef = useRef<ClientLocation | null>(null);

  useEffect(() => {
    if (!("geolocation" in navigator) || !("permissions" in navigator)) {
      return;
    }

    let cancelled = false;
    let watchId: number | null = null;
    let permissionStatus: PermissionStatus | null = null;

    function stopWatch() {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
      }
    }

    function startWatch() {
      stopWatch();
      watchId = navigator.geolocation.watchPosition(
        (position) => {
          locationRef.current = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: Number.isFinite(position.coords.accuracy)
              ? position.coords.accuracy
              : null,
            capturedAt: new Date(position.timestamp).toISOString(),
          };
        },
        () => {
          locationRef.current = null;
        },
        {
          enableHighAccuracy: true,
          maximumAge: 30_000,
          timeout: 8_000,
        },
      );
    }

    void navigator.permissions
      .query({ name: "geolocation" as PermissionName })
      .then((status) => {
        if (cancelled) {
          return;
        }

        permissionStatus = status;

        if (status.state === "granted") {
          startWatch();
        }

        status.onchange = () => {
          if (cancelled) {
            return;
          }

          if (status.state === "granted") {
            startWatch();
            return;
          }

          stopWatch();
          locationRef.current = null;
        };
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
      if (permissionStatus) {
        permissionStatus.onchange = null;
      }
      stopWatch();
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function ping() {
      if (cancelled) {
        return;
      }

      await fetch("/api/activity", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          page,
          clientLocation: locationRef.current,
        }),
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
