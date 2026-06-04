"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";

type ActivityHeartbeatProps = {
  page: string;
  showLocationControl?: boolean;
};

type ClientLocation = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  capturedAt: string;
};

type LocationPermissionState = PermissionState | "unknown" | "unsupported";

function toClientLocation(position: GeolocationPosition): ClientLocation {
  return {
    latitude: position.coords.latitude,
    longitude: position.coords.longitude,
    accuracy: Number.isFinite(position.coords.accuracy)
      ? position.coords.accuracy
      : null,
    capturedAt: new Date(position.timestamp).toISOString(),
  };
}

export function ActivityHeartbeat({
  page,
  showLocationControl = true,
}: ActivityHeartbeatProps) {
  const [permissionState, setPermissionState] =
    useState<LocationPermissionState>(() =>
      typeof navigator !== "undefined" && "geolocation" in navigator
        ? "unknown"
        : "unsupported",
    );
  const [requestingLocation, setRequestingLocation] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const locationRef = useRef<ClientLocation | null>(null);
  const pageRef = useRef(page);
  const watchIdRef = useRef<number | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setHydrated(true), 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    pageRef.current = page;
  }, [page]);

  const stopWatch = useCallback(() => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const postActivity = useCallback(async (clientLocation = locationRef.current) => {
    await fetch("/api/activity", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        page: pageRef.current,
        clientLocation,
      }),
    }).catch(() => undefined);
  }, []);

  const startWatch = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setPermissionState("unsupported");
      return;
    }

    stopWatch();
    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const nextLocation = toClientLocation(position);
        locationRef.current = nextLocation;
        void postActivity(nextLocation);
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
  }, [postActivity, stopWatch]);

  useEffect(() => {
    if (!("geolocation" in navigator)) {
      return;
    }

    if (!("permissions" in navigator)) {
      const timer = window.setTimeout(() => setPermissionState("prompt"), 0);
      return () => window.clearTimeout(timer);
    }

    let cancelled = false;
    let permissionStatus: PermissionStatus | null = null;

    void navigator.permissions
      .query({ name: "geolocation" as PermissionName })
      .then((status) => {
        if (cancelled) {
          return;
        }

        permissionStatus = status;
        setPermissionState(status.state);

        if (status.state === "granted") {
          startWatch();
        }

        status.onchange = () => {
          if (cancelled) {
            return;
          }

          setPermissionState(status.state);

          if (status.state === "granted") {
            startWatch();
            return;
          }

          stopWatch();
          locationRef.current = null;
        };
      })
      .catch(() => setPermissionState("prompt"));

    return () => {
      cancelled = true;
      if (permissionStatus) {
        permissionStatus.onchange = null;
      }
      stopWatch();
    };
  }, [startWatch, stopWatch]);

  useEffect(() => {
    let cancelled = false;

    async function ping() {
      if (cancelled) {
        return;
      }

      await postActivity();
    }

    void ping();
    const timer = window.setInterval(() => {
      void ping();
    }, 25_000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [page, postActivity]);

  const requestPreciseLocation = useCallback(() => {
    if (!("geolocation" in navigator)) {
      setPermissionState("unsupported");
      return;
    }

    setRequestingLocation(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextLocation = toClientLocation(position);
        locationRef.current = nextLocation;
        setPermissionState("granted");
        setRequestingLocation(false);
        void postActivity(nextLocation);
        startWatch();
      },
      (error) => {
        setPermissionState(error.code === error.PERMISSION_DENIED ? "denied" : "prompt");
        setRequestingLocation(false);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 30_000,
        timeout: 10_000,
      },
    );
  }, [postActivity, startWatch]);

  const canRequestLocation =
    hydrated &&
    showLocationControl &&
    (permissionState === "prompt" || permissionState === "unknown");

  if (!canRequestLocation) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={requestPreciseLocation}
      disabled={requestingLocation}
      className="fixed bottom-24 right-4 z-30 inline-flex h-10 w-10 items-center justify-center gap-2 border border-zinc-300 bg-white/92 px-0 text-[11px] font-black text-zinc-700 shadow-[0_14px_40px_rgba(18,22,33,0.16)] backdrop-blur transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white disabled:cursor-wait disabled:opacity-65 md:bottom-4 md:right-6 md:w-auto md:px-3"
      aria-label="GPS 위치 동기화 허용"
      title="GPS 권한을 허용하면 감사 지도에 IP보다 정확한 좌표가 표시됩니다."
    >
      <MapPin size={14} />
      <span className="hidden md:inline">
        {requestingLocation ? "동기화 중" : "GPS 동기화"}
      </span>
    </button>
  );
}
