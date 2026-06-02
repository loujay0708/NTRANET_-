"use client";

import { useEffect, useMemo, useState } from "react";
import { geoMercator, geoPath, type GeoProjection } from "d3-geo";
import { feature } from "topojson-client";
import { MapPin, Radar } from "lucide-react";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import type { GeometryCollection, Topology } from "topojson-specification";

type AuditLocationPoint = {
  id: string;
  name: string;
  email: string;
  eventType: string;
  ipAddress: string;
  locationLabel: string;
  latitude: string | null;
  longitude: string | null;
  createdAt: string;
};

type ParsedPoint = AuditLocationPoint & {
  lat: number;
  lng: number;
};

type ProvinceProperties = {
  name?: string;
  name_eng?: string;
  code?: string;
};

type ProvinceTopology = Topology<{
  skorea_provinces_2018_geo: GeometryCollection<ProvinceProperties>;
}>;

type AuditLocationMapProps = {
  points: AuditLocationPoint[];
};

const mapWidth = 760;
const mapHeight = 560;
const seoulFallbackProjection = geoMercator()
  .center([127.8, 36.25])
  .scale(5800)
  .translate([mapWidth / 2, mapHeight / 2]);

function parsePoint(point: AuditLocationPoint): ParsedPoint | null {
  const lat = Number(point.latitude);
  const lng = Number(point.longitude);

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return null;
  }

  if ((lat === 0 && lng === 0) || point.locationLabel.includes("unavailable")) {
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

function pointPosition(point: ParsedPoint, projection: GeoProjection) {
  return projection([point.lng, point.lat]) ?? [mapWidth / 2, mapHeight / 2];
}

function clusterLabel(points: ParsedPoint[]) {
  const knownNames = Array.from(
    new Set(
      points
        .map((point) => point.name)
        .filter((name) => name && name !== "Unknown"),
    ),
  );

  if (!knownNames.length) {
    return "Unknown";
  }

  return knownNames.length > 2
    ? `${knownNames.slice(0, 2).join(", ")} +${knownNames.length - 2}`
    : knownNames.join(", ");
}

export function AuditLocationMap({ points }: AuditLocationMapProps) {
  const [open, setOpen] = useState(false);
  const [provinces, setProvinces] =
    useState<FeatureCollection<Geometry, ProvinceProperties> | null>(null);
  const [selectedPointId, setSelectedPointId] = useState("");
  const parsedPoints = useMemo(
    () =>
      points
        .map(parsePoint)
        .filter((point): point is ParsedPoint => Boolean(point)),
    [points],
  );
  const selectedPoint =
    parsedPoints.find((point) => point.id === selectedPointId) ??
    parsedPoints[0];
  const mapClusters = useMemo(() => {
    const groups = new Map<string, ParsedPoint[]>();

    for (const point of parsedPoints) {
      const key = `${point.lat.toFixed(4)}:${point.lng.toFixed(4)}`;
      groups.set(key, [...(groups.get(key) ?? []), point]);
    }

    return Array.from(groups.entries()).map(([id, group]) => ({
      id,
      lat: group[0].lat,
      lng: group[0].lng,
      label: clusterLabel(group),
      points: group,
    }));
  }, [parsedPoints]);

  useEffect(() => {
    if (!open || provinces) {
      return;
    }

    let cancelled = false;

    async function loadMap() {
      const response = await fetch(
        "/maps/skorea-provinces-2018-topo-simple.json",
      );
      const topology = (await response.json()) as ProvinceTopology;
      const collection = feature(
        topology,
        topology.objects.skorea_provinces_2018_geo,
      ) as FeatureCollection<Geometry, ProvinceProperties>;

      if (!cancelled) {
        setProvinces(collection);
      }
    }

    void loadMap();

    return () => {
      cancelled = true;
    };
  }, [open, provinces]);

  const projection = useMemo(() => {
    if (!provinces) {
      return seoulFallbackProjection;
    }

    return geoMercator().fitSize([mapWidth, mapHeight], provinces);
  }, [provinces]);
  const path = useMemo(() => geoPath(projection), [projection]);

  return (
    <section className="mx-auto mb-6 w-full max-w-[1920px] border border-zinc-200 bg-white shadow-sm">
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-200 p-5 md:flex-row md:items-center md:p-6">
        <div>
          <p className="brand-display text-xs font-black uppercase tracking-[0.24em] text-zinc-500">
            Location Trace
          </p>
          <h2 className="mt-2 text-2xl font-black">접속자 위치 지도</h2>
          <p className="mt-2 text-sm text-zinc-500">
            southkorea-maps 2018 시도 경계 위에 접속자 좌표와 이름을 표시합니다.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="brand-display flex h-11 items-center justify-center gap-2 bg-zinc-950 px-4 text-xs font-black uppercase tracking-[0.14em] text-white transition hover:bg-zinc-800"
        >
          <Radar size={16} />
          {open ? "지도 닫기" : "지도 열기"}
        </button>
      </div>

      {open ? (
        parsedPoints.length ? (
          <div className="grid gap-0 xl:grid-cols-[minmax(0,1.35fr)_minmax(340px,0.65fr)]">
            <div className="relative min-h-[420px] overflow-hidden bg-[#edf1f7] md:min-h-[560px]">
              <svg
                viewBox={`0 0 ${mapWidth} ${mapHeight}`}
                role="img"
                aria-label="대한민국 접속자 위치 지도"
                className="h-full min-h-[420px] w-full md:min-h-[560px]"
              >
                <defs>
                  <pattern
                    id="mapGrid"
                    width="28"
                    height="28"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 28 0 L 0 0 0 28"
                      fill="none"
                      stroke="rgba(8,9,13,0.08)"
                      strokeWidth="1"
                    />
                  </pattern>
                  <filter id="pinGlow" x="-70%" y="-70%" width="240%" height="240%">
                    <feGaussianBlur stdDeviation="5" result="blur" />
                    <feMerge>
                      <feMergeNode in="blur" />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>
                <rect width={mapWidth} height={mapHeight} fill="url(#mapGrid)" />
                <path
                  d="M36 74 C190 150 230 214 318 256 S520 354 724 428"
                  fill="none"
                  stroke="rgba(8,9,13,0.13)"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <path
                  d="M102 524 C232 438 316 332 374 224 S526 72 700 34"
                  fill="none"
                  stroke="rgba(214,88,159,0.18)"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
                {provinces
                  ? provinces.features.map((province, index) => (
                      <path
                        key={province.properties?.code ?? index}
                        d={path(province as Feature<Geometry, ProvinceProperties>) ?? ""}
                        fill={
                          province.properties?.name_eng === "Seoul"
                            ? "rgba(133,228,255,0.42)"
                            : "rgba(255,255,255,0.74)"
                        }
                        stroke="rgba(8,9,13,0.34)"
                        strokeWidth="1.2"
                        vectorEffect="non-scaling-stroke"
                      >
                        <title>
                          {province.properties?.name ??
                            province.properties?.name_eng ??
                            "Province"}
                        </title>
                      </path>
                    ))
                  : null}
                {mapClusters.map((cluster) => {
                  const anchor = cluster.points[0];
                  const [x, y] = pointPosition(anchor, projection);
                  const selected = cluster.points.some(
                    (point) => point.id === selectedPoint?.id,
                  );

                  return (
                    <g
                      key={cluster.id}
                      className="cursor-pointer"
                      onClick={() =>
                        setSelectedPointId(
                          cluster.points.find((point) => point.name !== "Unknown")
                            ?.id ?? cluster.points[0].id,
                        )
                      }
                      transform={`translate(${x} ${y})`}
                    >
                      <circle
                        r={selected ? 13 : 10}
                        fill={selected ? "#85E4FF" : "#D6589F"}
                        stroke="#08090d"
                        strokeWidth="3"
                        filter="url(#pinGlow)"
                      />
                      <circle r="3.5" fill="#08090d" />
                      <text
                        x="16"
                        y="-12"
                        className="fill-zinc-950 text-[13px] font-black"
                        paintOrder="stroke"
                        stroke="white"
                        strokeWidth="4"
                      >
                        {cluster.label}
                      </text>
                    </g>
                  );
                })}
                <g className="fill-zinc-500 text-[11px] font-black uppercase tracking-[0.16em]">
                  <text x="28" y="38">
                    South Korea Administrative Map
                  </text>
                  <text x="28" y="56">
                    KOSTAT 2018 / southkorea-maps
                  </text>
                </g>
              </svg>
            </div>
            <aside className="border-t border-zinc-200 bg-[#fbfcfe] p-5 xl:border-l xl:border-t-0">
              {selectedPoint ? (
                <div className="border border-zinc-200 bg-white p-4">
                  <div className="flex items-start gap-3">
                    <div className="brand-gradient flex h-10 w-10 shrink-0 items-center justify-center text-zinc-950">
                      <MapPin size={18} />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-lg font-black">
                        {selectedPoint.name}
                      </div>
                      <div className="truncate text-xs text-zinc-500">
                        {selectedPoint.email}
                      </div>
                    </div>
                  </div>
                  <dl className="mt-4 space-y-3 text-sm">
                    <div>
                      <dt className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
                        Event
                      </dt>
                      <dd className="mt-1 font-semibold">
                        {selectedPoint.eventType}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
                        Location
                      </dt>
                      <dd className="mt-1 leading-6">
                        {selectedPoint.locationLabel}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
                        Coordinates
                      </dt>
                      <dd className="mt-1 font-mono text-xs">
                        {selectedPoint.lat.toFixed(5)},{" "}
                        {selectedPoint.lng.toFixed(5)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs font-black uppercase tracking-[0.14em] text-zinc-500">
                        IP / Time
                      </dt>
                      <dd className="mt-1 font-mono text-xs">
                        {selectedPoint.ipAddress}
                      </dd>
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
                    <div className="font-bold">{point.name}</div>
                    <div className="mt-1 truncate text-xs opacity-70">
                      {point.locationLabel}
                    </div>
                  </button>
                ))}
              </div>
            </aside>
          </div>
        ) : (
          <div className="p-6 text-sm text-zinc-500">
            좌표가 포함된 감사 이벤트가 아직 없습니다.
          </div>
        )
      ) : null}
    </section>
  );
}
