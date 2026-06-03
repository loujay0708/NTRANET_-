"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import maplibregl, { type StyleSpecification } from "maplibre-gl";
import { MapPin, Radar, RefreshCw } from "lucide-react";

type AuditLocationPoint = {
  id: string;
  userKey?: string;
  name: string;
  email: string;
  eventType: string;
  ipAddress: string;
  locationLabel: string;
  latitude: string | null;
  longitude: string | null;
  createdAt: string;
  page?: string;
};

type VisitorStatus = "active" | "idle" | "offline";

type ParsedPoint = AuditLocationPoint & {
  lat: number;
  lng: number;
  status: VisitorStatus;
};

type AuditLocationMapProps = {
  points: AuditLocationPoint[];
};

const seoulCenter: [number, number] = [126.978, 37.5665];
const osmStyle: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      attribution: "(c) OpenStreetMap contributors",
    },
  },
  layers: [
    {
      id: "osm",
      type: "raster",
      source: "osm",
    },
  ],
};

function parsePoint(point: AuditLocationPoint) {
  const lat = Number(point.latitude);
  const lng = Number(point.longitude);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  if (
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180 ||
    (lat === 0 && lng === 0) ||
    point.locationLabel.toLowerCase().includes("unavailable")
  ) {
    return null;
  }

  return { ...point, lat, lng };
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

function minutesAgo(value: string) {
  return Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 60_000));
}

function visitorStatus(value: string): VisitorStatus {
  const minutes = minutesAgo(value);

  if (minutes <= 2) {
    return "active";
  }

  if (minutes <= 15) {
    return "idle";
  }

  return "offline";
}

function statusLabel(status: VisitorStatus) {
  return status;
}

function statusBadgeClassName(status: VisitorStatus) {
  if (status === "active") {
    return "bg-emerald-100 text-emerald-700";
  }

  if (status === "idle") {
    return "bg-amber-100 text-amber-700";
  }

  return "bg-zinc-100 text-zinc-500";
}

function markerStatusClassNames(status: VisitorStatus) {
  if (status === "active") {
    return {
      border: "border-emerald-500",
      dot: "bg-emerald-500 ring-emerald-200 animate-pulse",
    };
  }

  if (status === "idle") {
    return {
      border: "border-amber-400",
      dot: "bg-amber-400 ring-amber-100",
    };
  }

  return {
    border: "border-zinc-950",
    dot: "bg-zinc-400 ring-zinc-100",
  };
}

function visitorKey(point: AuditLocationPoint) {
  if (point.userKey) {
    return point.userKey;
  }

  if (point.email && point.email !== "no session") {
    return point.email.trim().toLowerCase();
  }

  if (point.name && point.name !== "Unknown") {
    return point.name.trim().toLowerCase();
  }

  return point.ipAddress;
}

function latestPointByVisitor(points: AuditLocationPoint[]) {
  const latest = new Map<string, AuditLocationPoint>();

  for (const point of points) {
    const key = visitorKey(point);
    const previous = latest.get(key);

    if (
      !previous ||
      new Date(point.createdAt).getTime() >= new Date(previous.createdAt).getTime()
    ) {
      latest.set(key, point);
    }
  }

  return [...latest.values()].toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function labelFor(point: AuditLocationPoint) {
  return point.name && point.name !== "Unknown" ? point.name : "Unknown";
}

function createMarkerElement(point: ParsedPoint) {
  const statusClasses = markerStatusClassNames(point.status);
  const marker = document.createElement("button");
  marker.type = "button";
  marker.className = `group flex translate-y-[-4px] items-center gap-2 rounded-full border ${statusClasses.border} bg-white/95 px-2.5 py-1.5 text-xs font-black text-zinc-950 shadow-[0_10px_24px_rgba(8,9,13,0.22)] transition hover:bg-zinc-950 hover:text-white`;
  marker.setAttribute(
    "aria-label",
    `${labelFor(point)} 접속 위치, ${statusLabel(point.status)}`,
  );

  const dot = document.createElement("span");
  dot.className = `block h-2.5 w-2.5 rounded-full ring-2 ${statusClasses.dot}`;

  const label = document.createElement("span");
  label.className = "max-w-28 truncate";
  label.textContent = labelFor(point);

  const status = document.createElement("span");
  status.className =
    "rounded-full bg-zinc-100 px-1.5 py-0.5 text-[9px] uppercase tracking-[0.08em] text-zinc-600 group-hover:bg-white/10 group-hover:text-white/70";
  status.textContent = statusLabel(point.status);

  marker.append(dot, label, status);
  return marker;
}

function createPopupNode(point: ParsedPoint) {
  const wrapper = document.createElement("div");
  wrapper.className = "min-w-[220px] max-w-[280px] text-sm text-zinc-800";

  const title = document.createElement("div");
  title.className = "text-base font-black text-zinc-950";
  title.textContent = labelFor(point);

  const email = document.createElement("div");
  email.className = "mt-0.5 truncate text-xs text-zinc-500";
  email.textContent = point.email;

  const meta = document.createElement("dl");
  meta.className = "mt-3 space-y-2";

  const rows = [
    ["Status", statusLabel(point.status)],
    ["Page", point.page ?? "-"],
    ["Event", point.eventType],
    ["IP", point.ipAddress],
    ["Location", point.locationLabel],
    ["Coordinates", `${point.lat.toFixed(5)}, ${point.lng.toFixed(5)}`],
    ["Last seen", formatDate(point.createdAt)],
  ];

  for (const [term, detail] of rows) {
    const row = document.createElement("div");
    const dt = document.createElement("dt");
    const dd = document.createElement("dd");

    dt.className = "text-[10px] font-black uppercase tracking-[0.12em] text-zinc-500";
    dd.className = "mt-0.5 break-words font-semibold text-zinc-800";
    dt.textContent = term;
    dd.textContent = detail;
    row.append(dt, dd);
    meta.append(row);
  }

  wrapper.append(title, email, meta);
  return wrapper;
}

export function AuditLocationMap({ points }: AuditLocationMapProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [selectedPointId, setSelectedPointId] = useState("");
  const [refreshing, startRefresh] = useTransition();
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<InstanceType<typeof maplibregl.Map> | null>(null);
  const markersRef = useRef<InstanceType<typeof maplibregl.Marker>[]>([]);
  const latestPoints = useMemo(() => latestPointByVisitor(points), [points]);
  const parsedPoints = useMemo(
    () =>
      latestPoints
        .map(parsePoint)
        .filter((point): point is NonNullable<ReturnType<typeof parsePoint>> =>
          Boolean(point),
        )
        .map((point) => ({
          ...point,
          status: visitorStatus(point.createdAt),
        })),
    [latestPoints],
  );
  const missingPoints = useMemo(
    () => latestPoints.filter((point) => !parsePoint(point)),
    [latestPoints],
  );
  const selectedPoint =
    parsedPoints.find((point) => point.id === selectedPointId) ??
    parsedPoints[0] ??
    null;

  function refreshMapData() {
    startRefresh(() => {
      router.refresh();
      window.setTimeout(() => mapRef.current?.resize(), 120);
    });
  }

  useEffect(() => {
    if (!open || !mapContainerRef.current || mapRef.current) {
      return;
    }

    const firstPoint = parsedPoints[0];
    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      style: osmStyle,
      center: firstPoint ? [firstPoint.lng, firstPoint.lat] : seoulCenter,
      zoom: firstPoint ? 12 : 7,
      minZoom: 5,
      maxZoom: 18,
      attributionControl: false,
    });

    map.addControl(
      new maplibregl.NavigationControl({ visualizePitch: true }),
      "top-right",
    );
    map.addControl(new maplibregl.FullscreenControl(), "top-right");
    map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");
    map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-right");
    mapRef.current = map;

    return () => {
      markersRef.current.forEach((marker) => marker.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, [open, parsedPoints]);

  useEffect(() => {
    const map = mapRef.current;

    if (!open || !map) {
      return;
    }

    markersRef.current.forEach((marker) => marker.remove());
    markersRef.current = parsedPoints.map((point) => {
      const marker = new maplibregl.Marker({
        anchor: "bottom",
        element: createMarkerElement(point),
      })
        .setLngLat([point.lng, point.lat])
        .setPopup(
          new maplibregl.Popup({
            closeButton: true,
            closeOnClick: false,
            maxWidth: "320px",
            offset: 18,
          }).setDOMContent(createPopupNode(point)),
        )
        .addTo(map);

      marker.getElement().addEventListener("click", () => {
        setSelectedPointId(point.id);
      });

      return marker;
    });

    if (parsedPoints.length === 1) {
      map.easeTo({
        center: [parsedPoints[0].lng, parsedPoints[0].lat],
        zoom: Math.max(map.getZoom(), 13),
        duration: 500,
      });
    }

    if (parsedPoints.length > 1) {
      const bounds = parsedPoints.reduce(
        (nextBounds, point) => nextBounds.extend([point.lng, point.lat]),
        new maplibregl.LngLatBounds(
          [parsedPoints[0].lng, parsedPoints[0].lat],
          [parsedPoints[0].lng, parsedPoints[0].lat],
        ),
      );

      map.fitBounds(bounds, {
        duration: 600,
        maxZoom: 14,
        padding: 48,
      });
    }

    map.resize();
  }, [open, parsedPoints]);

  useEffect(() => {
    const map = mapRef.current;

    if (!open || !map || !selectedPoint) {
      return;
    }

    map.flyTo({
      center: [selectedPoint.lng, selectedPoint.lat],
      zoom: Math.max(map.getZoom(), 13),
      duration: 500,
    });
  }, [open, selectedPoint]);

  return (
    <section className="mx-auto mb-6 w-full max-w-[1920px] border border-zinc-200 bg-white shadow-sm">
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 p-5 md:flex-row md:items-center md:p-6">
        <div>
          <p className="brand-display text-xs font-black uppercase tracking-[0.24em] text-zinc-500">
            Location Trace
          </p>
          <h2 className="mt-2 text-2xl font-black">접속자 위치 지도</h2>
          <p className="mt-2 text-sm leading-6 text-zinc-500">
            사용자별 마지막 접속 위치만 표시합니다. 최근 접속자는 초록색 active 상태로 표시됩니다.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={refreshMapData}
            disabled={refreshing}
            className="brand-display flex h-11 items-center justify-center gap-2 border border-zinc-300 bg-white px-4 text-xs font-black uppercase tracking-[0.14em] text-zinc-700 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw size={16} className={refreshing ? "animate-spin" : ""} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="brand-display flex h-11 items-center justify-center gap-2 bg-zinc-950 px-4 text-xs font-black uppercase tracking-[0.14em] text-white transition hover:bg-zinc-800"
          >
            <Radar size={16} />
            {open ? "지도 닫기" : "지도 열기"}
          </button>
        </div>
      </div>

      {open ? (
        <div className="grid gap-0 xl:grid-cols-[minmax(0,1.35fr)_minmax(340px,0.65fr)]">
          <div className="relative h-[320px] overflow-hidden bg-[#edf1f7] md:h-[360px] xl:h-[420px]">
            <div ref={mapContainerRef} className="h-full w-full" />
            {!parsedPoints.length ? (
              <div className="pointer-events-none absolute inset-x-4 top-1/2 mx-auto max-w-md -translate-y-1/2 border border-white/80 bg-white/90 p-5 text-center text-sm font-semibold text-zinc-600 shadow-[0_18px_50px_rgba(18,22,33,0.14)] backdrop-blur">
                좌표가 포함된 접속 기록이 아직 없습니다.
              </div>
            ) : null}
            <div className="pointer-events-none absolute left-4 top-4 border border-white/70 bg-white/90 px-3 py-2 text-xs font-black text-zinc-700 shadow-sm">
              최신 위치 {parsedPoints.length}명 · 좌표 없음 {missingPoints.length}명
            </div>
          </div>
          <aside className="border-t border-zinc-200 bg-[#fbfcfe] p-5 xl:max-h-[420px] xl:overflow-auto xl:border-l xl:border-t-0 thin-scrollbar">
            {selectedPoint ? (
              <div className="border border-zinc-200 bg-white p-4">
                <div className="flex items-start gap-3">
                  <div className="brand-gradient flex h-10 w-10 shrink-0 items-center justify-center text-zinc-950">
                    <MapPin size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-lg font-black">
                      {labelFor(selectedPoint)}
                    </div>
                    <div className="truncate text-xs text-zinc-500">
                      {selectedPoint.email}
                    </div>
                    <span
                      className={`mt-2 inline-flex rounded-full px-2 py-1 text-[10px] font-black uppercase tracking-[0.12em] ${statusBadgeClassName(selectedPoint.status)}`}
                    >
                      {statusLabel(selectedPoint.status)}
                    </span>
                  </div>
                </div>
                <dl className="mt-4 space-y-3 text-sm">
                  <div>
                    <dt className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
                      Page
                    </dt>
                    <dd className="mt-1 font-semibold">{selectedPoint.page ?? "-"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
                      Event
                    </dt>
                    <dd className="mt-1 font-semibold">{selectedPoint.eventType}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
                      Location
                    </dt>
                    <dd className="mt-1 leading-6">{selectedPoint.locationLabel}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
                      Coordinates
                    </dt>
                    <dd className="mt-1 font-mono text-xs">
                      {selectedPoint.lat.toFixed(5)}, {selectedPoint.lng.toFixed(5)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
                      IP / Last seen
                    </dt>
                    <dd className="mt-1 font-mono text-xs">{selectedPoint.ipAddress}</dd>
                    <dd className="mt-1 text-xs text-zinc-500">
                      {formatDate(selectedPoint.createdAt)}
                    </dd>
                  </div>
                </dl>
                <a
                  href={`https://www.openstreetmap.org/?mlat=${selectedPoint.lat}&mlon=${selectedPoint.lng}#map=15/${selectedPoint.lat}/${selectedPoint.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-4 flex h-10 items-center justify-center border border-zinc-300 text-xs font-black uppercase tracking-[0.14em] transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
                >
                  OpenStreetMap
                </a>
              </div>
            ) : null}

            <div className="mt-4 max-h-64 space-y-2 overflow-auto thin-scrollbar">
              {parsedPoints.map((point) => (
                <button
                  key={point.id}
                  type="button"
                  onClick={() => setSelectedPointId(point.id)}
                  className={`w-full border p-3 text-left transition ${
                    point.id === selectedPoint?.id
                      ? "border-zinc-950 bg-zinc-950 text-white"
                      : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-950"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="truncate font-bold">{labelFor(point)}</div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.12em] ${
                        point.id === selectedPoint?.id
                          ? "bg-white/10 text-white/70"
                          : statusBadgeClassName(point.status)
                      }`}
                    >
                      {statusLabel(point.status)}
                    </span>
                  </div>
                  <div className="mt-1 truncate text-xs opacity-70">
                    {point.locationLabel}
                  </div>
                </button>
              ))}
            </div>

            {missingPoints.length ? (
              <div className="mt-5 border border-dashed border-zinc-300 bg-white p-4">
                <div className="text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
                  좌표 없음
                </div>
                <div className="mt-3 max-h-44 space-y-2 overflow-auto thin-scrollbar">
                  {missingPoints.slice(0, 30).map((point) => (
                    <div key={point.id} className="text-xs leading-5 text-zinc-500">
                      <span className="font-bold text-zinc-700">{labelFor(point)}</span>
                      {" · "}
                      {point.ipAddress}
                      {" · "}
                      {formatDate(point.createdAt)}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </aside>
        </div>
      ) : null}
    </section>
  );
}
