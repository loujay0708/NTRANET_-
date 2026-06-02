"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import {
  ArrowUpRight,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  FileText,
  Globe2,
  LayoutDashboard,
  Lightbulb,
  LockKeyhole,
  MessageSquarePlus,
  Search,
  Sparkles,
  Users,
} from "lucide-react";
import type { SessionUser } from "@/lib/access-policy";
import { logoutAction } from "@/app/login/actions";
import { ActivityHeartbeat } from "./activity-heartbeat";
import { BrandMark } from "./brand-mark";
import { EasterEggTrigger } from "./easter-egg-trigger";
import { RepresentativeConsoleTrigger } from "./representative-console-trigger";

type IntranetDashboardProps = {
  user: SessionUser;
};

const navItems = [
  { id: "today", label: "Today", icon: LayoutDashboard },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "projects", label: "Projects", icon: Lightbulb },
  { id: "resources", label: "Resources", icon: FileText },
  { id: "people", label: "People", icon: Users },
] as const;

type DashboardViewId = (typeof navItems)[number]["id"];

const weekdayLabels = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

const notices = [
  {
    title: "Deep-Tech Project 중간 점검",
    date: "2026-06-03",
    tag: "TECH",
    audience: "전체 학생",
    body: "팀별 문제정의, 프로토타입 가설, 실험 로그를 18:00까지 업데이트합니다.",
  },
  {
    title: "Global Scale-Up 멘토링 사전 질문 수합",
    date: "2026-06-04",
    tag: "GLOBAL",
    audience: "글로벌 트랙",
    body: "국가별 시장 리서치 질문을 한 문장 단위로 정리해 제출합니다.",
  },
  {
    title: "NCS 통합 운영회의 메모 공유",
    date: "2026-06-05",
    tag: "OPS",
    audience: "교사진",
    body: "공지, 출결, 프로젝트 피드백 루틴을 단일 채널로 정리합니다.",
  },
];

const events = [
  {
    day: 2,
    time: "09:30",
    title: "AI & Data Science",
    place: "Studio A",
    track: "TECH",
  },
  {
    day: 2,
    time: "13:20",
    title: "Startup Build-Up",
    place: "Project Lab",
    track: "ENTREPRENEURSHIP",
  },
  {
    day: 4,
    time: "10:00",
    title: "Global Market Research",
    place: "Global Room",
    track: "GLOBAL",
  },
  {
    day: 10,
    time: "15:00",
    title: "Portfolio Review",
    place: "Demo Hall",
    track: "OPS",
  },
  {
    day: 19,
    time: "16:30",
    title: "Weekly Townhall",
    place: "Main Hall",
    track: "COMMUNITY",
  },
];

const initialProjects = [
  {
    id: "p1",
    title: "Smart City Safety Signal",
    owner: "Team Seoul",
    status: "Prototype",
    progress: 64,
    done: false,
  },
  {
    id: "p2",
    title: "Bio Health Data Diary",
    owner: "Team Jeju",
    status: "Research",
    progress: 41,
    done: false,
  },
  {
    id: "p3",
    title: "Fintech Literacy Kit",
    owner: "Team Global",
    status: "Pilot",
    progress: 78,
    done: true,
  },
];

const resources = [
  {
    title: "AI & Data Science Sprint Guide",
    category: "TECH",
    type: "워크북",
  },
  {
    title: "Business Model Canvas Review",
    category: "ENTREPRENEURSHIP",
    type: "템플릿",
  },
  {
    title: "Global 7 Countries Brief",
    category: "GLOBAL",
    type: "리서치",
  },
  {
    title: "ISS Partner Archive",
    category: "ISS",
    type: "아카이브",
  },
  {
    title: "Student Project Submission Checklist",
    category: "OPS",
    type: "체크리스트",
  },
];

const people = [
  {
    name: "Academic Ops",
    role: "공지, 출결, 과제 운영",
    channel: "ops@ntranet.local",
  },
  {
    name: "Project Lab",
    role: "스타트업 포트폴리오 리뷰",
    channel: "project@ntranet.local",
  },
  {
    name: "Global Desk",
    role: "해외 프로젝트, 파트너 일정",
    channel: "global@ntranet.local",
  },
  {
    name: "Student Care",
    role: "상담 예약, 생활 지원",
    channel: "care@ntranet.local",
  },
];

const tracks = [
  { label: "TECH", color: "#85E4FF", value: "AI, Robotics, Bio, Fintech" },
  {
    label: "STARTUP",
    color: "#D6589F",
    value: "Build-up, Market, Branding",
  },
  { label: "GLOBAL", color: "#B9B6F6", value: "Korea, US, ASEAN, Europe" },
];

function readStored<T>(key: string, fallback: T) {
  if (typeof window === "undefined") {
    return fallback;
  }

  const stored = window.localStorage.getItem(key);
  return stored ? (JSON.parse(stored) as T) : fallback;
}

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function monthDateKey(base: Date, day: number) {
  const lastDay = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  return dateKey(
    new Date(base.getFullYear(), base.getMonth(), Math.min(day, lastDay)),
  );
}

function buildMonthCells(base: Date) {
  const year = base.getFullYear();
  const month = base.getMonth();
  const firstDay = new Date(year, month, 1);
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const leadingDays = firstDay.getDay();
  const totalCells = Math.ceil((leadingDays + daysInMonth) / 7) * 7;

  return Array.from({ length: totalCells }, (_, index) => {
    const date = new Date(year, month, index - leadingDays + 1);
    return {
      date,
      key: dateKey(date),
      day: date.getDate(),
      inMonth: date.getMonth() === month,
    };
  });
}

export function IntranetDashboard({ user }: IntranetDashboardProps) {
  const [activeView, setActiveView] = useState<DashboardViewId>("today");
  const [now, setNow] = useState(() => new Date());
  const [selectedDateKey, setSelectedDateKey] = useState(() =>
    dateKey(new Date()),
  );
  const [query, setQuery] = useState("");
  const [projects, setProjects] = useState(initialProjects);
  const [feedback, setFeedback] = useState("");
  const [feedbackItems, setFeedbackItems] = useState<
    { text: string; createdAt: string }[]
  >([]);
  const isRepresentative = user.role === "Representative root admin";

  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 60_000);

    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setProjects(readStored("ntranet-projects", initialProjects));
      setFeedbackItems(readStored("ntranet-feedback", []));
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    window.localStorage.setItem("ntranet-projects", JSON.stringify(projects));
  }, [projects]);

  useEffect(() => {
    window.localStorage.setItem(
      "ntranet-feedback",
      JSON.stringify(feedbackItems),
    );
  }, [feedbackItems]);

  const todayKey = dateKey(now);
  const monthCells = useMemo(() => buildMonthCells(now), [now]);
  const calendarEvents = useMemo(
    () =>
      events.map((event) => ({
        ...event,
        date: monthDateKey(now, event.day),
      })),
    [now],
  );
  const visibleEvents = calendarEvents.filter(
    (event) => event.date === selectedDateKey,
  );
  const selectedDate = new Date(`${selectedDateKey}T00:00:00`);
  const monthLabel = new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
  }).format(now);
  const liveTimeLabel = new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(now);
  const filteredResources = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    if (!normalizedQuery) {
      return resources;
    }

    return resources.filter((resource) =>
      `${resource.title} ${resource.category} ${resource.type}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [query]);
  return (
    <main className="grid-field-light min-h-screen bg-[#f4f6fa] text-zinc-950">
      <ActivityHeartbeat page="/" />
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-zinc-200 bg-white xl:block">
        <div className="flex h-full flex-col">
          <div className="grid-field-dark border-b border-zinc-800 p-6 text-white">
            <BrandMark dark />
            <div className="brand-gradient mt-6 h-1 w-24" />
            <p className="mt-5 text-xs leading-6 text-white/58">
              공식 학사 운영, 프로젝트, 글로벌 일정을 통합 관리하는 내부
              워크스페이스
            </p>
          </div>
          <nav className="flex-1 space-y-1 p-4">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`flex h-11 w-full items-center gap-3 border px-3 text-left text-sm font-bold transition ${
                    activeView === item.id
                      ? "border-zinc-950 bg-zinc-950 text-white"
                      : "border-transparent text-zinc-700 hover:border-zinc-200 hover:bg-zinc-50 hover:text-zinc-950"
                  }`}
                >
                  <Icon size={18} />
                  {item.label}
                </button>
              );
            })}
          </nav>
          <div className="border-t border-zinc-200 p-4">
            <div className="flex items-center gap-3">
              <div className="brand-gradient flex h-10 w-10 items-center justify-center text-sm font-black text-zinc-950">
                {user.name.slice(0, 1)}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold">{user.name}</div>
                <div className="truncate text-xs text-zinc-500">
                  Verified NTRANET user
                </div>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div className="xl:pl-72">
        <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/92 backdrop-blur">
          <div className="mx-auto flex h-16 w-full max-w-[1920px] items-center justify-between px-4 md:px-8 2xl:px-10">
            <div className="flex items-center gap-4">
              <BrandMark compact className="xl:hidden" />
              <div className="hidden text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500 md:block">
                Official school workspace
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-2 border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-600 md:flex">
                <Bell size={15} />
                3 notices
              </div>
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="brand-display flex h-9 items-center gap-2 border border-zinc-300 px-3 text-[11px] font-black uppercase tracking-[0.14em] transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
                >
                  <LockKeyhole size={15} />
                  Sign out
                </button>
              </form>
            </div>
          </div>
          <nav className="flex gap-2 overflow-x-auto border-t border-zinc-100 px-4 py-2 md:px-8 xl:hidden">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveView(item.id)}
                  className={`flex h-9 shrink-0 items-center gap-2 border px-3 text-xs font-black transition ${
                    activeView === item.id
                      ? "border-zinc-950 bg-zinc-950 text-white"
                      : "border-zinc-200 bg-white text-zinc-600"
                  }`}
                >
                  <Icon size={15} />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </header>

        {activeView === "today" ? (
          <>
        <section id="today" className="mx-auto w-full max-w-[1920px] px-4 py-4 md:px-8 md:py-6 2xl:px-10">
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(360px,0.65fr)] 2xl:grid-cols-[minmax(0,1.45fr)_minmax(430px,0.55fr)]">
            <div className="relative min-h-[300px] overflow-hidden bg-zinc-950 p-5 text-white shadow-[0_24px_60px_rgba(8,9,13,0.18)] md:min-h-[340px] md:p-7 2xl:min-h-[380px] 2xl:p-8">
              <div className="absolute inset-0 grid-field opacity-75" />
              <div className="brand-gradient absolute left-0 top-0 h-1 w-full" />
              <Image
                src="/brand/ncs-logo-basic.png"
                alt="Next Challenge School CI"
                fill
                priority
                sizes="(min-width: 1536px) 900px, (min-width: 1024px) 65vw, 100vw"
                className="object-contain object-right opacity-[0.16] mix-blend-screen"
              />
              <div className="relative z-10 flex h-full min-h-[260px] flex-col justify-between gap-6 md:min-h-[290px]">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="brand-display text-[11px] font-black uppercase tracking-[0.28em] text-cyan-200">
                      Official Operations Center
                    </p>
                    <h1 className="mt-4 max-w-3xl text-2xl font-black leading-[1.12] tracking-normal md:text-4xl 2xl:text-5xl">
                      AI와 인간이 공존하는
                      <br className="hidden sm:block" />
                      {" "}
                      유일한 학교 운영 허브
                    </h1>
                    <p className="mt-4 max-w-xl text-sm leading-6 text-white/66">
                      학사 공지, 프로젝트 진행, 글로벌 일정, 구성원 커뮤니케이션을
                      한 곳에서 확인합니다.
                    </p>
                  </div>
                  <div className="hidden shrink-0 border border-white/18 bg-white/[0.04] px-4 py-3 text-right backdrop-blur md:block">
                    <div className="brand-display text-[10px] uppercase tracking-[0.2em] text-white/55">
                      Session
                    </div>
                    <RepresentativeConsoleTrigger enabled={isRepresentative} />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 2xl:gap-3">
                  {tracks.map((track) => (
                    <div
                      key={track.label}
                      className="min-w-0 border border-white/14 bg-white/[0.035] p-3 backdrop-blur"
                    >
                      <div
                        className="mb-3 h-1.5 w-10"
                        style={{ background: track.color }}
                      />
                      <div className="brand-display truncate text-[10px] font-black uppercase tracking-[0.12em] sm:text-[11px]">
                        {track.label}
                      </div>
                      <div className="mt-2 hidden text-sm text-white/70 sm:block">
                        {track.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="border border-zinc-200 bg-white p-5 shadow-sm 2xl:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="brand-display text-[11px] font-black uppercase tracking-[0.2em] text-zinc-500">
                    System
                  </p>
                  <h2 className="mt-2 text-2xl font-black">운영 상태</h2>
                </div>
                <EasterEggTrigger />
              </div>
              <div className="mt-6 space-y-4">
                {[
                  ["공지 전달", "정상", "100%"],
                  ["출결 동기화", "정상", "98%"],
                  ["프로젝트 로그", "점검", "84%"],
                  ["권한 정책", "활성", "Active"],
                ].map(([label, status, value]) => (
                  <div
                    key={label}
                    className="flex items-center justify-between border-b border-zinc-100 pb-4 last:border-0"
                  >
                    <div>
                      <div className="text-sm font-bold">{label}</div>
                      <div className="mt-1 text-xs text-zinc-500">{status}</div>
                    </div>
                    <div className="text-lg font-black">{value}</div>
                  </div>
                ))}
              </div>
              <div className="mt-5 bg-zinc-950 p-4 text-white">
                <div className="brand-display flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.2em] text-cyan-200">
                  <Sparkles size={15} />
                  Next action
                </div>
                <p className="mt-3 text-sm leading-6 text-white/78">
                  오늘 프로젝트 로그와 주간 타운홀 안건을 먼저 확인하세요.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="mx-auto grid w-full max-w-[1920px] auto-cols-[minmax(260px,1fr)] grid-flow-col gap-4 overflow-x-auto px-4 pb-6 md:grid-flow-row md:grid-cols-3 md:px-8 2xl:px-10">
          {notices.map((notice) => (
            <article key={notice.title} className="border border-zinc-200 bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <span className="bg-zinc-950 px-2 py-1 text-[11px] font-black uppercase tracking-[0.16em] text-white">
                  {notice.tag}
                </span>
                <span className="text-xs text-zinc-500">{notice.date}</span>
              </div>
              <h3 className="mt-5 text-lg font-black">{notice.title}</h3>
              <p className="mt-3 text-sm leading-6 text-zinc-600">{notice.body}</p>
              <div className="mt-5 flex items-center justify-between border-t border-zinc-100 pt-4 text-xs font-semibold text-zinc-500">
                <span>{notice.audience}</span>
                <ArrowUpRight size={16} />
              </div>
            </article>
          ))}
        </section>
          </>
        ) : null}

        {activeView === "calendar" ? (
        <section
          id="calendar"
          className="mx-auto grid w-full max-w-[1920px] gap-5 px-4 py-4 md:px-8 md:py-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(360px,0.65fr)] 2xl:grid-cols-[minmax(0,1.45fr)_minmax(430px,0.55fr)] 2xl:px-10"
        >
          <div className="border border-zinc-200 bg-white p-5">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="flex items-center gap-3">
                <CalendarDays size={22} />
                <div>
                  <h2 className="text-2xl font-black">Monthly Calendar</h2>
                  <p className="mt-1 text-sm text-zinc-500">{monthLabel}</p>
                </div>
              </div>
              <div className="border border-zinc-200 bg-zinc-50 px-3 py-2 text-right text-xs font-semibold text-zinc-600">
                {liveTimeLabel}
              </div>
            </div>
            <div className="mt-6 grid grid-cols-7 border-l border-t border-zinc-200">
              {weekdayLabels.map((day) => (
                <div
                  key={day}
                  className="border-b border-r border-zinc-200 bg-zinc-50 px-2 py-2 text-center text-[10px] font-black uppercase tracking-[0.14em] text-zinc-500"
                >
                  {day}
                </div>
              ))}
              {monthCells.map((cell) => {
                const dayEvents = calendarEvents.filter(
                  (event) => event.date === cell.key,
                );
                const isToday = cell.key === todayKey;
                const isSelected = cell.key === selectedDateKey;

                return (
                  <button
                    key={cell.key}
                    type="button"
                    onClick={() => setSelectedDateKey(cell.key)}
                    className={`group flex min-h-24 flex-col border-b border-r p-2 text-left transition md:min-h-28 ${
                      isSelected
                        ? "border-zinc-950 bg-zinc-950 text-white"
                        : cell.inMonth
                          ? "border-zinc-200 bg-white text-zinc-950 hover:bg-zinc-50"
                          : "border-zinc-200 bg-zinc-50 text-zinc-300"
                    }`}
                  >
                    <span
                      className={`flex h-7 w-7 items-center justify-center text-sm font-black ${
                        isToday && !isSelected
                          ? "brand-gradient text-zinc-950"
                          : ""
                      }`}
                    >
                      {cell.day}
                    </span>
                    <div className="mt-auto space-y-1">
                      {dayEvents.slice(0, 2).map((event) => (
                        <div
                          key={`${event.date}-${event.time}-${event.title}`}
                          className={`truncate text-[11px] font-bold ${
                            isSelected ? "text-white/80" : "text-zinc-600"
                          }`}
                        >
                          {event.time} {event.title}
                        </div>
                      ))}
                      {dayEvents.length > 2 ? (
                        <div
                          className={`text-[11px] font-black ${
                            isSelected ? "text-cyan-200" : "text-zinc-500"
                          }`}
                        >
                          +{dayEvents.length - 2} more
                        </div>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="border border-zinc-200 bg-white">
            <div className="border-b border-zinc-200 p-5">
              <p className="brand-display text-[11px] font-black uppercase tracking-[0.2em] text-zinc-500">
                Selected day
              </p>
              <h3 className="mt-2 text-2xl font-black">
                {new Intl.DateTimeFormat("ko-KR", {
                  month: "long",
                  day: "numeric",
                  weekday: "long",
                }).format(selectedDate)}
              </h3>
            </div>
            {visibleEvents.length ? (
              visibleEvents.map((event) => (
                <div
                  key={`${event.date}-${event.time}-${event.title}`}
                  className="grid gap-3 border-b border-zinc-100 p-5 last:border-0 md:grid-cols-[82px_1fr]"
                >
                  <div className="font-mono text-sm font-black">{event.time}</div>
                  <div>
                    <div className="font-black">{event.title}</div>
                    <div className="mt-1 text-sm text-zinc-500">{event.place}</div>
                    <div className="mt-3 text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
                      {event.track}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-sm text-zinc-500">
                선택한 요일에는 등록된 일정이 없습니다.
              </div>
            )}
          </div>
        </section>
        ) : null}

        {activeView === "projects" ? (
        <section id="projects" className="mx-auto w-full max-w-[1920px] px-4 py-4 md:px-8 md:py-6 2xl:px-10">
          <div className="border border-zinc-200 bg-white p-5">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
              <div className="flex items-center gap-3">
                <ClipboardList size={22} />
                <h2 className="text-2xl font-black">Project Board</h2>
              </div>
              <div className="text-sm text-zinc-500">
                체크 상태는 이 브라우저에 저장됩니다.
              </div>
            </div>
            <div className="mt-5 grid gap-4 lg:grid-cols-3 2xl:grid-cols-4">
              {projects.map((project) => (
                <article
                  key={project.id}
                  className="border border-zinc-200 bg-[#fbfcfe] p-5"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-black">{project.title}</h3>
                      <p className="mt-2 text-sm text-zinc-500">{project.owner}</p>
                    </div>
                    <button
                      type="button"
                      aria-label={`${project.title} 완료 상태 전환`}
                      onClick={() =>
                        setProjects((items) =>
                          items.map((item) =>
                            item.id === project.id
                              ? { ...item, done: !item.done }
                              : item,
                          ),
                        )
                      }
                      className={`flex h-9 w-9 items-center justify-center border transition ${
                        project.done
                          ? "border-emerald-500 bg-emerald-500 text-white"
                          : "border-zinc-300 bg-white text-zinc-500 hover:border-zinc-950"
                      }`}
                    >
                      <CheckCircle2 size={18} />
                    </button>
                  </div>
                  <div className="mt-5 flex items-center justify-between text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
                    <span>{project.status}</span>
                    <span>{project.progress}%</span>
                  </div>
                  <div className="mt-3 h-2 bg-zinc-200">
                    <div
                      className="h-full bg-zinc-950"
                      style={{ width: `${project.progress}%` }}
                    />
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
        ) : null}

        {activeView === "resources" ? (
        <section
          id="resources"
          className="mx-auto grid w-full max-w-[1920px] gap-5 px-4 py-4 md:px-8 md:py-6 lg:grid-cols-[minmax(360px,0.8fr)_minmax(0,1.2fr)] 2xl:grid-cols-[minmax(420px,0.65fr)_minmax(0,1.35fr)] 2xl:px-10"
        >
          <div className="border border-zinc-200 bg-white p-5">
            <div className="flex items-center gap-3">
              <BookOpen size={22} />
              <h2 className="text-2xl font-black">Resource Search</h2>
            </div>
            <label className="mt-5 flex h-12 items-center gap-3 border border-zinc-300 bg-white px-4">
              <Search size={18} className="text-zinc-500" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="트랙, 문서명, 유형 검색"
                className="w-full bg-transparent text-sm outline-none"
              />
            </label>
          </div>
          <div className="border border-zinc-200 bg-white">
            {filteredResources.map((resource) => (
              <div
                key={resource.title}
                className="grid gap-2 border-b border-zinc-100 p-5 last:border-0 md:grid-cols-[1fr_150px_120px]"
              >
                <div className="font-bold">{resource.title}</div>
                <div className="text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
                  {resource.category}
                </div>
                <div className="text-sm text-zinc-500">{resource.type}</div>
              </div>
            ))}
          </div>
        </section>
        ) : null}

        {activeView === "people" ? (
        <section
          id="people"
          className="mx-auto grid w-full max-w-[1920px] gap-5 px-4 py-4 md:px-8 md:py-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(380px,0.9fr)] 2xl:grid-cols-[minmax(0,1.25fr)_minmax(460px,0.75fr)] 2xl:px-10"
        >
          <div className="border border-zinc-200 bg-white p-5">
            <div className="flex items-center gap-3">
              <Users size={22} />
              <h2 className="text-2xl font-black">Contact Directory</h2>
            </div>
            <div className="mt-5 grid gap-3 md:grid-cols-2">
              {people.map((person) => (
                <div key={person.name} className="border border-zinc-200 p-4">
                  <div className="font-black">{person.name}</div>
                  <div className="mt-2 text-sm text-zinc-500">{person.role}</div>
                  <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-zinc-600">
                    <Globe2 size={15} />
                    {person.channel}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="border border-zinc-200 bg-white p-5">
            <div className="flex items-center gap-3">
              <MessageSquarePlus size={22} />
              <h2 className="text-2xl font-black">Anonymous Box</h2>
            </div>
            <form
              className="mt-5"
              onSubmit={(event) => {
                event.preventDefault();
                const trimmed = feedback.trim();

                if (!trimmed) {
                  return;
                }

                setFeedbackItems((items) => [
                  {
                    text: trimmed,
                    createdAt: new Date().toLocaleString("ko-KR"),
                  },
                  ...items,
                ]);
                setFeedback("");
              }}
            >
              <textarea
                value={feedback}
                onChange={(event) => setFeedback(event.target.value)}
                className="min-h-28 w-full resize-none border border-zinc-300 p-3 text-sm outline-none focus:border-zinc-950"
                placeholder="개선 제안, 수업 피드백, 운영 건의를 남기세요."
              />
              <button
                type="submit"
                className="mt-3 flex h-11 w-full items-center justify-center gap-2 bg-zinc-950 px-4 text-sm font-bold text-white transition hover:bg-zinc-800"
              >
                <MessageSquarePlus size={17} />
                Submit
              </button>
            </form>
            <div className="mt-5 max-h-52 space-y-3 overflow-auto thin-scrollbar">
              {feedbackItems.length ? (
                feedbackItems.map((item, index) => (
                  <div key={`${item.createdAt}-${index}`} className="bg-zinc-50 p-3">
                    <div className="text-xs text-zinc-500">{item.createdAt}</div>
                    <div className="mt-2 text-sm leading-6">{item.text}</div>
                  </div>
                ))
              ) : (
                <div className="bg-zinc-50 p-4 text-sm text-zinc-500">
                  아직 등록된 건의가 없습니다.
                </div>
              )}
            </div>
          </div>
        </section>
        ) : null}

        <footer className="border-t border-zinc-200 bg-white px-4 py-6 text-xs text-zinc-500 md:px-8">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div className="font-semibold uppercase tracking-[0.18em]">
              @NC SCHOOL INTERNAL
            </div>
            <div>
              Next Challenge School operational intranet. Indexing disabled.
            </div>
          </div>
        </footer>
      </div>
    </main>
  );
}
