"use client";

import { useEffect, useMemo, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import Image from "next/image";
import {
  Bell,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileText,
  Globe2,
  Heart,
  LayoutDashboard,
  LockKeyhole,
  MessageSquarePlus,
  Paperclip,
  Search,
  Send,
  Share2,
  Star,
  Upload,
  Users,
} from "lucide-react";
import { logoutAction } from "@/app/login/actions";
import type { SessionUser } from "@/lib/access-policy";
import { ActivityHeartbeat } from "./activity-heartbeat";
import { BrandMark } from "./brand-mark";
import { EasterEggTrigger } from "./easter-egg-trigger";
import { RepresentativeConsoleTrigger } from "./representative-console-trigger";

type IntranetDashboardProps = {
  user: SessionUser;
};

type DashboardViewId = "today" | "calendar" | "assignments" | "resources" | "people";
type BoardType = "과제" | "학사일정" | "공지사항" | "실습";
type FilterType = "전체" | BoardType;

type BoardItem = {
  id: string;
  type: BoardType;
  title: string;
  author: string;
  postedAt: string;
  postedDate: string;
  dueAt?: string;
  dueLabel?: string;
  calendarDate?: string;
  mandatory?: boolean;
  summary: string;
  details?: string[];
  attachments?: string[];
  initialSubmitted?: boolean;
};

type Submission = {
  status: "submitted";
  text: string;
  fileName?: string;
  submittedAt: string;
};

type CommentItem = {
  text: string;
  createdAt: string;
};

type CalendarEvent = {
  id: string;
  date: string;
  time: string;
  title: string;
  source: string;
  type: "마감" | "일정" | "공지";
};

const navItems = [
  { id: "today", label: "오늘", icon: LayoutDashboard },
  { id: "calendar", label: "달력", icon: CalendarDays },
  { id: "assignments", label: "과제", icon: ClipboardList },
  { id: "resources", label: "자료실", icon: FileText },
  { id: "people", label: "구성원", icon: Users },
] as const;

const filterTabs: FilterType[] = [
  "전체",
  "과제",
  "학사일정",
  "공지사항",
  "실습",
];

const weekdayLabels = ["일", "월", "화", "수", "목", "금", "토"];

const boardItems: BoardItem[] = [
  {
    id: "cn-vocab-10",
    type: "과제",
    title: "중국어 기초_10차시 단어시험 공지",
    author: "남지수 선생님",
    postedAt: "6월 1일 월요일",
    postedDate: "2026-06-01",
    dueLabel: "마감일 없음",
    summary:
      "10과 단어시험 안내입니다. 한자, 한어병음, 뜻을 함께 확인하며 10문항으로 진행됩니다.",
    details: [
      "평가 목적보다는 학습 태도 확인용 시험입니다.",
      "정답 수가 매우 적을 경우 태도 및 과제 점수 반영이 어려울 수 있습니다.",
    ],
  },
  {
    id: "cn-worksheet-10",
    type: "과제",
    title: "중국어 기초_10차시 워크시트 제출",
    author: "남지수 선생님",
    postedAt: "6월 1일 월요일",
    postedDate: "2026-06-01",
    dueAt: "2026-06-02T23:59:00",
    summary: "10차시 워크시트를 제출합니다.",
  },
  {
    id: "cn-lecture-10",
    type: "과제",
    title: "중국어 기초_10차시 강의안",
    author: "남지수 선생님",
    postedAt: "6월 1일 월요일",
    postedDate: "2026-06-01",
    dueLabel: "마감일 없음",
    summary: "중국어 기초 10차시 강의안 자료가 첨부되었습니다.",
    attachments: ["중국어 기초_10차시.pdf"],
  },
  {
    id: "ncs-common-0529",
    type: "과제",
    title: "[NCS 공통반] 05.29 (금) 과제 안내",
    author: "임소연 선생님",
    postedAt: "5월 30일 토요일",
    postedDate: "2026-05-30",
    dueAt: "2026-06-04T23:59:00",
    summary:
      "Outliers Chapter 5 읽기와 두 개의 질문에 대한 영어 답변 작성 과제입니다.",
    details: [
      "책을 읽고 사진을 하이톡으로 보냅니다.",
      "Practical Intelligence와 권리의식에 대한 질문에 영어로 답합니다.",
    ],
  },
  {
    id: "week12-ai-report",
    type: "과제",
    title: "1학기 12주차 과제",
    author: "최정인 선생님",
    postedAt: "5월 29일 금요일",
    postedDate: "2026-05-29",
    dueAt: "2026-06-05T23:59:00",
    mandatory: true,
    summary:
      "AI가 인간보다 더 합리적인 결정을 내린다면 의사결정권을 어디까지 넘길 것인지 1-2장 레포트로 작성합니다.",
  },
  {
    id: "weekly-timetable-0601",
    type: "학사일정",
    title: "2026.06.01(월) - 06.05(금) 수업일정표",
    author: "김민지 선생님",
    postedAt: "5월 29일 금요일",
    postedDate: "2026-05-29",
    calendarDate: "2026-06-01",
    mandatory: true,
    summary: "6월 첫째 주 수업일정표가 등록되었습니다.",
  },
  {
    id: "june-timetable",
    type: "학사일정",
    title: "6월 수업시간표 및 주요일정",
    author: "김민지 선생님",
    postedAt: "5월 29일 금요일",
    postedDate: "2026-05-29",
    calendarDate: "2026-06-01",
    mandatory: true,
    summary: "6월 전체 수업시간표와 주요 일정 안내입니다.",
  },
  {
    id: "week13-assignment",
    type: "과제",
    title: "Assignment for Week 13",
    author: "Jannat 선생님",
    postedAt: "5월 28일 목요일",
    postedDate: "2026-05-28",
    dueAt: "2026-06-03T23:59:00",
    summary:
      "Korean/English 문장 작성, Money Laundering 강의 질문 답변, Quiz 6 준비가 포함된 과제입니다.",
    details: [
      "두 주제에 대해 한국어 10문장과 영어 번역 10문장을 작성합니다.",
      "강의 슬라이드 18쪽 질문에 답합니다.",
      "6월 4일 Quiz 6을 준비합니다.",
    ],
    attachments: ["Lecture-9.pptx"],
  },
  {
    id: "hiclass-policy-0604",
    type: "공지사항",
    title: "하이클래스 약관 및 개인정보처리방침 변경 안내 (2026/06/04)",
    author: "하이클래스",
    postedAt: "5월 28일 목요일",
    postedDate: "2026-05-28",
    calendarDate: "2026-06-04",
    summary:
      "서비스 이용약관 및 개인정보처리방침 개정 안내입니다. 시행일은 2026년 6월 4일입니다.",
  },
  {
    id: "hiclass-maintenance-0603",
    type: "공지사항",
    title: "서비스 점검 안내(06월 03일 (수) 00시 - 06시)",
    author: "하이클래스",
    postedAt: "5월 27일 수요일",
    postedDate: "2026-05-27",
    calendarDate: "2026-06-03",
    summary:
      "2026년 6월 3일 00:00-06:00 정기 서비스 점검으로 앱/웹 이용이 제한될 수 있습니다.",
  },
  {
    id: "validation-plan-0527",
    type: "과제",
    title: "20260527 팀별 검증계획 캠퍼스 제출하기.",
    author: "이성우 선생님",
    postedAt: "5월 27일 수요일",
    postedDate: "2026-05-27",
    dueLabel: "마감일 없음",
    summary: "팀별 검증계획을 캠퍼스에 제출합니다.",
  },
  {
    id: "discussion-0527",
    type: "실습",
    title: "5/27 토론주제",
    author: "최정인 선생님",
    postedAt: "5월 27일 수요일",
    postedDate: "2026-05-27",
    calendarDate: "2026-05-27",
    summary:
      "AI가 인간보다 더 합리적인 결정을 내린다면 의사결정권을 어디까지 넘길 것인지 토론합니다.",
  },
  {
    id: "week12-note",
    type: "과제",
    title: "Note to Assignment of Week 12",
    author: "Jannat 선생님",
    postedAt: "5월 27일 수요일",
    postedDate: "2026-05-27",
    dueLabel: "마감일 없음",
    summary:
      "Week 12 과제 링크 변경 안내입니다. 일부 과제는 준비 중심으로 대체될 수 있습니다.",
    initialSubmitted: true,
  },
];

const schoolEvents: CalendarEvent[] = [
  {
    id: "townhall-0605",
    date: "2026-06-05",
    time: "16:30",
    title: "주간 타운홀",
    source: "운영팀",
    type: "일정",
  },
  {
    id: "portfolio-0610",
    date: "2026-06-10",
    time: "15:00",
    title: "포트폴리오 리뷰",
    source: "Project Lab",
    type: "일정",
  },
];

const resources = [
  {
    title: "중국어 기초_10차시.pdf",
    category: "강의자료",
    owner: "남지수 선생님",
  },
  {
    title: "Lecture-9.pptx",
    category: "강의자료",
    owner: "Jannat 선생님",
  },
  {
    title: "6월 수업시간표 및 주요일정",
    category: "학사일정",
    owner: "김민지 선생님",
  },
  {
    title: "팀별 검증계획 제출 안내",
    category: "프로젝트",
    owner: "이성우 선생님",
  },
  {
    title: "AI 의사결정권 레포트 가이드",
    category: "과제",
    owner: "최정인 선생님",
  },
];

const people = [
  {
    name: "Academic Ops",
    role: "공지, 출결, 학사 일정 운영",
    channel: "ops@ntranet.local",
  },
  {
    name: "Project Lab",
    role: "프로젝트 제출, 팀별 검증계획 관리",
    channel: "project@ntranet.local",
  },
  {
    name: "Global Desk",
    role: "영어 과제, 글로벌 프로젝트 일정",
    channel: "global@ntranet.local",
  },
  {
    name: "Student Care",
    role: "상담 예약, 생활 지원, 건의 접수",
    channel: "care@ntranet.local",
  },
];

const defaultSubmissions: Record<string, Submission> = {
  "week12-note": {
    status: "submitted",
    text: "하이클래스 기준 제출완료 상태로 동기화됨",
    submittedAt: "2026. 5. 27.",
  },
};

function readStored<T>(key: string, fallback: T) {
  if (typeof window === "undefined") {
    return fallback;
  }

  try {
    const stored = window.localStorage.getItem(key);
    return stored ? (JSON.parse(stored) as T) : fallback;
  } catch {
    return fallback;
  }
}

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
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

function formatDateTimeLabel(value?: string, fallback?: string) {
  if (!value) {
    return fallback ?? "마감일 없음";
  }

  const date = new Date(value);
  return new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

function calendarDateFromItem(item: BoardItem) {
  if (item.dueAt) {
    return item.dueAt.slice(0, 10);
  }

  return item.calendarDate;
}

export function IntranetDashboard({ user }: IntranetDashboardProps) {
  const [activeView, setActiveView] = useState<DashboardViewId>("today");
  const [activeFilter, setActiveFilter] = useState<FilterType>("전체");
  const [now, setNow] = useState(() => new Date());
  const [monthCursor, setMonthCursor] = useState(() => new Date());
  const [selectedDateKey, setSelectedDateKey] = useState(() =>
    dateKey(new Date()),
  );
  const [query, setQuery] = useState("");
  const [likedIds, setLikedIds] = useState<string[]>([]);
  const [scrapIds, setScrapIds] = useState<string[]>([]);
  const [comments, setComments] = useState<Record<string, CommentItem[]>>({});
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [submissions, setSubmissions] =
    useState<Record<string, Submission>>(defaultSubmissions);
  const [submissionDrafts, setSubmissionDrafts] = useState<Record<string, string>>(
    {},
  );
  const [fileNames, setFileNames] = useState<Record<string, string>>({});
  const [openSubmitId, setOpenSubmitId] = useState<string | null>(null);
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
      setLikedIds(readStored("ntranet-liked-posts", []));
      setScrapIds(readStored("ntranet-scrapped-posts", []));
      setComments(readStored("ntranet-post-comments", {}));
      setSubmissions(readStored("ntranet-submissions", defaultSubmissions));
      setFeedbackItems(readStored("ntranet-feedback", []));
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    window.localStorage.setItem("ntranet-liked-posts", JSON.stringify(likedIds));
  }, [likedIds]);

  useEffect(() => {
    window.localStorage.setItem("ntranet-scrapped-posts", JSON.stringify(scrapIds));
  }, [scrapIds]);

  useEffect(() => {
    window.localStorage.setItem("ntranet-post-comments", JSON.stringify(comments));
  }, [comments]);

  useEffect(() => {
    window.localStorage.setItem("ntranet-submissions", JSON.stringify(submissions));
  }, [submissions]);

  useEffect(() => {
    window.localStorage.setItem("ntranet-feedback", JSON.stringify(feedbackItems));
  }, [feedbackItems]);

  const filteredBoardItems = useMemo(() => {
    return boardItems.filter((item) => {
      const matchesFilter = activeFilter === "전체" || item.type === activeFilter;
      const normalizedQuery = query.trim().toLowerCase();
      const matchesQuery = normalizedQuery
        ? `${item.type} ${item.title} ${item.author} ${item.summary}`
            .toLowerCase()
            .includes(normalizedQuery)
        : true;

      return matchesFilter && matchesQuery;
    });
  }, [activeFilter, query]);

  const assignmentItems = useMemo(
    () => boardItems.filter((item) => item.type === "과제"),
    [],
  );

  const dueSoonItems = useMemo(
    () => assignmentItems.filter((item) => item.dueAt).slice(0, 4),
    [assignmentItems],
  );

  const filteredResources = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    if (!normalizedQuery) {
      return resources;
    }

    return resources.filter((resource) =>
      `${resource.title} ${resource.category} ${resource.owner}`
        .toLowerCase()
        .includes(normalizedQuery),
    );
  }, [query]);

  const calendarEvents = useMemo<CalendarEvent[]>(() => {
    const boardEvents = boardItems
      .map((item) => {
        const date = calendarDateFromItem(item);
        if (!date) {
          return null;
        }

        return {
          id: item.id,
          date,
          time: item.dueAt ? item.dueAt.slice(11, 16) : "종일",
          title: item.title,
          source: item.author,
          type: item.dueAt ? "마감" : item.type === "공지사항" ? "공지" : "일정",
        } satisfies CalendarEvent;
      })
      .filter(Boolean) as CalendarEvent[];

    return [...boardEvents, ...schoolEvents].sort((a, b) =>
      `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`),
    );
  }, []);

  const monthCells = useMemo(() => buildMonthCells(monthCursor), [monthCursor]);
  const selectedEvents = calendarEvents.filter(
    (event) => event.date === selectedDateKey,
  );
  const selectedDate = new Date(`${selectedDateKey}T00:00:00`);
  const todayKey = dateKey(now);
  const monthLabel = new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
  }).format(monthCursor);
  const liveTimeLabel = new Intl.DateTimeFormat("ko-KR", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(now);
  const submittedCount = assignmentItems.filter(
    (item) => submissions[item.id]?.status === "submitted",
  ).length;

  function moveMonth(delta: number) {
    const next = new Date(
      monthCursor.getFullYear(),
      monthCursor.getMonth() + delta,
      1,
    );
    setMonthCursor(next);
    setSelectedDateKey(dateKey(next));
  }

  function toggleListItem(
    id: string,
    setter: Dispatch<SetStateAction<string[]>>,
  ) {
    setter((items) =>
      items.includes(id) ? items.filter((item) => item !== id) : [...items, id],
    );
  }

  function submitAssignment(item: BoardItem) {
    const text = submissionDrafts[item.id]?.trim() ?? "";
    const fileName = fileNames[item.id];

    if (!text && !fileName) {
      window.alert("제출 내용 또는 첨부파일을 추가해주세요.");
      return;
    }

    setSubmissions((items) => ({
      ...items,
      [item.id]: {
        status: "submitted",
        text: text || "첨부파일로 제출",
        fileName,
        submittedAt: new Date().toLocaleString("ko-KR"),
      },
    }));
    setOpenSubmitId(null);
  }

  function addComment(itemId: string) {
    const text = commentInputs[itemId]?.trim();

    if (!text) {
      return;
    }

    setComments((items) => ({
      ...items,
      [itemId]: [
        ...(items[itemId] ?? []),
        { text, createdAt: new Date().toLocaleString("ko-KR") },
      ],
    }));
    setCommentInputs((items) => ({ ...items, [itemId]: "" }));
  }

  function shareItem(item: BoardItem) {
    const text = `[NTRANET] ${item.title}`;
    void navigator.clipboard?.writeText(text);
  }

  function renderBoardCard(item: BoardItem, compact = false) {
    const isAssignment = item.type === "과제";
    const submitted = submissions[item.id]?.status === "submitted";
    const liked = likedIds.includes(item.id);
    const scrapped = scrapIds.includes(item.id);
    const itemComments = comments[item.id] ?? [];

    return (
      <article
        key={item.id}
        className="border border-zinc-200 bg-white p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="bg-zinc-950 px-2.5 py-1 text-[11px] font-black text-white">
            {item.type}
          </span>
          {item.mandatory ? (
            <span className="border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-black text-rose-700">
              필독
            </span>
          ) : null}
          <span className="ml-auto text-xs font-semibold text-zinc-500">
            {item.postedAt}
          </span>
        </div>

        <h3 className="mt-4 text-xl font-black leading-snug tracking-normal">
          {item.title}
        </h3>
        <div className="mt-2 text-sm font-semibold text-zinc-500">
          {item.author}
        </div>

        {isAssignment ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm">
            <span className="font-black">제출기한 :</span>
            <span className="text-zinc-700">
              {formatDateTimeLabel(item.dueAt, item.dueLabel)}
            </span>
            <span
              className={`ml-auto px-2 py-1 text-xs font-black ${
                submitted
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-zinc-950 text-white"
              }`}
            >
              {submitted ? "과제제출완료" : "과제제출하기"}
            </span>
          </div>
        ) : null}

        <p className="mt-4 text-sm leading-6 text-zinc-600">{item.summary}</p>
        {!compact && item.details?.length ? (
          <ul className="mt-3 space-y-2 text-sm leading-6 text-zinc-600">
            {item.details.map((detail) => (
              <li key={detail} className="border-l-2 border-zinc-200 pl-3">
                {detail}
              </li>
            ))}
          </ul>
        ) : null}

        {item.attachments?.length ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {item.attachments.map((attachment) => (
              <button
                key={attachment}
                type="button"
                className="flex h-9 items-center gap-2 border border-zinc-300 px-3 text-xs font-bold transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
              >
                <Paperclip size={14} />
                {attachment}
              </button>
            ))}
          </div>
        ) : null}

        {isAssignment && openSubmitId === item.id ? (
          <div className="mt-4 border border-zinc-200 bg-[#fbfcfe] p-4">
            <textarea
              value={submissionDrafts[item.id] ?? ""}
              onChange={(event) =>
                setSubmissionDrafts((items) => ({
                  ...items,
                  [item.id]: event.target.value,
                }))
              }
              className="min-h-24 w-full resize-none border border-zinc-300 bg-white p-3 text-sm outline-none focus:border-zinc-950"
              placeholder="제출 메모, 링크, 답변 요약을 입력하세요."
            />
            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex h-10 cursor-pointer items-center gap-2 border border-zinc-300 bg-white px-3 text-xs font-bold transition hover:border-zinc-950">
                <Upload size={15} />
                파일 선택
                <input
                  type="file"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) {
                      setFileNames((items) => ({
                        ...items,
                        [item.id]: file.name,
                      }));
                    }
                  }}
                />
              </label>
              <div className="min-w-0 flex-1 truncate text-xs text-zinc-500">
                {fileNames[item.id] ?? "선택된 파일 없음"}
              </div>
              <button
                type="button"
                onClick={() => submitAssignment(item)}
                className="flex h-10 items-center justify-center gap-2 bg-zinc-950 px-4 text-xs font-black text-white transition hover:bg-zinc-800"
              >
                <CheckCircle2 size={15} />
                제출 저장
              </button>
            </div>
          </div>
        ) : null}

        {isAssignment && submitted ? (
          <div className="mt-4 border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
            제출됨 · {submissions[item.id]?.submittedAt}
            {submissions[item.id]?.fileName ? (
              <span> · {submissions[item.id]?.fileName}</span>
            ) : null}
          </div>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-4">
          {isAssignment ? (
            <button
              type="button"
              onClick={() =>
                setOpenSubmitId((current) =>
                  current === item.id ? null : item.id,
                )
              }
              className="flex h-9 items-center gap-2 border border-zinc-300 px-3 text-xs font-black transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
            >
              <Upload size={14} />
              {submitted ? "제출 수정" : "과제 제출"}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => toggleListItem(item.id, setLikedIds)}
            className={`flex h-9 items-center gap-2 border px-3 text-xs font-black transition ${
              liked
                ? "border-rose-500 bg-rose-500 text-white"
                : "border-zinc-300 hover:border-zinc-950"
            }`}
          >
            <Heart size={14} />
            좋아요
          </button>
          <button
            type="button"
            onClick={() => toggleListItem(item.id, setScrapIds)}
            className={`flex h-9 items-center gap-2 border px-3 text-xs font-black transition ${
              scrapped
                ? "border-amber-400 bg-amber-300 text-zinc-950"
                : "border-zinc-300 hover:border-zinc-950"
            }`}
          >
            <Star size={14} />
            스크랩
          </button>
          <button
            type="button"
            onClick={() => shareItem(item)}
            className="flex h-9 items-center gap-2 border border-zinc-300 px-3 text-xs font-black transition hover:border-zinc-950"
          >
            <Share2 size={14} />
            공유
          </button>
          <span className="ml-auto text-xs font-semibold text-zinc-500">
            댓글 {itemComments.length}
          </span>
        </div>

        {!compact ? (
          <div className="mt-4">
            {itemComments.length ? (
              <div className="mb-3 space-y-2">
                {itemComments.map((comment, index) => (
                  <div
                    key={`${comment.createdAt}-${index}`}
                    className="bg-zinc-50 px-3 py-2 text-sm"
                  >
                    <div className="text-xs text-zinc-500">
                      {comment.createdAt}
                    </div>
                    <div className="mt-1 leading-6">{comment.text}</div>
                  </div>
                ))}
              </div>
            ) : null}
            <div className="flex gap-2">
              <input
                value={commentInputs[item.id] ?? ""}
                onChange={(event) =>
                  setCommentInputs((items) => ({
                    ...items,
                    [item.id]: event.target.value,
                  }))
                }
                className="h-10 min-w-0 flex-1 border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
                placeholder="댓글을 남겨주세요."
              />
              <button
                type="button"
                onClick={() => addComment(item.id)}
                disabled={!commentInputs[item.id]?.trim()}
                className="flex h-10 items-center gap-2 bg-zinc-950 px-4 text-xs font-black text-white transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:bg-zinc-300"
              >
                <Send size={14} />
                등록
              </button>
            </div>
          </div>
        ) : null}
      </article>
    );
  }

  return (
    <main className="grid-field-light min-h-screen bg-[#f4f6fa] text-zinc-950">
      <ActivityHeartbeat page="/" />
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 border-r border-zinc-200 bg-white xl:block">
        <div className="flex h-full flex-col">
          <div className="grid-field-dark border-b border-zinc-800 p-6 text-white">
            <BrandMark dark />
            <div className="brand-gradient mt-6 h-1 w-24" />
            <p className="mt-5 text-xs leading-6 text-white/62">
              공지, 과제, 학사일정, 자료 제출을 한 화면에서 확인하는 공식
              학교 운영 워크스페이스입니다.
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
                  인증된 NTRANET 사용자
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
              <div className="hidden text-xs font-semibold text-zinc-500 md:block">
                넥스트챌린지스쿨 공식 인트라넷
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="hidden items-center gap-2 border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-600 md:flex">
                <Bell size={15} />
                새 소식 {boardItems.length}건
              </div>
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="brand-display flex h-9 items-center gap-2 border border-zinc-300 px-3 text-[11px] font-black uppercase tracking-[0.14em] transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
                >
                  <LockKeyhole size={15} />
                  로그아웃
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
            <section className="mx-auto w-full max-w-[1920px] px-4 py-4 md:px-8 md:py-6 2xl:px-10">
              <div className="grid gap-5 lg:grid-cols-[minmax(0,1.35fr)_minmax(360px,0.65fr)] 2xl:grid-cols-[minmax(0,1.45fr)_minmax(430px,0.55fr)]">
                <div className="relative min-h-[320px] overflow-hidden bg-zinc-950 p-5 text-white shadow-[0_24px_60px_rgba(8,9,13,0.18)] md:min-h-[360px] md:p-7 2xl:min-h-[400px] 2xl:p-8">
                  <div className="absolute inset-0 grid-field opacity-75" />
                  <div className="brand-gradient absolute left-0 top-0 h-1 w-full" />
                  <Image
                    src="/brand/ncs-logo-basic.png"
                    alt="Next Challenge School CI"
                    fill
                    priority
                    sizes="(min-width: 1536px) 900px, (min-width: 1024px) 65vw, 100vw"
                    className="object-contain object-right opacity-[0.15] mix-blend-screen"
                  />
                  <div className="relative z-10 flex h-full min-h-[280px] flex-col justify-between gap-6 md:min-h-[310px]">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="brand-display text-[11px] font-black uppercase tracking-[0.24em] text-cyan-200">
                          Official Operations Center
                        </p>
                        <h1 className="mt-4 max-w-3xl text-3xl font-black leading-[1.12] tracking-normal md:text-5xl">
                          오늘의 공지와 과제를
                          <br className="hidden sm:block" />
                          한 번에 확인합니다
                        </h1>
                        <p className="mt-4 max-w-xl text-sm leading-6 text-white/68">
                          HiClass에 올라온 최근 소식 구조를 반영해 공지,
                          과제제출, 댓글, 스크랩, 첨부자료, 학사일정을 같은
                          화면에서 다룰 수 있게 정리했습니다.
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
                      {[
                        ["새 소식", `${boardItems.length}건`],
                        ["미제출 과제", `${assignmentItems.length - submittedCount}건`],
                        ["이번 주 마감", `${dueSoonItems.length}건`],
                      ].map(([label, value]) => (
                        <div
                          key={label}
                          className="min-w-0 border border-white/14 bg-white/[0.035] p-3 backdrop-blur"
                        >
                          <div className="brand-gradient mb-3 h-1.5 w-10" />
                          <div className="text-[11px] font-bold text-white/58">
                            {label}
                          </div>
                          <div className="mt-2 text-xl font-black">{value}</div>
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
                      ["공지 동기화", "정상", "100%"],
                      ["과제 제출함", "활성", `${submittedCount}/${assignmentItems.length}`],
                      ["댓글/스크랩", "로컬 저장", "Active"],
                      ["학사 캘린더", "월 이동 가능", monthLabel],
                    ].map(([label, status, value]) => (
                      <div
                        key={label}
                        className="flex items-center justify-between border-b border-zinc-100 pb-4 last:border-0"
                      >
                        <div>
                          <div className="text-sm font-bold">{label}</div>
                          <div className="mt-1 text-xs text-zinc-500">
                            {status}
                          </div>
                        </div>
                        <div className="text-lg font-black">{value}</div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-5 bg-zinc-950 p-4 text-white">
                    <div className="text-[11px] font-black uppercase tracking-[0.2em] text-cyan-200">
                      다음 확인 항목
                    </div>
                    <p className="mt-3 text-sm leading-6 text-white/78">
                      6월 2일 중국어 워크시트, 6월 3일 Week 13 과제, 6월
                      4-5일 공통반/12주차 과제 마감을 우선 확인하세요.
                    </p>
                  </div>
                </div>
              </div>
            </section>

            <section className="mx-auto grid w-full max-w-[1920px] gap-5 px-4 pb-6 md:px-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(340px,0.8fr)] 2xl:px-10">
              <div>
                <div className="mb-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div>
                    <h2 className="text-2xl font-black">내 소식</h2>
                    <p className="mt-1 text-sm text-zinc-500">
                      최근 3개월 소식을 종류별로 모아봅니다.
                    </p>
                  </div>
                  <label className="flex h-11 min-w-0 items-center gap-3 border border-zinc-300 bg-white px-3 md:w-80">
                    <Search size={17} className="text-zinc-500" />
                    <input
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="제목, 선생님, 내용 검색"
                      className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                    />
                  </label>
                </div>
                <div className="mb-4 flex gap-2 overflow-x-auto">
                  {filterTabs.map((filter) => (
                    <button
                      key={filter}
                      type="button"
                      onClick={() => setActiveFilter(filter)}
                      className={`h-9 shrink-0 border px-3 text-xs font-black transition ${
                        activeFilter === filter
                          ? "border-zinc-950 bg-zinc-950 text-white"
                          : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-950"
                      }`}
                    >
                      {filter}
                    </button>
                  ))}
                </div>
                <div className="space-y-4">
                  {filteredBoardItems.map((item) => renderBoardCard(item))}
                </div>
              </div>

              <aside className="space-y-4">
                <div className="border border-zinc-200 bg-white p-5">
                  <h3 className="text-xl font-black">다가오는 마감</h3>
                  <div className="mt-4 space-y-3">
                    {dueSoonItems.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveView("assignments");
                          setOpenSubmitId(item.id);
                        }}
                        className="w-full border border-zinc-200 p-3 text-left transition hover:border-zinc-950 hover:bg-zinc-50"
                      >
                        <div className="text-sm font-black">{item.title}</div>
                        <div className="mt-2 text-xs text-zinc-500">
                          {formatDateTimeLabel(item.dueAt)}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
                <div className="border border-zinc-200 bg-white p-5">
                  <h3 className="text-xl font-black">스크랩</h3>
                  <div className="mt-4 space-y-2">
                    {scrapIds.length ? (
                      boardItems
                        .filter((item) => scrapIds.includes(item.id))
                        .map((item) => (
                          <div key={item.id} className="bg-zinc-50 p-3 text-sm">
                            {item.title}
                          </div>
                        ))
                    ) : (
                      <div className="bg-zinc-50 p-4 text-sm text-zinc-500">
                        아직 스크랩한 게시물이 없습니다.
                      </div>
                    )}
                  </div>
                </div>
              </aside>
            </section>
          </>
        ) : null}

        {activeView === "calendar" ? (
          <section className="mx-auto grid w-full max-w-[1920px] gap-5 px-4 py-4 md:px-8 md:py-6 xl:grid-cols-[minmax(0,1.35fr)_minmax(360px,0.65fr)] 2xl:grid-cols-[minmax(0,1.45fr)_minmax(430px,0.55fr)] 2xl:px-10">
            <div className="border border-zinc-200 bg-white p-5">
              <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                <div className="flex items-center gap-3">
                  <CalendarDays size={22} />
                  <div>
                    <h2 className="text-2xl font-black">학사 달력</h2>
                    <p className="mt-1 text-sm text-zinc-500">{monthLabel}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="이전 달"
                    onClick={() => moveMonth(-1)}
                    className="flex h-10 w-10 items-center justify-center border border-zinc-300 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
                  >
                    <ChevronLeft size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const today = new Date();
                      setMonthCursor(today);
                      setSelectedDateKey(dateKey(today));
                    }}
                    className="h-10 border border-zinc-300 px-3 text-xs font-black transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
                  >
                    오늘
                  </button>
                  <button
                    type="button"
                    aria-label="다음 달"
                    onClick={() => moveMonth(1)}
                    className="flex h-10 w-10 items-center justify-center border border-zinc-300 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
                  >
                    <ChevronRight size={18} />
                  </button>
                  <div className="hidden border border-zinc-200 bg-zinc-50 px-3 py-2 text-right text-xs font-semibold text-zinc-600 md:block">
                    {liveTimeLabel}
                  </div>
                </div>
              </div>
              <div className="mt-6 grid grid-cols-7 border-l border-t border-zinc-200">
                {weekdayLabels.map((day) => (
                  <div
                    key={day}
                    className="border-b border-r border-zinc-200 bg-zinc-50 px-2 py-2 text-center text-[11px] font-black text-zinc-500"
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
                            key={event.id}
                            className={`truncate text-[11px] font-bold ${
                              isSelected ? "text-white/82" : "text-zinc-600"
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
                            +{dayEvents.length - 2}개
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
                  선택한 날짜
                </p>
                <h3 className="mt-2 text-2xl font-black">
                  {new Intl.DateTimeFormat("ko-KR", {
                    month: "long",
                    day: "numeric",
                    weekday: "long",
                  }).format(selectedDate)}
                </h3>
              </div>
              {selectedEvents.length ? (
                selectedEvents.map((event) => (
                  <div
                    key={event.id}
                    className="grid gap-3 border-b border-zinc-100 p-5 last:border-0 md:grid-cols-[76px_1fr]"
                  >
                    <div className="font-mono text-sm font-black">
                      {event.time}
                    </div>
                    <div>
                      <div className="font-black">{event.title}</div>
                      <div className="mt-1 text-sm text-zinc-500">
                        {event.source}
                      </div>
                      <div className="mt-3 inline-flex bg-zinc-950 px-2 py-1 text-xs font-black text-white">
                        {event.type}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className="p-8 text-sm text-zinc-500">
                  선택한 날짜에는 등록된 일정이 없습니다.
                </div>
              )}
            </div>
          </section>
        ) : null}

        {activeView === "assignments" ? (
          <section className="mx-auto grid w-full max-w-[1920px] gap-5 px-4 py-4 md:px-8 md:py-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(340px,0.85fr)] 2xl:px-10">
            <div className="space-y-4">
              <div className="border border-zinc-200 bg-white p-5">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div>
                    <h2 className="text-2xl font-black">과제 제출함</h2>
                    <p className="mt-1 text-sm text-zinc-500">
                      HiClass처럼 제출 메모와 파일명을 저장하고 제출완료
                      상태를 확인할 수 있습니다.
                    </p>
                  </div>
                  <div className="text-sm font-black">
                    제출완료 {submittedCount}/{assignmentItems.length}
                  </div>
                </div>
              </div>
              {assignmentItems.map((item) => renderBoardCard(item))}
            </div>
            <aside className="space-y-4">
              <div className="border border-zinc-200 bg-white p-5">
                <h3 className="text-xl font-black">제출 체크리스트</h3>
                <div className="mt-4 space-y-3">
                  {assignmentItems.map((item) => {
                    const submitted = submissions[item.id]?.status === "submitted";
                    return (
                      <div
                        key={item.id}
                        className="flex items-start gap-3 border-b border-zinc-100 pb-3 last:border-0"
                      >
                        <div
                          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center border ${
                            submitted
                              ? "border-emerald-500 bg-emerald-500 text-white"
                              : "border-zinc-300 text-zinc-400"
                          }`}
                        >
                          <CheckCircle2 size={15} />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold">
                            {item.title}
                          </div>
                          <div className="mt-1 text-xs text-zinc-500">
                            {formatDateTimeLabel(item.dueAt, item.dueLabel)}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </aside>
          </section>
        ) : null}

        {activeView === "resources" ? (
          <section className="mx-auto grid w-full max-w-[1920px] gap-5 px-4 py-4 md:px-8 md:py-6 lg:grid-cols-[minmax(340px,0.75fr)_minmax(0,1.25fr)] 2xl:px-10">
            <div className="border border-zinc-200 bg-white p-5">
              <div className="flex items-center gap-3">
                <FileText size={22} />
                <h2 className="text-2xl font-black">자료 검색</h2>
              </div>
              <label className="mt-5 flex h-12 items-center gap-3 border border-zinc-300 bg-white px-4">
                <Search size={18} className="text-zinc-500" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="자료명, 유형, 담당자 검색"
                  className="w-full bg-transparent text-sm outline-none"
                />
              </label>
            </div>
            <div className="border border-zinc-200 bg-white">
              {filteredResources.map((resource) => (
                <div
                  key={resource.title}
                  className="grid gap-2 border-b border-zinc-100 p-5 last:border-0 md:grid-cols-[1fr_150px_160px]"
                >
                  <div className="font-bold">{resource.title}</div>
                  <div className="text-xs font-black text-zinc-500">
                    {resource.category}
                  </div>
                  <div className="text-sm text-zinc-500">{resource.owner}</div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {activeView === "people" ? (
          <section className="mx-auto grid w-full max-w-[1920px] gap-5 px-4 py-4 md:px-8 md:py-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(380px,0.9fr)] 2xl:px-10">
            <div className="border border-zinc-200 bg-white p-5">
              <div className="flex items-center gap-3">
                <Users size={22} />
                <h2 className="text-2xl font-black">연락처</h2>
              </div>
              <div className="mt-5 grid gap-3 md:grid-cols-2">
                {people.map((person) => (
                  <div key={person.name} className="border border-zinc-200 p-4">
                    <div className="font-black">{person.name}</div>
                    <div className="mt-2 text-sm text-zinc-500">
                      {person.role}
                    </div>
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
                <h2 className="text-2xl font-black">건의함</h2>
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
                  placeholder="개선 제안, 수업 피드백, 운영 건의를 남겨주세요."
                />
                <button
                  type="submit"
                  className="mt-3 flex h-11 w-full items-center justify-center gap-2 bg-zinc-950 px-4 text-sm font-bold text-white transition hover:bg-zinc-800"
                >
                  <MessageSquarePlus size={17} />
                  등록
                </button>
              </form>
              <div className="mt-5 max-h-52 space-y-3 overflow-auto thin-scrollbar">
                {feedbackItems.length ? (
                  feedbackItems.map((item, index) => (
                    <div
                      key={`${item.createdAt}-${index}`}
                      className="bg-zinc-50 p-3"
                    >
                      <div className="text-xs text-zinc-500">
                        {item.createdAt}
                      </div>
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
            <div className="font-semibold">NC SCHOOL INTERNAL</div>
            <div>Next Challenge School operational intranet. Indexing disabled.</div>
          </div>
        </footer>
      </div>
    </main>
  );
}
