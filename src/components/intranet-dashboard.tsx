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
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import type { SessionUser } from "@/lib/access-policy";
import { accessLevels } from "@/lib/access-policy";
import { logoutAction } from "@/app/login/actions";
import { BrandMark } from "./brand-mark";
import { EasterEggTrigger } from "./easter-egg-trigger";

type IntranetDashboardProps = {
  user: SessionUser;
};

const navItems = [
  { id: "today", label: "Today", icon: LayoutDashboard },
  { id: "calendar", label: "Calendar", icon: CalendarDays },
  { id: "projects", label: "Projects", icon: Lightbulb },
  { id: "resources", label: "Resources", icon: FileText },
  { id: "people", label: "People", icon: Users },
];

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
    day: "MON",
    time: "09:30",
    title: "AI & Data Science",
    place: "Studio A",
    track: "TECH",
  },
  {
    day: "MON",
    time: "13:20",
    title: "Startup Build-Up",
    place: "Project Lab",
    track: "ENTREPRENEURSHIP",
  },
  {
    day: "TUE",
    time: "10:00",
    title: "Global Market Research",
    place: "Global Room",
    track: "GLOBAL",
  },
  {
    day: "WED",
    time: "15:00",
    title: "Portfolio Review",
    place: "Demo Hall",
    track: "OPS",
  },
  {
    day: "FRI",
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
    label: "ENTREPRENEURSHIP",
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

export function IntranetDashboard({ user }: IntranetDashboardProps) {
  const [selectedDay, setSelectedDay] = useState("MON");
  const [query, setQuery] = useState("");
  const [projects, setProjects] = useState(initialProjects);
  const [feedback, setFeedback] = useState("");
  const [feedbackItems, setFeedbackItems] = useState<
    { text: string; createdAt: string }[]
  >([]);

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

  const visibleEvents = events.filter((event) => event.day === selectedDay);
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
  const level = accessLevels.find((item) => item.level === user.level);

  return (
    <main className="grid-field-light min-h-screen bg-[#f4f6fa] text-zinc-950">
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
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className="flex h-11 items-center gap-3 border border-transparent px-3 text-sm font-bold text-zinc-700 transition hover:border-zinc-200 hover:bg-zinc-50 hover:text-zinc-950"
                >
                  <Icon size={18} />
                  {item.label}
                </a>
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
                  {level?.label ?? "Access user"}
                </div>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <div className="xl:pl-72">
        <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/92 backdrop-blur">
          <div className="flex h-16 items-center justify-between px-4 md:px-8">
            <div className="flex items-center gap-4">
              <BrandMark compact className="xl:hidden" />
              <div className="hidden items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-zinc-500 md:flex">
                <ShieldCheck size={16} />
                Signed session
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
        </header>

        <section id="today" className="px-4 py-6 md:px-8 md:py-8">
          <div className="grid gap-5 lg:grid-cols-[1.35fr_0.65fr]">
            <div className="relative min-h-[360px] overflow-hidden bg-zinc-950 p-6 text-white shadow-[0_24px_60px_rgba(8,9,13,0.18)] md:p-8">
              <div className="absolute inset-0 grid-field opacity-75" />
              <div className="brand-gradient absolute left-0 top-0 h-1 w-full" />
              <Image
                src="/brand/ncs-logo-basic.png"
                alt="Next Challenge School CI"
                fill
                priority
                className="object-contain object-right opacity-[0.16] mix-blend-screen"
              />
              <div className="relative z-10 flex h-full min-h-[320px] flex-col justify-between">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="brand-display text-[11px] font-black uppercase tracking-[0.28em] text-cyan-200">
                      Official Operations Center
                    </p>
                    <h1 className="mt-5 max-w-3xl text-3xl font-black leading-[1.08] tracking-normal md:text-5xl">
                      AI와 인간이 공존하는
                      <br className="hidden sm:block" />
                      {" "}
                      유일한 학교 운영 허브
                    </h1>
                    <p className="mt-5 max-w-xl text-sm leading-7 text-white/66">
                      학사 공지, 프로젝트 진행, 글로벌 일정, 구성원 커뮤니케이션을
                      한 곳에서 확인합니다.
                    </p>
                  </div>
                  <div className="shrink-0 border border-white/18 bg-white/[0.04] px-4 py-3 text-right backdrop-blur">
                    <div className="brand-display text-[10px] uppercase tracking-[0.2em] text-white/55">
                      Clearance
                    </div>
                    <div className="mt-1 text-xl font-black">L{user.level}</div>
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  {tracks.map((track) => (
                    <div
                      key={track.label}
                      className="border border-white/14 bg-white/[0.035] p-3 backdrop-blur sm:p-4"
                    >
                      <div
                        className="mb-5 h-1.5 w-12"
                        style={{ background: track.color }}
                      />
                      <div className="brand-display text-[10px] font-black uppercase tracking-[0.12em] sm:text-[11px] sm:tracking-[0.2em]">
                        {track.label}
                      </div>
                      <div className="mt-2 text-sm text-white/70">
                        {track.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="border border-zinc-200 bg-white p-5 shadow-sm">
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
                  ["권한 정책", "활성", `L${user.level}`],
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

        <section className="grid gap-5 px-4 pb-6 md:grid-cols-3 md:px-8">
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

        <section
          id="calendar"
          className="grid gap-5 px-4 pb-6 md:px-8 lg:grid-cols-[0.7fr_1.3fr]"
        >
          <div className="border border-zinc-200 bg-white p-5">
            <div className="flex items-center gap-3">
              <CalendarDays size={22} />
              <h2 className="text-2xl font-black">Weekly Calendar</h2>
            </div>
            <div className="mt-5 grid grid-cols-5 gap-2">
              {["MON", "TUE", "WED", "THU", "FRI"].map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => setSelectedDay(day)}
                  className={`h-11 border text-xs font-black transition ${
                    selectedDay === day
                      ? "border-zinc-950 bg-zinc-950 text-white"
                      : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-950"
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>
          </div>
          <div className="border border-zinc-200 bg-white">
            {visibleEvents.length ? (
              visibleEvents.map((event) => (
                <div
                  key={`${event.day}-${event.time}-${event.title}`}
                  className="grid gap-3 border-b border-zinc-100 p-5 last:border-0 md:grid-cols-[90px_1fr_160px]"
                >
                  <div className="font-mono text-sm font-black">{event.time}</div>
                  <div>
                    <div className="font-black">{event.title}</div>
                    <div className="mt-1 text-sm text-zinc-500">{event.place}</div>
                  </div>
                  <div className="text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
                    {event.track}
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

        <section id="projects" className="px-4 pb-6 md:px-8">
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
            <div className="mt-5 grid gap-4 lg:grid-cols-3">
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

        <section
          id="resources"
          className="grid gap-5 px-4 pb-6 md:px-8 lg:grid-cols-[0.95fr_1.05fr]"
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

        <section
          id="people"
          className="grid gap-5 px-4 pb-10 md:px-8 lg:grid-cols-[1.1fr_0.9fr]"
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
