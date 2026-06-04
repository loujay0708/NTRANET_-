"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Dispatch, FormEvent, MouseEvent, ReactNode, SetStateAction } from "react";
import { prepare, layout } from "@chenglou/pretext";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  ExternalLink,
  FileText,
  FolderOpen,
  Globe2,
  ImageIcon,
  LayoutDashboard,
  LoaderCircle,
  LockKeyhole,
  Megaphone,
  Menu,
  MessageCircle,
  Search,
  Send,
  Sparkles,
  Trophy,
  Upload,
  UserCircle,
  Users,
  X,
} from "lucide-react";
import {
  createTeacherEventAction,
  createTeacherPostAction,
  createTeacherResourceAction,
} from "@/app/intranet/actions";
import { logoutAction } from "@/app/login/actions";
import type { SessionUser } from "@/lib/access-policy";
import {
  fallbackContestOpportunities,
  type ContestOpportunity,
} from "@/lib/contest-opportunities";
import type {
  IntranetEventRecord,
  IntranetPostRecord,
  IntranetResourceRecord,
} from "@/lib/intranet-content-types";
import {
  masterclassSpeakerResearch,
  type MasterclassSpeakerResearch,
} from "@/lib/masterclass-research";
import { studentDirectoryNames } from "@/lib/student-roster";
import { ActivityHeartbeat } from "./activity-heartbeat";
import { BrandMark } from "./brand-mark";
import { EasterEggTrigger } from "./easter-egg-trigger";
import { RepresentativeConsoleTrigger } from "./representative-console-trigger";
import { WolfModelScene, type WolfInteractionMode } from "./wolf-model-scene";

type IntranetDashboardProps = {
  user: SessionUser;
  archiveEntryTarget?: {
    id: string;
    label: string;
    clickCount: number;
  };
  initialTeacherPosts?: IntranetPostRecord[];
  initialTeacherEvents?: IntranetEventRecord[];
  initialTeacherResources?: IntranetResourceRecord[];
};

type ViewId =
  | "home"
  | "planner"
  | "calendar"
  | "assignments"
  | "projects"
  | "resources"
  | "masterclass"
  | "contests"
  | "people"
  | "profile"
  | "manage";

const mobilePrimaryNavIds: ViewId[] = [
  "home",
  "assignments",
  "calendar",
  "resources",
];

const masterclassResearchEditorName = "안가범";

type ScheduleCell = {
  subject: string;
  teacher?: string;
  room?: string;
  category?: "common" | "global" | "startup" | "tech" | "master" | "external" | "break";
  groupLabel?: "공통" | "선택" | "기본" | "심화" | "EN";
};

type BoardItem = IntranetPostRecord;

type CalendarEvent = IntranetEventRecord;

type CalendarViewMode = "month" | "week" | "day" | "agenda";

type Contest = ContestOpportunity;

type ResourceFolder = {
  id: string;
  subject: string;
  teacher: string;
  shortLabel?: string;
  room: string;
  description: string;
  count: number;
};

type FeedbackItem = {
  id: string;
  ownerId: string;
  author: string;
  text: string;
  createdAt: string;
};

type WolfAssistantMessage = {
  id: string;
  role: "assistant" | "user";
  content: string;
  provider?: string;
};

type TeacherResourceUpload = IntranetResourceRecord;

type FilePreview = {
  id: string;
  title: string;
  fileName: string;
  url?: string;
  mimeType?: string;
  note?: string;
};

type CourseCatalogItem = {
  id: string;
  subject: string;
  teacher: string;
  shortLabel?: string;
  room: string;
  category: Exclude<NonNullable<ScheduleCell["category"]>, "break">;
  description: string;
};

type MasterclassItem = {
  id: string;
  title: string;
  speaker: string;
  role: string;
  date: string;
  location: string;
  posterUrl: string;
  summary: string;
  sourceUrl: string;
  links: { label: string; url: string }[];
};

type ProjectKind =
  | "startup-team"
  | "startup-personal"
  | "academic-research"
  | "masterclass-repository"
  | "field-trip-portfolio"
  | "growth-record";

type ProjectVisibility = "public" | "private";

type StudentProject = {
  id: string;
  kind: ProjectKind;
  title: string;
  owner: string;
  summary: string;
  progress: number;
  visibility: ProjectVisibility;
  members: string[];
  links: { label: string; url: string }[];
  updatedAt: string;
  relatedMasterclassId?: string;
};

type TextFit = {
  className: string;
  lineClamp: string;
};

type CellAlignment = "left" | "center" | "right";

type CellStyle = {
  fill?: string;
  color?: string;
  size?: string;
  align?: CellAlignment;
  bold?: boolean;
};

type MergeSpan = {
  rows: number;
  cols: number;
};

type ScheduleTone = "cyan" | "rose" | "amber" | "mint";

type CardNewsSlide = {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  bullets: string[];
  footer: string;
  accent: string;
  backgroundPrompt: string;
  backgroundImageUrl?: string;
};

type CardNewsSpec = {
  id: string;
  sessionId: string;
  provider: "local-llm" | "fallback";
  providerLabel: string;
  generatedAt: string;
  slides: CardNewsSlide[];
  notes: string[];
  comfy: {
    enabled: boolean;
    endpoint: string;
    workflowQueued: boolean;
    promptIds: string[];
    message: string;
  };
};

const navBase = [
  { id: "home", label: "홈", icon: LayoutDashboard },
  { id: "planner", label: "플래너", icon: CalendarDays },
  { id: "calendar", label: "달력", icon: CalendarDays },
  { id: "assignments", label: "과제", icon: ClipboardList },
  { id: "projects", label: "프로젝트", icon: BookOpen },
  { id: "resources", label: "자료실", icon: FileText },
  { id: "masterclass", label: "Masterclass", icon: Award },
  { id: "contests", label: "대회·공모전", icon: Trophy },
  { id: "people", label: "구성원", icon: Users },
  { id: "manage", label: "운영", icon: Megaphone },
] satisfies { id: ViewId; label: string; icon: typeof LayoutDashboard }[];

const teacherContacts = [
  { name: "김영록", role: "이사장", email: "youngrok.kim@ntranet.local" },
  { name: "최진교", role: "교장", email: "jingyo.choi@ntranet.local" },
  { name: "변문주", role: "교감", email: "moonju.byeon@ntranet.local" },
  { name: "최정인", role: "교사", email: "jungin.choi@ntranet.local" },
  { name: "이성우", role: "부장", email: "sungwoo.lee@ntranet.local" },
  { name: "임소연", role: "교사", email: "soyeon.lim@ntranet.local" },
  { name: "정효진", role: "교사", email: "hyojin.jeong@ntranet.local" },
  { name: "강린아", role: "교사", email: "rina.kang@ntranet.local" },
  { name: "최혜인", role: "교사", email: "hyein.choi@ntranet.local" },
  { name: "문성준", role: "교사", email: "sungjun.moon@ntranet.local" },
  { name: "남지수", role: "교사", email: "jisu.nam@ntranet.local" },
  { name: "김민지", role: "교사", email: "minji.kim@ntranet.local" },
  { name: "Jannat Shrey", role: "교사", email: "jannat.shrey@ntranet.local" },
  { name: "Mohammed Iqbal Khazi", role: "교사", email: "mohammed.khazi@ntranet.local" },
  { name: "Ahmadova Rahil", role: "교사", email: "rahil.ahmadova@ntranet.local" },
];

const studentDirectory = studentDirectoryNames;

const projectKinds = [
  {
    id: "startup-team",
    label: "스타트업 팀프로젝트",
    description: "팀원 초대, 공개 범위, 진행률, 실행 링크를 함께 관리합니다.",
  },
  {
    id: "startup-personal",
    label: "스타트업 개인프로젝트",
    description: "개인 MVP와 비즈니스 모델 검증 기록을 정리합니다.",
  },
  {
    id: "academic-research",
    label: "학술연구",
    description: "개인 연구 질문, 자료, 산출물을 프로젝트처럼 관리합니다.",
  },
  {
    id: "masterclass-repository",
    label: "Masterclass 저장소",
    description: "완료된 마스터클래스를 선택해 후기와 정리글을 남깁니다.",
  },
  {
    id: "field-trip-portfolio",
    label: "현장체험학습 포트폴리오",
    description: "방문 전 조사, 현장 메모, 사후 보고서를 투고형으로 저장합니다.",
  },
  {
    id: "growth-record",
    label: "개인 성장 기록",
    description: "Go Getter, 독서토론, 캠프 기록을 성장 포트폴리오로 묶습니다.",
  },
] satisfies { id: ProjectKind; label: string; description: string }[];

const initialProjects: StudentProject[] = [
  {
    id: "team-ai-campus",
    kind: "startup-team",
    title: "AI 캠퍼스 생활 비서",
    owner: "김안석",
    summary: "공지, 과제, 일정 정보를 학생별로 재정렬하는 교내 AI 워크스페이스 MVP입니다.",
    progress: 42,
    visibility: "public",
    members: ["김안석", "황준민", "백준서"],
    links: [
      { label: "GitHub", url: "https://github.com/Cozystone/NTRANET" },
      { label: "Prototype", url: "https://ntranet.vercel.app" },
    ],
    updatedAt: "2026-06-03",
  },
  {
    id: "personal-bio-market",
    kind: "startup-personal",
    title: "바이오 시장 리서치 노트",
    owner: "김민재",
    summary: "TECH BIO 수업 기반으로 바이오 스타트업 시장과 규제 구조를 정리합니다.",
    progress: 28,
    visibility: "private",
    members: ["김민재"],
    links: [],
    updatedAt: "2026-06-02",
  },
  {
    id: "research-ai-ethics",
    kind: "academic-research",
    title: "생성형 AI 윤리 쟁점 분석",
    owner: "박은우",
    summary: "책임, 투명성, 저작권 쟁점을 중심으로 사례 기반 연구를 진행합니다.",
    progress: 35,
    visibility: "public",
    members: [],
    links: [],
    updatedAt: "2026-06-01",
  },
  {
    id: "repo-song-yuri",
    kind: "masterclass-repository",
    title: "송유리 부사장 Masterclass 정리",
    owner: "김안석",
    summary: "Agentic AI 시대의 인텔 AI 비전과 기업가적 선택지를 정리합니다.",
    progress: 20,
    visibility: "public",
    members: [],
    links: [],
    updatedAt: "2026-06-03",
    relatedMasterclassId: "song-yuri-intel",
  },
  {
    id: "field-campus-portfolio",
    kind: "field-trip-portfolio",
    title: "현장체험학습 포트폴리오 초안",
    owner: "김안석",
    summary: "방문 목적, 사전 질문, 현장 관찰, 사후 회고를 한 문서로 구성합니다.",
    progress: 10,
    visibility: "private",
    members: [],
    links: [],
    updatedAt: "2026-06-03",
  },
  {
    id: "growth-go-getter",
    kind: "growth-record",
    title: "혁신가 스토리 성장 기록",
    owner: "김안석",
    summary: "Go Getter 기록을 개인 성장 포트폴리오로 축적합니다.",
    progress: 16,
    visibility: "private",
    members: [],
    links: [],
    updatedAt: "2026-06-03",
  },
];

const classDays = ["월", "화", "수", "목", "금"];

const classRows = [
  { label: "Go getter", time: "9:40~9:55" },
  { label: "1교시", time: "10:00~10:50" },
  { label: "2교시", time: "11:00~11:50" },
  { label: "점심", time: "11:50~1:10" },
  { label: "3교시", time: "1:10~2:00" },
  { label: "4교시", time: "2:10~3:00" },
  { label: "5교시", time: "3:10~4:00" },
  { label: "6교시", time: "4:10~5:00" },
  { label: "멘토링/상담", time: "5:00~5:30" },
];

function normalizeRosterName(name: string) {
  return name.replace(/[.\s,，]+/g, "").trim();
}

function rosterSet(names: string[]) {
  return new Set(names.map(normalizeRosterName));
}

const aiEcosystem1Students = rosterSet([
  "신태균",
  "이솔",
  "정문교",
  "정휘람",
  "김민재",
  "김소율",
  "김안석",
  "박대건",
  "배건홍",
  "김나윤",
  "박은우",
  "백준서",
  "임채율",
  "정희재",
  "황준민",
  "김지오",
]);

const english2Students = rosterSet([
  "김루아",
  "김민재",
  "김준우",
  "김찬우",
  "박은우",
  "신민준",
  "안가범",
  "이승준",
  "이지훈",
  "임채율",
  "정문교",
  "정휘람",
  "김안석",
]);

const startupPortfolio1Students = rosterSet([
  "김민재",
  "김소율",
  "김안석",
  "박대건",
  "박은우",
  "배건홍",
  "백준서",
  "신태균",
  "임채율",
  "정문교",
  "정휘람",
  "황준민",
  "김지오",
]);

const startupEcosystem1Students = rosterSet([
  "김민재",
  "김소율",
  "김안석",
  "박대건",
  "박은우",
  "배건홍",
  "백준서",
  "신태균",
  "임채율",
  "정문교",
  "정휘람",
  "황준민",
]);

function isRosterMember(userName: string, group: Set<string>) {
  return group.has(normalizeRosterName(userName));
}

const courseCatalog = [
  {
    id: "innovator-story",
    subject: "혁신가 스토리",
    teacher: "김영록",
    shortLabel: "Go Getter",
    room: "Go Getter",
    category: "common",
    description: "Go Getter 시간의 혁신가 스토리 기록과 토론 자료",
  },
  {
    id: "energy-resilience",
    subject: "Energy Resilience",
    teacher: "최진교",
    room: "Seminar Room",
    category: "common",
    description: "에너지 회복탄력성과 독서토론 연계 수업 자료",
  },
  {
    id: "deep-tech-project",
    subject: "Deep-Tech Project",
    teacher: "연사",
    room: "Tech Hall",
    category: "tech",
    description: "딥테크 프로젝트 공통 세션 자료와 발표 기록",
  },
  {
    id: "startup-ecosystem-1",
    subject: "스타트업 생태계의 이해 1",
    teacher: "최진교",
    shortLabel: "스생이1",
    room: "Startup Studio",
    category: "startup",
    description: "스타트업 생태계 구조, 사례 읽기, 발표 자료",
  },
  {
    id: "startup-ecosystem-2",
    subject: "스타트업 생태계의 이해 2",
    teacher: "이성우",
    shortLabel: "스생이2",
    room: "Startup Studio",
    category: "startup",
    description: "생태계 분석 심화, 팀별 리서치, 차시 과제",
  },
  {
    id: "ai-ecosystem-1",
    subject: "AI 기술산업생태계 1",
    teacher: "최정인",
    shortLabel: "AI1",
    room: "AI Lab",
    category: "tech",
    description: "AI 산업 구조, 기술 동향, 읽기자료와 레포트",
  },
  {
    id: "ai-ecosystem-2",
    subject: "AI 기술산업생태계 2",
    teacher: "최정인",
    shortLabel: "AI2",
    room: "AI Lab",
    category: "tech",
    description: "AI 산업 사례 분석과 토론형 차시 과제",
  },
  {
    id: "startup-portfolio-1",
    subject: "스타트업 포트폴리오 1",
    teacher: "이성우",
    shortLabel: "스업포1",
    room: "Project Lab",
    category: "startup",
    description: "포트폴리오, 고객검증, 팀별 보고서",
  },
  {
    id: "startup-portfolio-2",
    subject: "스타트업 포트폴리오 2",
    teacher: "이성우, 문성준",
    shortLabel: "스업포2",
    room: "Project Lab",
    category: "startup",
    description: "포트폴리오 심화, 발표자료, 검증 로그",
  },
  {
    id: "chinese",
    subject: "중국어 기초",
    teacher: "남지수",
    room: "Language Lab",
    category: "common",
    description: "단어시험, 워크시트, 차시별 강의안",
  },
  {
    id: "reading-discussion",
    subject: "독서토론",
    teacher: "정효진",
    room: "Reading Room",
    category: "common",
    description: "지정도서 발제, 토론 질문, 서평 과제",
  },
  {
    id: "business-model-1",
    subject: "스타트업 비즈니스모델의 이해 1",
    teacher: "위현정",
    shortLabel: "스비모1",
    room: "Business Lab",
    category: "startup",
    description: "비즈니스모델 캔버스, 시장 검증, 사례 분석",
  },
  {
    id: "business-model-2",
    subject: "스타트업 비즈니스모델의 이해 2",
    teacher: "김정수",
    shortLabel: "스비모2",
    room: "Business Lab",
    category: "startup",
    description: "비즈니스모델 심화, 수익 구조, 발표 자료",
  },
  {
    id: "overseas-expansion",
    subject: "한국기업의 해외진출전략",
    teacher: "라힐",
    shortLabel: "해외진출",
    room: "Global Desk",
    category: "global",
    description: "해외 시장 진입, 현지화, 글로벌 진출 전략 자료",
  },
  {
    id: "sdgs",
    subject: "SDGs",
    teacher: "김민지",
    room: "Impact Lab",
    category: "common",
    description: "지속가능발전목표와 사회문제 해결 프로젝트 자료",
  },
  {
    id: "global-tech-trend",
    subject: "글로벌 TECH 트렌드",
    teacher: "외부연사",
    room: "Tech Hall",
    category: "tech",
    description: "글로벌 기술 트렌드, 산업 사례, 연사 세션 자료",
  },
  {
    id: "bio",
    subject: "바이오",
    teacher: "모하메드",
    room: "Bio Lab",
    category: "tech",
    description: "바이오 산업 읽기자료, 실습 노트, 발표 과제",
  },
  {
    id: "political-entrepreneurship",
    subject: "정치학과 기업가정신",
    teacher: "최혜인",
    shortLabel: "정치기업가",
    room: "Seminar Room",
    category: "common",
    description: "정치학 관점의 기업가정신 사례와 토론 자료",
  },
  {
    id: "economic-entrepreneurship",
    subject: "경제기업가",
    teacher: "강린아",
    room: "Economy Room",
    category: "common",
    description: "경제 관점의 창업 사례, 읽기자료, 차시 과제",
  },
  {
    id: "tech",
    subject: "TECH",
    teacher: "연사",
    room: "Tech Hall",
    category: "tech",
    description: "외부 연사 TECH 세션 자료와 질문 기록",
  },
  {
    id: "english-1",
    subject: "영어 1",
    teacher: "임소연",
    shortLabel: "영어1",
    room: "Global Desk",
    category: "global",
    description: "영문 작성, 발표, 퀴즈 자료",
  },
  {
    id: "english-2",
    subject: "영어 2",
    teacher: "자넷",
    shortLabel: "영어2",
    room: "Global Desk",
    category: "global",
    description: "영어 토론, 발표, 리딩 과제",
  },
  {
    id: "english-common",
    subject: "영어공통",
    teacher: "임소연",
    room: "Global Desk",
    category: "common",
    description: "공통 영어 과제, 시험 공지, 보충 자료",
  },
  {
    id: "ai-ethics",
    subject: "AI윤리",
    teacher: "변문주",
    room: "AI Lab",
    category: "tech",
    description: "AI 윤리 쟁점, 토론문, 사례 분석 자료",
  },
  {
    id: "global-venture",
    subject: "Global Venture Ecosystem",
    teacher: "타잉",
    shortLabel: "글로벌벤처",
    room: "Global Desk",
    category: "global",
    description: "글로벌 벤처 생태계, 해외 사례, 영어 발표 자료",
  },
  {
    id: "ceo-masterclass",
    subject: "CEO/Masterclass",
    teacher: "CEO/Masterclass",
    room: "Masterclass Hall",
    category: "master",
    description: "CEO 및 초청 연사 세션 카드뉴스와 질의응답 자료",
  },
  {
    id: "field-trip",
    subject: "현장체험학습",
    teacher: "현장체험학습",
    room: "외부",
    category: "external",
    description: "현장체험학습 안내, 준비물, 후기 자료",
  },
  {
    id: "golf-class",
    subject: "골프 클래스",
    teacher: "외부",
    room: "외부",
    category: "external",
    description: "골프 클래스 일정, 준비물, 현장 안내 자료",
  },
  {
    id: "mentoring-office",
    subject: "멘토링 / 오피스",
    teacher: "멘토링",
    room: "Mentoring Room",
    category: "common",
    description: "멘토링 예약, 오피스아워 안내, 상담 자료",
  },
  {
    id: "thinking-bowl",
    subject: "생각의그릇",
    teacher: "캠프",
    room: "Camp Room",
    category: "common",
    description: "캠프형 사고 훈련, 글쓰기, 발표 자료",
  },
] satisfies CourseCatalogItem[];

function buildClassScheduleForUser(userName: string, showChoicePairs = false): ScheduleCell[][] {
  const takesAi1 = isRosterMember(userName, aiEcosystem1Students);
  const takesEnglish2 = isRosterMember(userName, english2Students);
  const takesPortfolio1 = isRosterMember(userName, startupPortfolio1Students);
  const takesEcosystem1 = isRosterMember(userName, startupEcosystem1Students);

  const englishCell = showChoicePairs
    ? {
        subject: "영어 1 / 영어 2",
        teacher: "임소연 / 자넷",
        category: "global" as const,
        groupLabel: "선택" as const,
      }
    : takesEnglish2
      ? {
          subject: "영어 2",
          teacher: "자넷",
          category: "global" as const,
          groupLabel: "선택" as const,
        }
      : {
          subject: "영어 1",
          teacher: "임소연",
          category: "global" as const,
          groupLabel: "선택" as const,
        };

  const tuesdayChoice = showChoicePairs
    ? {
        subject: "스타트업 생태계의 이해 1 / 스타트업 포트폴리오 2",
        teacher: "최진교 / 이성우, 문성준",
        category: "startup" as const,
        groupLabel: "선택" as const,
      }
    : takesEcosystem1
      ? {
          subject: "스타트업 생태계의 이해 1",
          teacher: "최진교",
          category: "startup" as const,
          groupLabel: "선택" as const,
        }
      : {
          subject: "스타트업 포트폴리오 2",
          teacher: "이성우, 문성준",
          category: "startup" as const,
          groupLabel: "선택" as const,
        };

  const wednesdayThirdChoice = showChoicePairs
    ? {
        subject: "AI 기술산업생태계 1 / 스타트업 생태계의 이해 2",
        teacher: "최정인 / 이성우",
        category: "tech" as const,
        groupLabel: "선택" as const,
      }
    : takesAi1
      ? {
          subject: "AI 기술산업생태계 1",
          teacher: "최정인",
          category: "tech" as const,
          groupLabel: "선택" as const,
        }
      : {
          subject: "스타트업 생태계의 이해 2",
          teacher: "이성우",
          category: "startup" as const,
          groupLabel: "선택" as const,
        };

  const wednesdayFifthChoice = showChoicePairs
    ? {
        subject: "스타트업 포트폴리오 1 / AI 기술산업생태계 2",
        teacher: "이성우 / 최정인",
        category: "startup" as const,
        groupLabel: "선택" as const,
      }
    : takesPortfolio1
      ? {
          subject: "스타트업 포트폴리오 1",
          teacher: "이성우",
          category: "startup" as const,
          groupLabel: "선택" as const,
        }
      : {
          subject: "AI 기술산업생태계 2",
          teacher: "최정인",
          category: "tech" as const,
          groupLabel: "선택" as const,
        };

  return [
    classDays.map(() => ({ subject: "혁신가 스토리", teacher: "김영록", category: "common", groupLabel: "공통" })),
    [
      { subject: "중국어 기초", teacher: "남지수", category: "common", groupLabel: "공통" },
      { subject: "Energy Resilience", teacher: "최진교 / 정효진", category: "common", groupLabel: "공통" },
      { subject: "Deep-Tech Project", teacher: "연사", category: "tech", groupLabel: "공통" },
      englishCell,
      { subject: "영어공통", teacher: "임소연", category: "common", groupLabel: "공통" },
    ],
    [
      { subject: "중국어 기초", teacher: "남지수", category: "common", groupLabel: "공통" },
      { subject: "Energy Resilience", teacher: "최진교 / 정효진", category: "common", groupLabel: "공통" },
      { subject: "Deep-Tech Project", teacher: "연사", category: "tech", groupLabel: "공통" },
      englishCell,
      { subject: "영어공통", teacher: "임소연", category: "common", groupLabel: "공통" },
    ],
    classDays.map(() => ({ subject: "LUNCH", category: "break" })),
    [
      { subject: "한국기업의 해외진출전략", teacher: "Ahmadova Rahil", category: "global", groupLabel: "EN" },
      tuesdayChoice,
      wednesdayThirdChoice,
      englishCell,
      { subject: "Global Venture Ecosystem", teacher: "타잉", category: "global", groupLabel: "EN" },
    ],
    [
      { subject: "한국기업의 해외진출전략", teacher: "Ahmadova Rahil", category: "global", groupLabel: "EN" },
      tuesdayChoice,
      wednesdayThirdChoice,
      englishCell,
      { subject: "멘토링 / 오피스", teacher: "멘토링", category: "common" },
    ],
    [
      { subject: "SDGs", teacher: "김민지", category: "common", groupLabel: "공통" },
      { subject: "글로벌 TECH 트렌드", teacher: "외부연사", category: "tech", groupLabel: "공통" },
      wednesdayFifthChoice,
      { subject: "CEO/Masterclass", teacher: "외부연사 / 현장체험학습", category: "master", groupLabel: "공통" },
      { subject: "골프 클래스", teacher: "외부", category: "external", groupLabel: "공통" },
    ],
    [
      { subject: "SDGs", teacher: "김민지", category: "common", groupLabel: "공통" },
      { subject: "글로벌 TECH 트렌드", teacher: "외부연사", category: "tech", groupLabel: "공통" },
      wednesdayFifthChoice,
      { subject: "CEO/Masterclass", teacher: "외부연사 / 현장체험학습", category: "master", groupLabel: "공통" },
      { subject: "골프 클래스", teacher: "외부", category: "external", groupLabel: "공통" },
    ],
    classDays.map(() => ({ subject: "멘토링/상담", category: "common" })),
  ];
}

const defaultClassSchedule = buildClassScheduleForUser("김안석");

function courseById(id: string) {
  const course = courseCatalog.find((item) => item.id === id);

  if (!course) {
    throw new Error(`Unknown course: ${id}`);
  }

  return course;
}

function makeCourseAssignment(
  courseId: string,
  title: string,
  due: string,
  summary: string,
  extra: Partial<Omit<BoardItem, "subject" | "teacher" | "title" | "summary">> = {},
): BoardItem {
  const course = courseById(courseId);

  return {
    id: extra.id ?? `assignment-${course.id}`,
    type: extra.type ?? "과제",
    subject: course.subject,
    teacher: course.teacher,
    title,
    date: extra.date ?? "2026-06-03",
    due: extra.due ?? due,
    summary,
    attachment: extra.attachment,
    required: extra.required,
    submitted: extra.submitted,
  };
}

const boardItems: BoardItem[] = [
  makeCourseAssignment("innovator-story", "혁신가 스토리 기록 작성", "2026-06-07", "Go Getter 시간에 다룬 혁신가 사례를 한 문단으로 정리합니다."),
  makeCourseAssignment("energy-resilience", "Energy Resilience 리딩 노트", "2026-06-09", "회복탄력성과 독서토론 핵심 질문을 함께 정리합니다."),
  makeCourseAssignment("deep-tech-project", "Deep-Tech Project 아이디어 메모", "2026-06-10", "딥테크 프로젝트 주제와 적용 산업을 간단히 정리합니다."),
  makeCourseAssignment("startup-ecosystem-1", "스타트업 생태계 구조 요약", "2026-06-10", "주요 이해관계자와 생태계 흐름을 도식화해 제출합니다.", { required: true }),
  makeCourseAssignment("startup-ecosystem-2", "사례 리서치 메모", "2026-06-11", "관심 스타트업 한 곳을 골라 생태계 관점으로 분석합니다."),
  makeCourseAssignment("ai-ecosystem-1", "AI 산업 플레이어 정리", "2026-06-12", "모델, 인프라, 응용 서비스의 관계를 표로 정리합니다.", { required: true }),
  makeCourseAssignment("ai-ecosystem-2", "AI 사례 토론 질문", "2026-06-13", "수업 전 읽기자료에서 토론 질문 3개를 준비합니다."),
  makeCourseAssignment("startup-portfolio-1", "포트폴리오 가설 검증계획", "2026-06-14", "문제, 고객, 검증 지표를 한 장 캔버스로 정리합니다."),
  makeCourseAssignment("startup-portfolio-2", "포트폴리오 개선 로그", "2026-06-15", "지난 피드백 이후 바뀐 가설과 자료를 업데이트합니다."),
  makeCourseAssignment("chinese", "단어시험 및 워크시트 제출", "2026-06-09", "단어시험 범위를 확인하고 워크시트를 정리해 제출합니다.", { attachment: "중국어_워크시트.pdf" }),
  makeCourseAssignment("reading-discussion", "발제문 초안", "2026-06-10", "지정 범위에서 핵심 문장과 토론 질문을 정리합니다."),
  makeCourseAssignment("business-model-1", "비즈니스모델 캔버스 1차", "2026-06-12", "문제, 고객군, 가치제안을 캔버스 형태로 작성합니다."),
  makeCourseAssignment("business-model-2", "수익 구조 개선안", "2026-06-13", "기존 모델의 수익 흐름과 비용 구조를 보완합니다."),
  makeCourseAssignment("overseas-expansion", "해외진출 시장 조사", "2026-06-16", "타깃 국가, 진입 장벽, 현지 파트너 후보를 정리합니다."),
  makeCourseAssignment("sdgs", "SDGs 문제정의 카드", "2026-06-16", "관심 있는 지속가능발전목표 하나를 골라 문제정의와 해결 아이디어를 작성합니다."),
  makeCourseAssignment("global-tech-trend", "글로벌 TECH 트렌드 브리프", "2026-06-17", "외부연사 세션에서 다룰 기술 트렌드와 질문을 사전 정리합니다."),
  makeCourseAssignment("bio", "바이오 산업 읽기자료 노트", "2026-06-11", "수업 읽기자료에서 핵심 용어와 질문을 정리합니다."),
  makeCourseAssignment("political-entrepreneurship", "정치기업가 사례 분석", "2026-06-12", "정치학 관점에서 기업가정신 사례를 분석합니다."),
  makeCourseAssignment("economic-entrepreneurship", "경제기업가 읽기노트", "2026-06-13", "시장 구조와 인센티브 관점으로 사례를 정리합니다."),
  makeCourseAssignment("tech", "TECH 세션 질문 준비", "2026-06-09", "초청 연사에게 질문할 기술, 시장, 진로 질문을 준비합니다."),
  makeCourseAssignment("english-1", "영어 발표 스크립트", "2026-06-10", "개인 프로젝트를 1분 영어 발표문으로 정리합니다."),
  makeCourseAssignment("english-2", "Reading response", "2026-06-10", "수업 리딩 자료에 대한 개인 답변과 질문을 작성합니다."),
  makeCourseAssignment("english-common", "공통 영어 퀴즈 준비", "2026-06-08", "공통반 퀴즈 범위를 복습하고 오답 노트를 작성합니다."),
  makeCourseAssignment("ai-ethics", "AI윤리 쟁점 토론문", "2026-06-17", "책임, 편향, 투명성 중 하나를 골라 논지를 작성합니다."),
  makeCourseAssignment("global-venture", "글로벌 벤처 생태계 맵", "2026-06-18", "한 국가의 벤처 생태계를 투자, 창업, 규제 기준으로 정리합니다."),
  makeCourseAssignment("ceo-masterclass", "CEO/Masterclass 사전 질문", "2026-06-18", "초청 세션 전 연사에게 묻고 싶은 질문을 제출합니다."),
  makeCourseAssignment("field-trip", "현장체험학습 사전 조사", "2026-06-19", "방문지와 관련 산업을 조사하고 관찰 포인트를 정리합니다."),
  makeCourseAssignment("golf-class", "골프 클래스 준비 체크", "2026-06-19", "장비, 복장, 이동 동선을 확인하고 개인 목표를 기록합니다."),
  makeCourseAssignment("mentoring-office", "멘토링 / 오피스 상담 메모", "2026-06-20", "상담하고 싶은 주제와 현재 진행 상황을 간단히 정리합니다."),
  makeCourseAssignment("thinking-bowl", "생각의그릇 캠프 저널", "2026-06-21", "캠프 활동 후 배운 점과 다음 행동을 기록합니다."),
];

const calendarEvents: CalendarEvent[] = [
  { id: "e1", title: "영어 2 Reading response 마감", date: "2026-06-10", time: "23:59", category: "마감", owner: "자넷" },
  { id: "e2", title: "공통 영어 퀴즈 준비 마감", date: "2026-06-08", time: "23:59", category: "마감", owner: "임소연" },
  { id: "e3", title: "주간 타운홀", date: "2026-06-05", time: "16:30", category: "내부행사", owner: "운영팀" },
  { id: "e4", title: "스타트업 포트폴리오 1 포트폴리오 리뷰", date: "2026-06-14", time: "15:00", category: "수업", owner: "이성우" },
  { id: "e5", title: "CEO/Masterclass", date: "2026-06-18", time: "14:00", category: "Masterclass", owner: "CEO/Masterclass" },
  { id: "e6", title: "현장체험학습", date: "2026-06-19", time: "15:00", category: "외부행사", owner: "현장체험학습" },
];

const contests: Contest[] = fallbackContestOpportunities();

const masterclassItems: MasterclassItem[] = [
  {
    id: "song-yuri-intel",
    title: "Agentic AI 시대의 인텔 AI 비전과 미래 사업주도하는 기업가 되기",
    speaker: "송유리",
    role: "인텔 코리아 부사장",
    date: "2026-06-04",
    location: "넥스트챌린지스쿨 캠퍼스, 이화여대길 59 2층",
    posterUrl: "/masterclass/song-yuri-masterclass.jpg",
    summary:
      "NCS Media ALL EVENT의 Master Class 공지와 공식 카드뉴스를 기준으로 등록했습니다.",
    sourceUrl: "https://www.ncschool.ai/media/?q=YToyOntzOjQ6InBhZ2UiO2k6MTtzOjEyOiJrZXl3b3JkX3R5cGUiO3M6MzoiYWxsIjt9&bmode=view&idx=171569140&t=board",
    links: [
      { label: "NCS 공식 공지", url: "https://www.ncschool.ai/media/?q=YToyOntzOjQ6InBhZ2UiO2k6MTtzOjEyOiJrZXl3b3JkX3R5cGUiO3M6MzoiYWxsIjt9&bmode=view&idx=171569140&t=board" },
      { label: "참가 신청", url: "https://docs.google.com/forms/d/e/1FAIpQLSdjI6TdnWPAImvA7Hk8IX9uRJr2H_E7nhvT-mlPZfeUe3FNlw/viewform" },
    ],
  },
  {
    id: "byeon-juyoung-igc",
    title: "글로벌 대학 진학과 국내 해외교육 시스템",
    speaker: "변주영",
    role: "인천글로벌캠퍼스운영재단 대표이사",
    date: "2026-04-16",
    location: "넥스트챌린지스쿨 캠퍼스",
    posterUrl: "/masterclass/byeon-juyoung-masterclass.jpg",
    summary: "인천글로벌캠퍼스와 글로벌 대학 진학 구조를 다룬 학부모 초청 Master Class입니다.",
    sourceUrl: "https://www.ncschool.ai/media/?q=YToyOntzOjQ6InBhZ2UiO2k6MTtzOjEyOiJrZXl3b3JkX3R5cGUiO3M6MzoiYWxsIjt9&bmode=view&idx=170649664&t=board",
    links: [
      { label: "NCS 공식 공지", url: "https://www.ncschool.ai/media/?q=YToyOntzOjQ6InBhZ2UiO2k6MTtzOjEyOiJrZXl3b3JkX3R5cGUiO3M6MzoiYWxsIjt9&bmode=view&idx=170649664&t=board" },
    ],
  },
  {
    id: "yoo-hee-dong-climate",
    title: "기후위기 시대, 알아야 할 사실들",
    speaker: "유희동",
    role: "전 대한민국 기상청장, 연세대학교 특임교수",
    date: "2026-03-10",
    location: "넥스트챌린지스쿨 캠퍼스",
    posterUrl: "/masterclass/yoo-hee-dong-masterclass.png",
    summary: "기후위기를 과학과 정책 관점에서 이해하는 NCS Master Class입니다.",
    sourceUrl: "https://www.ncschool.ai/media/?q=YToyOntzOjQ6InBhZ2UiO2k6MTtzOjEyOiJrZXl3b3JkX3R5cGUiO3M6MzoiYWxsIjt9&bmode=view&idx=170281112&t=board",
    links: [
      { label: "NCS 공식 공지", url: "https://www.ncschool.ai/media/?q=YToyOntzOjQ6InBhZ2UiO2k6MTtzOjEyOiJrZXl3b3JkX3R5cGUiO3M6MzoiYWxsIjt9&bmode=view&idx=170281112&t=board" },
    ],
  },
  {
    id: "geneva-stein-thinking",
    title: "How to Think Clearly: 세계가 주목하는 사고의 기술",
    speaker: "Geneva Stein",
    role: "Minerva University 교수",
    date: "2025-11-06",
    location: "넥스트챌린지스쿨 캠퍼스",
    posterUrl: "/masterclass/geneva-stein-masterclass.png",
    summary: "생각하는 방법을 훈련하는 NCS Master Class로, 문제 정의와 사고 구조화를 다룹니다.",
    sourceUrl: "https://www.ncschool.ai/Media/?bmode=view&idx=168492508",
    links: [
      { label: "NCS 공식 공지", url: "https://www.ncschool.ai/Media/?bmode=view&idx=168492508" },
    ],
  },
  {
    id: "jonathan-powers-context",
    title: "Reading Beneath the Surface: Using Context to Communicate Effectively",
    speaker: "Jonathan Powers",
    role: "Minerva University 교수",
    date: "2025-09-18",
    location: "넥스트챌린지스쿨 대강당",
    posterUrl: "/masterclass/jonathan-powers-masterclass.png",
    summary: "맥락을 읽고 해석하는 힘, 그리고 더 효과적으로 소통하는 방법을 다룬 특강입니다.",
    sourceUrl: "https://www.ncschool.ai/Media/?bmode=view&idx=167531140",
    links: [
      { label: "NCS 공식 공지", url: "https://www.ncschool.ai/Media/?bmode=view&idx=167531140" },
    ],
  },
];

const resourceFolders: ResourceFolder[] = courseCatalog.map((course) => ({
  id: course.id,
  subject: course.subject,
  teacher: course.teacher,
  shortLabel: course.shortLabel,
  room: course.room,
  description: course.description,
  count: boardItems.filter((item) => item.subject === course.subject).length,
}));

const eventTone = {
  내부행사: "bg-sky-50 text-sky-800 border-sky-200",
  외부행사: "bg-amber-50 text-amber-800 border-amber-200",
  Masterclass: "bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200",
  마감: "bg-rose-50 text-rose-800 border-rose-200",
  수업: "bg-emerald-50 text-emerald-800 border-emerald-200",
} satisfies Record<CalendarEvent["category"], string>;

const cellTone = {
  common: "bg-[#d9ead3]",
  global: "bg-[#cfe7e7]",
  startup: "bg-[#fce5cd]",
  tech: "bg-[#c9daf8]",
  master: "bg-[#fff2cc]",
  external: "bg-[#f4cccc]",
  break: "bg-[#f3f4f6]",
} satisfies Record<NonNullable<ScheduleCell["category"]>, string>;

function isTeacherAccount(user: SessionUser) {
  return /teacher|faculty|교사|선생|ops/i.test(user.role);
}

function isRepresentative(user: SessionUser) {
  return user.role === "Representative root admin" && user.scopes.includes("admin:manage");
}

function formatDate(value: string) {
  if (!value) {
    return "일정 확인 필요";
  }

  return new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(new Date(`${value}T00:00:00`));
}

function dDay(deadline: string) {
  if (!deadline) {
    return "일정 확인";
  }

  const today = new Date();
  const target = new Date(`${deadline}T00:00:00`);
  const diff = Math.ceil((target.getTime() - today.setHours(0, 0, 0, 0)) / 86400000);

  if (diff === 0) return "D-DAY";
  return diff > 0 ? `D-${diff}` : `D+${Math.abs(diff)}`;
}

function fitText(text: string, width: number, font = "800 16px Inter, sans-serif", lineHeight = 22): TextFit {
  try {
    const measured = layout(prepare(text, font, { wordBreak: "keep-all" }), width, lineHeight);
    if (measured.lineCount <= 2) return { className: "text-base", lineClamp: "line-clamp-2" };
    if (measured.lineCount <= 3) return { className: "text-[15px]", lineClamp: "line-clamp-3" };
    return { className: "text-sm", lineClamp: "line-clamp-3" };
  } catch {
    return { className: "text-base", lineClamp: "line-clamp-3" };
  }
}

function defaultCardNews(session: MasterclassItem): CardNewsSpec {
  const date = formatDate(session.date);
  return {
    id: `default-${session.id}`,
    sessionId: session.id,
    provider: "fallback",
    providerLabel: "ready-made overlay",
    generatedAt: session.date,
    notes: ["로컬 LLM 생성 전 기본 카드뉴스 스펙입니다."],
    comfy: {
      enabled: false,
      endpoint: "local",
      workflowQueued: false,
      promptIds: [],
      message: "로컬 LLM 생성 버튼을 누르면 ComfyUI 배경 프롬프트도 함께 준비됩니다.",
    },
    slides: [
      {
        id: "cover",
        eyebrow: "NCS MASTERCLASS",
        title: session.title,
        body: `${session.speaker} · ${session.role}`,
        bullets: [date, session.location],
        footer: "NEXT CHALLENGE SCHOOL",
        accent: "#85E4FF",
        backgroundPrompt: "NCS masterclass premium abstract background, no text, no letters",
      },
      {
        id: "speaker",
        eyebrow: "SPEAKER",
        title: session.speaker,
        body: session.role,
        bullets: ["공식 포스터 기준 연사 정보", "강연 전 빠르게 보는 핵심 프로필"],
        footer: "연사 소개",
        accent: "#D6589F",
        backgroundPrompt: "Speaker profile abstract background, no text, no letters",
      },
      {
        id: "topic",
        eyebrow: "THEME",
        title: "강연 핵심",
        body: session.summary,
        bullets: ["왜 중요한가", "무엇을 질문할까", "프로젝트와 어떻게 연결할까"],
        footer: "핵심 질문",
        accent: "#111827",
        backgroundPrompt: "Modern learning theme background, no text, no letters",
      },
      {
        id: "ncs",
        eyebrow: "NCS CONNECTION",
        title: "NCS 학습 연결",
        body: "강연 내용을 창업, 기술, 글로벌 관점의 프로젝트 언어로 정리합니다.",
        bullets: ["팀 토론", "프로젝트 아이디어", "포트폴리오 기록"],
        footer: "수업 연계",
        accent: "#0f766e",
        backgroundPrompt: "Project learning background, no text, no letters",
      },
      {
        id: "info",
        eyebrow: "INFO",
        title: "일정 안내",
        body: `${date} · ${session.location}`,
        bullets: ["공식 공지 확인", "참석 전 질문 준비"],
        footer: "공식 출처 기반",
        accent: "#7c3aed",
        backgroundPrompt: "Calendar event background, no text, no letters",
      },
    ],
  };
}

function buildMonth(year: number, month: number) {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - first.getDay());
  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(start);
    date.setDate(start.getDate() + index);
    return date;
  });
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(date.getDate() + days);
  return next;
}

function startOfWeek(date: Date) {
  const start = new Date(date);
  start.setDate(date.getDate() - date.getDay());
  return start;
}

function buildWeek(date: Date) {
  const start = startOfWeek(date);
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

function isoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function dateFromIso(value: string) {
  return new Date(`${value}T00:00:00`);
}

function calendarRangeLabel(mode: CalendarViewMode, cursor: Date) {
  if (mode === "month" || mode === "agenda") {
    return new Intl.DateTimeFormat("ko-KR", {
      year: "numeric",
      month: "long",
    }).format(cursor);
  }

  if (mode === "day") {
    return new Intl.DateTimeFormat("ko-KR", {
      year: "numeric",
      month: "long",
      day: "numeric",
      weekday: "long",
    }).format(cursor);
  }

  const week = buildWeek(cursor);
  const start = week[0]!;
  const end = week[6]!;
  const startLabel = new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
  }).format(start);
  const endLabel = new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
  }).format(end);

  return `${startLabel} - ${endLabel}`;
}

function formatFileSize(size: number) {
  if (!size) {
    return "";
  }

  if (size < 1024 * 1024) {
    return `${Math.ceil(size / 1024)}KB`;
  }

  return `${(size / 1024 / 1024).toFixed(1)}MB`;
}

function subjectsFromSchedule(schedule: ScheduleCell[][] = defaultClassSchedule) {
  const map = new Map<string, ResourceFolder>();
  for (const row of schedule) {
    for (const cell of row) {
      if (
        !cell.teacher ||
        cell.subject.includes(" / ") ||
        ["LUNCH", "Go Getter", "멘토링/상담", "멘토링/오피스아워"].includes(cell.subject)
      ) {
        continue;
      }

      const id = cell.subject.toLowerCase().replace(/[^a-z0-9가-힣]+/g, "-");
      if (!map.has(id)) {
        map.set(id, {
          id,
          subject: cell.subject,
          teacher: cell.teacher,
          room: cell.room ?? "수업 배정",
          description: `${cell.teacher} 선생님 담당 과목`,
          count: boardItems.filter((item) => item.subject === cell.subject).length,
        });
      }
    }
  }
  return [...resourceFolders, ...map.values()].filter(
    (folder, index, items) => items.findIndex((item) => item.subject === folder.subject) === index,
  );
}

export function IntranetDashboard({
  user,
  archiveEntryTarget,
  initialTeacherPosts = [],
  initialTeacherEvents = [],
  initialTeacherResources = [],
}: IntranetDashboardProps) {
  const teacher = isTeacherAccount(user);
  const representative = isRepresentative(user);
  const classSchedule = useMemo(
    () => buildClassScheduleForUser(user.name, teacher),
    [teacher, user.name],
  );
  const initialSubjectFolders = useMemo(
    () => subjectsFromSchedule(classSchedule),
    [classSchedule],
  );
  const [activeView, setActiveView] = useState<ViewId>("home");
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileAssignmentDetailOpen, setMobileAssignmentDetailOpen] = useState(false);
  const [mobileResourceDetailOpen, setMobileResourceDetailOpen] = useState(false);
  const [mobileProjectDetailOpen, setMobileProjectDetailOpen] = useState(false);
  const [mobileMasterclassDetailOpen, setMobileMasterclassDetailOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState(
    initialSubjectFolders[0]?.subject ?? "혁신가 스토리",
  );
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null);
  const [plannerMode, setPlannerMode] = useState<"class" | "weekly" | "monthly">("class");
  const [calendarCursor, setCalendarCursor] = useState(() => new Date(2026, 5, 3));
  const [profile, setProfile] = useState({
    name: user.name,
    email: user.email,
    position: representative ? "학생 대표" : teacher ? "교사" : "학생",
    affiliation: representative ? "학생회 / 혁신기술개발부" : "Next Challenge School",
    club: "",
    bio: "프로필을 입력하세요.",
    photoUrl: "",
  });
  const profilePhotoInputRef = useRef<HTMLInputElement | null>(null);
  const wolfAssistantMessagesEndRef = useRef<HTMLDivElement | null>(null);
  const [profilePhotoDragging, setProfilePhotoDragging] = useState(false);
  const [profilePhotoError, setProfilePhotoError] = useState("");
  const [profileSavedAt, setProfileSavedAt] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");
  const [feedbackAnonymous, setFeedbackAnonymous] = useState(true);
  const [feedbackItems, setFeedbackItems] = useState<FeedbackItem[]>([]);
  const [teacherPosts, setTeacherPosts] = useState<BoardItem[]>(initialTeacherPosts);
  const [teacherEvents, setTeacherEvents] = useState<CalendarEvent[]>(initialTeacherEvents);
  const [teacherResources, setTeacherResources] =
    useState<TeacherResourceUpload[]>(initialTeacherResources);
  const [teacherSavePending, setTeacherSavePending] = useState(false);
  const [teacherSaveMessage, setTeacherSaveMessage] = useState<{
    tone: "success" | "error";
    text: string;
  } | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [wolfAssistantOpen, setWolfAssistantOpen] = useState(false);
  const [wolfAssistantInput, setWolfAssistantInput] = useState("");
  const [wolfAssistantPending, setWolfAssistantPending] = useState(false);
  const [wolfAssistantPhase, setWolfAssistantPhase] =
    useState<WolfInteractionMode>("walking");
  const [wolfAssistantLastActiveAt, setWolfAssistantLastActiveAt] = useState(0);
  const [wolfAssistantMessages, setWolfAssistantMessages] = useState<WolfAssistantMessage[]>([
    {
      id: "wolf-welcome",
      role: "assistant",
      content:
        "NTRANET 도우미입니다. 남은 과제, 교사 연락처, 일정, 자료실, 프로젝트, Masterclass에 대해 물어보세요.",
      provider: "site-map",
    },
  ]);
  const [filePreview, setFilePreview] = useState<FilePreview | null>(null);
  const [activeMasterclassId, setActiveMasterclassId] = useState(masterclassItems[0]?.id ?? "");
  const [masterclassResearchBySession, setMasterclassResearchBySession] =
    useState<Record<string, MasterclassSpeakerResearch>>(() => masterclassSpeakerResearch);
  const [activeCardNewsIndex, setActiveCardNewsIndex] = useState(0);
  const [cardNewsSpecs, setCardNewsSpecs] = useState<Record<string, CardNewsSpec>>({});
  const [cardNewsPending, setCardNewsPending] = useState(false);
  const [projects, setProjects] = useState<StudentProject[]>(initialProjects);
  const [activeProjectKind, setActiveProjectKind] =
    useState<ProjectKind>("startup-team");
  const [selectedProjectId, setSelectedProjectId] = useState(
    initialProjects[0]?.id ?? "",
  );

  const navItems = navBase.filter((item) => item.id !== "manage" || teacher);
  const activeNavItem = navItems.find((item) => item.id === activeView) ?? navItems[0];
  const mobilePrimaryNav = navItems.filter((item) =>
    mobilePrimaryNavIds.includes(item.id),
  );
  const mobileMoreNav = navItems.filter(
    (item) => !mobilePrimaryNavIds.includes(item.id),
  );
  const mobileMoreItems = [
    ...mobileMoreNav,
    { id: "profile", label: "내 정보", icon: UserCircle },
  ] satisfies { id: ViewId; label: string; icon: typeof LayoutDashboard }[];
  const mobileMoreActive = mobileMoreItems.some((item) => item.id === activeView);
  const allBoardItems = [...teacherPosts, ...boardItems];
  const allEvents = [...teacherEvents, ...calendarEvents];
  const subjectFolders = initialSubjectFolders;
  const allResourceFolders = subjectFolders.map((folder) => ({
    ...folder,
    count:
      folder.count +
      teacherResources.filter((resource) => resource.subject === folder.subject).length,
  }));
  const notices = allBoardItems.slice(0, 5);
  const dueSoon = allBoardItems.filter((item) => item.due && !item.submitted).slice(0, 4);
  const filteredBoard = allBoardItems
    .filter((item) =>
      `${item.title} ${item.teacher} ${item.subject} ${item.summary}`
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
    .slice(0, 6);
  const selectedSubjectItems = allBoardItems.filter((item) => item.subject === selectedSubject);
  const selectedAssignment =
    selectedSubjectItems.find((item) => item.id === selectedAssignmentId) ??
    selectedSubjectItems[0] ??
    allBoardItems[0];
  const archiveEntryTargetId = archiveEntryTarget?.id ?? "system-check-dot";
  const archiveEntryClickCount = archiveEntryTarget?.clickCount ?? 5;
  const activeMasterclass =
    masterclassItems.find((session) => session.id === activeMasterclassId) ??
    masterclassItems[0]!;
  const activeCardNews =
    cardNewsSpecs[activeMasterclass.id] ?? defaultCardNews(activeMasterclass);
  const activeSlide =
    activeCardNews.slides[
      Math.min(activeCardNewsIndex, Math.max(activeCardNews.slides.length - 1, 0))
    ] ?? activeCardNews.slides[0]!;

  useEffect(() => {
    document.documentElement.dataset.ntranetReady = "true";

    return () => {
      delete document.documentElement.dataset.ntranetReady;
    };
  }, []);

  useEffect(() => {
    if (!wolfAssistantOpen) {
      return;
    }

    if (wolfAssistantPending || wolfAssistantInput.trim()) {
      return;
    }

    const scratchTimer = window.setTimeout(() => {
      setWolfAssistantPhase("scratch");
    }, 11000);
    const sitBackTimer = window.setTimeout(() => {
      setWolfAssistantPhase("sitting");
    }, 15500);
    const sleepTimer = window.setTimeout(() => {
      setWolfAssistantPhase("sleeping");
    }, 29000);

    return () => {
      window.clearTimeout(scratchTimer);
      window.clearTimeout(sitBackTimer);
      window.clearTimeout(sleepTimer);
    };
  }, [
    wolfAssistantInput,
    wolfAssistantLastActiveAt,
    wolfAssistantOpen,
    wolfAssistantPending,
  ]);

  useEffect(() => {
    if (!wolfAssistantOpen) {
      return;
    }

    window.setTimeout(() => {
      wolfAssistantMessagesEndRef.current?.scrollIntoView({
        block: "end",
      });
    }, 0);
  }, [wolfAssistantMessages, wolfAssistantOpen, wolfAssistantPending]);

  function toggleWolfAssistant() {
    setWolfAssistantOpen((open) => {
      if (open) {
        setWolfAssistantInput("");
        setWolfAssistantPending(false);
        setWolfAssistantPhase("walking");
        return false;
      }

      setWolfAssistantLastActiveAt(Date.now());
      setWolfAssistantPhase((phase) => (phase === "speaking" ? "speaking" : "sitting"));
      return true;
    });
  }

  async function submitWolfAssistant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = wolfAssistantInput.trim();

    if (!question || wolfAssistantPending) {
      return;
    }

    const userMessage: WolfAssistantMessage = {
      id: `wolf-user-${Date.now()}`,
      role: "user",
      content: question,
    };
    const history = [...wolfAssistantMessages, userMessage].slice(-8);

    setWolfAssistantMessages((messages) => [...messages, userMessage]);
    setWolfAssistantInput("");
    setWolfAssistantPending(true);
    setWolfAssistantPhase("waiting");
    setWolfAssistantLastActiveAt(Date.now());

    const response = await fetch("/api/wolf-chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        question,
        messages: history.map((message) => ({
          role: message.role,
          content: message.content,
        })),
      }),
    }).catch(() => null);

    let answer = "지금은 로컬 LLM 연결이 불안정합니다. 그래도 인트라넷 화면 안에서 공지, 과제, 일정, 자료실, 프로젝트 메뉴를 먼저 확인할 수 있습니다.";
    let provider = "fallback";

    if (response?.ok) {
      const data = (await response.json().catch(() => null)) as {
        answer?: string;
        provider?: string;
      } | null;

      if (data?.answer) {
        answer = data.answer;
        provider = data.provider ?? provider;
      }
    }

    setWolfAssistantPending(false);
    setWolfAssistantMessages((messages) => [
      ...messages,
      {
        id: `wolf-assistant-${Date.now()}`,
        role: "assistant",
        content: answer,
        provider,
      },
    ]);
    setWolfAssistantPhase("speaking");
    window.setTimeout(() => {
      setWolfAssistantPhase("sitting");
      setWolfAssistantLastActiveAt(Date.now());
    }, Math.min(6200, Math.max(2800, answer.length * 35)));
  }

  function openAssignment(item: BoardItem) {
    setSelectedSubject(item.subject);
    setSelectedAssignmentId(item.id);
    openView("assignments");
    setMobileAssignmentDetailOpen(true);
  }

  function notify(message: string) {
    setActionNotice(message);
  }

  function applyProfilePhotoFile(file: File | null | undefined) {
    setProfilePhotoError("");

    if (!file) {
      return;
    }

    if (!file.type.startsWith("image/")) {
      setProfilePhotoError("이미지 파일만 업로드할 수 있습니다.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setProfilePhotoError("프로필 사진은 5MB 이하 파일만 사용할 수 있습니다.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        setProfilePhotoError("이미지 파일을 읽지 못했습니다.");
        return;
      }

      setProfile((value) => ({ ...value, photoUrl: reader.result as string }));
      setProfileSavedAt(null);
    };
    reader.onerror = () => setProfilePhotoError("이미지 파일을 읽지 못했습니다.");
    reader.readAsDataURL(file);
  }

  async function generateCardNews(session: MasterclassItem) {
    setCardNewsPending(true);
    try {
      const response = await fetch("/api/masterclass/cardnews/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ session, force: true }),
      });

      if (!response.ok) {
        throw new Error("카드뉴스 자동화 API 호출에 실패했습니다.");
      }

      const data = (await response.json()) as { cardNews?: CardNewsSpec };
      if (!data.cardNews) {
        throw new Error("카드뉴스 응답이 비어 있습니다.");
      }

      setCardNewsSpecs((current) => ({
        ...current,
        [session.id]: data.cardNews!,
      }));
      setActiveCardNewsIndex(0);
      notify(
        data.cardNews.provider === "local-llm"
          ? "로컬 LLM 기반 카드뉴스 문구를 생성했습니다."
          : "로컬 LLM 연결이 없어 기본 스펙으로 카드뉴스를 구성했습니다.",
      );
    } catch (error) {
      notify(error instanceof Error ? error.message : "카드뉴스 생성 중 오류가 발생했습니다.");
    } finally {
      setCardNewsPending(false);
    }
  }

  function openView(view: ViewId) {
    setMobileMoreOpen(false);
    setNoticeOpen(false);
    if (view !== "home") {
      setMobileSearchOpen(false);
    }

    if (view === "manage" && !teacher) {
      notify("교사용 운영 화면은 교사 계정에서만 열 수 있습니다.");
      setActiveView("home");
      return;
    }
    if (view !== "assignments") {
      setSelectedAssignmentId(null);
      setMobileAssignmentDetailOpen(false);
    }
    if (view !== "resources") {
      setMobileResourceDetailOpen(false);
    }
    if (view !== "projects") {
      setMobileProjectDetailOpen(false);
    }
    if (view !== "masterclass") {
      setMobileMasterclassDetailOpen(false);
    }
    setActiveView(view);
  }

  async function createTeacherPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const title = String(form.get("title") ?? "").trim();

    if (!title) return;

    setTeacherSavePending(true);
    setTeacherSaveMessage(null);
    try {
      const record = await createTeacherPostAction(form);
      setTeacherPosts((items) => [record, ...items.filter((item) => item.id !== record.id)]);
      formElement.reset();
      setTeacherSaveMessage({ tone: "success", text: "게시물이 학생 화면에 저장되었습니다." });
    } catch (error) {
      setTeacherSaveMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "게시물 저장에 실패했습니다.",
      });
    } finally {
      setTeacherSavePending(false);
    }
  }

  async function createTeacherEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const title = String(form.get("title") ?? "").trim();

    if (!title) return;

    setTeacherSavePending(true);
    setTeacherSaveMessage(null);
    try {
      const record = await createTeacherEventAction(form);
      setTeacherEvents((items) => [record, ...items.filter((item) => item.id !== record.id)]);
      formElement.reset();
      setTeacherSaveMessage({ tone: "success", text: "일정이 달력에 저장되었습니다." });
    } catch (error) {
      setTeacherSaveMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "일정 저장에 실패했습니다.",
      });
    } finally {
      setTeacherSavePending(false);
    }
  }

  async function createTeacherResource(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const title = String(form.get("resourceTitle") ?? "").trim();
    const file = form.get("resourceFile");
    const fileName =
      file instanceof File && file.name
        ? `${file.name}${formatFileSize(file.size) ? ` · ${formatFileSize(file.size)}` : ""}`
        : "첨부 파일 없음";

    if (!title) return;

    form.set("resourceFileName", fileName);

    setTeacherSavePending(true);
    setTeacherSaveMessage(null);
    try {
      const result = await createTeacherResourceAction(form);
      setTeacherResources((items) => [
        result.resource,
        ...items.filter((item) => item.id !== result.resource.id),
      ]);
      setTeacherPosts((items) => [
        result.post,
        ...items.filter((item) => item.id !== result.post.id),
      ]);
      formElement.reset();
      setTeacherSaveMessage({ tone: "success", text: "자료가 자료실과 게시판에 저장되었습니다." });
    } catch (error) {
      setTeacherSaveMessage({
        tone: "error",
        text: error instanceof Error ? error.message : "자료 저장에 실패했습니다.",
      });
    } finally {
      setTeacherSavePending(false);
    }
  }

  return (
    <main className="min-h-dvh bg-[#f4f6fa] pb-28 text-zinc-950 xl:pb-20">
      <ActivityHeartbeat page="/" />
      <aside className="fixed left-0 top-0 z-30 hidden h-dvh w-72 border-r border-zinc-200 bg-white xl:block">
        <div className="grid-field-dark h-44 p-6 text-white">
          <button
            type="button"
            onClick={() => openView("home")}
            className="block text-left"
            aria-label="NCS 로고 홈으로 이동"
          >
            <BrandMark dark />
          </button>
          <div className="brand-gradient mt-5 h-1.5 w-24" />
          <p className="mt-5 text-sm leading-6 text-white/70">
            공지, 과제, 일정, 자료를 한 화면에서 확인하는 공식 학교 워크스페이스입니다.
          </p>
        </div>
        <nav aria-label="데스크톱 인트라넷 메뉴" className="p-4">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openView(item.id)}
                aria-current={activeView === item.id ? "page" : undefined}
                className={`mb-2 flex h-11 w-full items-center gap-3 px-4 text-left text-sm font-black transition ${
                  activeView === item.id
                    ? "bg-zinc-950 text-white"
                    : "text-zinc-700 hover:bg-zinc-100"
                }`}
              >
                <Icon size={18} />
                {item.label}
              </button>
            );
          })}
        </nav>
        <button
          type="button"
          aria-label="내 정보"
          onClick={() => openView("profile")}
          className="absolute bottom-16 left-4 right-4 flex items-center gap-3 border border-zinc-200 bg-white p-3 text-left transition hover:border-zinc-950"
        >
          <div aria-hidden="true" className="brand-gradient flex h-10 w-10 items-center justify-center overflow-hidden text-sm font-black">
            {profile.photoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.photoUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              profile.name.slice(0, 1)
            )}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-black">{profile.name}</div>
            <div className="truncate text-xs text-zinc-500">{profile.position}</div>
          </div>
        </button>
      </aside>

      <div className="xl:pl-72">
        <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 backdrop-blur">
          <div className="hidden h-16 items-center justify-between px-8 xl:flex">
            <button
              type="button"
              onClick={() => openView("home")}
              className="min-w-0 text-left"
              aria-label="NCS 로고 홈으로 이동"
            >
              <BrandMark compact className="min-w-0" />
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="내 정보"
                onClick={() => openView("profile")}
                className="flex h-10 items-center gap-2 border border-zinc-200 px-3 text-sm font-bold transition hover:border-zinc-950"
              >
                <UserCircle size={17} />
                <span className="hidden sm:inline">내 정보</span>
              </button>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNoticeOpen((value) => !value)}
                  className="flex h-10 items-center gap-2 border border-zinc-200 px-3 text-sm font-bold transition hover:border-zinc-950"
                >
                  <Bell size={17} />
                  <span className="hidden sm:inline">알림 {notices.length}건</span>
                </button>
                {noticeOpen ? (
                  <div className="absolute right-0 top-12 z-50 w-[min(360px,calc(100vw-24px))] border border-zinc-200 bg-white p-4 shadow-[0_24px_80px_rgba(12,18,30,0.16)]">
                    <div className="flex items-center justify-between">
                      <h2 className="text-sm font-black">알림</h2>
                      <button
                        type="button"
                        onClick={() => setNoticeOpen(false)}
                        className="flex h-7 w-7 items-center justify-center border border-zinc-200"
                        aria-label="알림 닫기"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <div className="mt-3 max-h-80 space-y-2 overflow-auto thin-scrollbar">
                      {notices.map((notice) => (
                        <button
                          key={notice.id}
                          type="button"
                          onClick={() => {
                            setNoticeOpen(false);
                            openView(notice.type === "과제" ? "assignments" : "home");
                          }}
                          className="w-full border border-zinc-100 bg-zinc-50 p-3 text-left hover:border-zinc-950 hover:bg-white"
                        >
                          <div className="text-xs font-bold text-zinc-500">{notice.teacher}</div>
                          <div className="mt-1 line-clamp-2 text-sm font-black">{notice.title}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
              <form action={logoutAction}>
                <button
                  type="submit"
                  className="flex h-10 items-center gap-2 border border-zinc-300 px-3 text-sm font-black transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
                >
                  <LockKeyhole size={17} />
                  <span className="hidden sm:inline">로그아웃</span>
                </button>
              </form>
            </div>
          </div>
          <div className="flex min-h-16 items-center justify-between gap-3 px-4 py-3 xl:hidden">
            <button
              type="button"
              onClick={() => openView("home")}
              className="min-w-0 text-left"
              aria-label="홈으로 이동"
            >
              <p className="brand-display text-[10px] font-black uppercase tracking-[0.24em] text-zinc-400">
                NTRANET
              </p>
              <h1 className="mt-0.5 truncate text-2xl font-black tracking-normal">
                {activeNavItem?.label ?? "홈"}
              </h1>
            </button>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                aria-label="검색"
                onClick={() => {
                  openView("home");
                  setMobileSearchOpen((value) => !value);
                }}
                className="flex h-10 w-10 items-center justify-center border border-zinc-200 bg-white transition active:bg-zinc-100"
              >
                <Search size={19} />
              </button>
              <button
                type="button"
                aria-label="알림"
                onClick={() => setNoticeOpen((value) => !value)}
                className="relative flex h-10 w-10 items-center justify-center border border-zinc-200 bg-white transition active:bg-zinc-100"
              >
                <Bell size={19} />
                {notices.length ? (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 bg-[#D6589F]" />
                ) : null}
              </button>
              <button
                type="button"
                aria-label="내 정보"
                onClick={() => openView("profile")}
                className="brand-gradient flex h-10 w-10 items-center justify-center overflow-hidden text-sm font-black text-zinc-950"
              >
                {profile.photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={profile.photoUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  profile.name.slice(0, 1)
                )}
              </button>
            </div>
          </div>

          {mobileSearchOpen ? (
            <div className="border-t border-zinc-100 px-4 pb-3 xl:hidden">
              <label className="flex h-11 items-center gap-2 border border-zinc-300 bg-zinc-50 px-3">
                <Search size={16} className="text-zinc-500" />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="공지, 과제, 과목 검색"
                  className="min-w-0 flex-1 bg-transparent text-sm font-semibold outline-none"
                />
              </label>
            </div>
          ) : null}

          {noticeOpen ? (
            <div className="absolute right-4 top-[72px] z-50 w-[min(360px,calc(100vw-24px))] border border-zinc-200 bg-white p-4 shadow-[0_24px_80px_rgba(12,18,30,0.16)] xl:hidden">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black">알림</h2>
                <button
                  type="button"
                  onClick={() => setNoticeOpen(false)}
                  className="flex h-7 w-7 items-center justify-center border border-zinc-200"
                  aria-label="알림 닫기"
                >
                  <X size={14} />
                </button>
              </div>
              <div className="mt-3 max-h-80 space-y-2 overflow-auto thin-scrollbar">
                {notices.map((notice) => (
                  <button
                    key={notice.id}
                    type="button"
                    onClick={() => {
                      setNoticeOpen(false);
                      openView(notice.type === "과제" ? "assignments" : "home");
                    }}
                    className="w-full border border-zinc-100 bg-zinc-50 p-3 text-left hover:border-zinc-950 hover:bg-white"
                  >
                    <div className="text-xs font-bold text-zinc-500">{notice.teacher}</div>
                    <div className="mt-1 line-clamp-2 text-sm font-black">{notice.title}</div>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <nav aria-label="모바일 인트라넷 메뉴" className="hidden gap-2 overflow-x-auto border-t border-zinc-100 px-4 py-2 md:px-8 xl:hidden">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openView(item.id)}
                  aria-current={activeView === item.id ? "page" : undefined}
                  className={`flex h-9 shrink-0 items-center gap-2 border px-3 text-xs font-black ${
                    activeView === item.id ? "border-zinc-950 bg-zinc-950 text-white" : "border-zinc-200 bg-white"
                  }`}
                >
                  <Icon size={15} />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </header>

        {activeView === "home" ? (
          <section className="mx-auto grid min-h-[calc(100dvh-180px)] max-w-[1920px] gap-4 overflow-visible p-4 pb-40 md:p-6 md:pb-40 lg:grid-cols-[minmax(0,1.25fr)_380px] xl:min-h-[calc(100dvh-64px)] xl:overflow-visible xl:pb-14 2xl:gap-5 2xl:p-8 2xl:pb-16">
            <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-4 2xl:gap-5">
              <div className="grid-field-dark relative overflow-hidden border border-zinc-800 p-3 text-white 2xl:p-7">
                <div className="brand-gradient absolute left-0 top-0 h-1 w-full" />
                <div className="flex items-start justify-between gap-5">
                  <div>
                    <p className="brand-display text-[11px] font-black uppercase tracking-[0.24em] text-cyan-200">
                      NCS 학교 현황
                    </p>
                    <h1 className="mt-1 max-w-3xl text-2xl font-black leading-tight xl:text-[28px] 2xl:mt-4 2xl:text-5xl">
                      홈에서 확인할 공지와 과제
                    </h1>
                    <p className="mt-1 max-w-2xl text-xs leading-5 text-white/70 2xl:mt-4 2xl:text-sm 2xl:leading-6">
                      하이클래스형 소식, 마감, 자료, 일정 정보를 한 화면 안에서 정리합니다.
                    </p>
                  </div>
                  <RepresentativeConsoleTrigger enabled={representative} />
                </div>
                <div className="mt-3 grid grid-cols-3 gap-3 2xl:mt-8">
                  {[
                    ["새 소식", allBoardItems.length],
                    ["미제출", dueSoon.length],
                    ["이번 달 일정", allEvents.length],
                  ].map(([label, value]) => (
                    <div key={label} className="border border-white/14 bg-white/[0.045] p-2 2xl:p-3">
                      <div className="brand-gradient mb-1.5 h-1.5 w-10 2xl:mb-3" />
                      <div className="text-xs text-white/55">{label}</div>
                      <div className="mt-0.5 text-lg font-black 2xl:mt-1 2xl:text-2xl">{value}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs 2xl:mt-6">
                  <span className="mr-1 font-black uppercase tracking-[0.18em] text-white/45">
                    빠른 실행
                  </span>
                  {[
                    ["내 정보", "profile", UserCircle],
                    ["과제", "assignments", ClipboardList],
                    ["달력", "calendar", CalendarDays],
                    ["자료실", "resources", FileText],
                    ["건의함", "people", Users],
                  ].map(([label, view, Icon]) => {
                    const ActionIcon = Icon as typeof UserCircle;

                    return (
                      <button
                        key={label as string}
                        type="button"
                        onClick={() => openView(view as ViewId)}
                        className="inline-flex h-8 items-center gap-1.5 border border-white/15 bg-white/[0.045] px-2.5 font-black text-white/78 transition hover:border-cyan-200 hover:bg-white/10 hover:text-white"
                      >
                        <ActionIcon size={14} />
                        {label as string}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] border border-zinc-200 bg-white">
                <div className="flex flex-col gap-3 border-b border-zinc-100 p-4 md:flex-row md:items-center md:justify-between">
                  <div>
                    <h2 className="text-2xl font-black">내 소식</h2>
                    <p className="mt-1 text-sm text-zinc-500">최근 항목만 압축해 보여주고, 목록 내부에서만 스크롤합니다.</p>
                  </div>
                  <label className="flex h-10 min-w-0 items-center gap-2 border border-zinc-300 px-3 md:w-80">
                    <Search size={16} className="text-zinc-500" />
                    <input
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      placeholder="제목, 선생님, 과목 검색"
                      className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                    />
                  </label>
                </div>
                <div className="min-h-0 overflow-auto p-4 thin-scrollbar">
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {filteredBoard.map((item) => (
                      <BoardCard key={item.id} item={item} compact onOpen={openAssignment} />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <aside className="grid min-h-0 gap-4 overflow-visible xl:grid-rows-[340px_168px_260px] 2xl:grid-rows-[390px_176px_280px]">
              <section
                data-testid="home-deadline-panel"
                className="min-h-0 overflow-hidden border border-zinc-200 bg-white p-5"
              >
                <h2 className="text-xl font-black">다가오는 마감</h2>
                <div className="mt-4 max-h-[calc(100%-2.75rem)] space-y-2 overflow-auto pr-1 thin-scrollbar">
                  {dueSoon.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        openAssignment(item);
                      }}
                      className="w-full border border-zinc-200 bg-white p-3 text-left transition hover:border-zinc-950 hover:bg-zinc-50"
                    >
                      <div className="truncate text-sm font-black">{item.title}</div>
                      <div className="mt-1.5 text-xs text-zinc-500">
                        {item.due ? formatDate(item.due) : "마감 없음"}
                      </div>
                    </button>
                  ))}
                </div>
              </section>

              <section
                data-testid="home-system-panel"
                className="min-h-0 overflow-hidden border border-zinc-200 bg-white p-4"
              >
                <h2 className="text-xl font-black">시스템 상태</h2>
                <div className="mt-3 grid gap-0">
                  <div className="flex items-center justify-between border-b border-zinc-100 py-1.5">
                    <span className="text-sm font-bold">공지 동기화</span>
                    {archiveEntryTargetId === "notice-sync-status" ? (
                      <EasterEggTrigger
                        ariaLabel="공지 동기화 상태 확인"
                        title="공지 동기화 상태 확인"
                        clickCount={archiveEntryClickCount}
                        className="font-black text-emerald-600"
                      >
                        정상
                      </EasterEggTrigger>
                    ) : (
                      <span className="font-black text-emerald-600">정상</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between border-b border-zinc-100 py-1.5">
                    <span className="text-sm font-bold">자료실</span>
                    {archiveEntryTargetId === "resource-folder-count" ? (
                      <EasterEggTrigger
                        ariaLabel="자료실 폴더 상태 확인"
                        title="자료실 폴더 상태 확인"
                        clickCount={archiveEntryClickCount}
                        className="font-black text-zinc-950"
                      >
                        {allResourceFolders.length}개 폴더
                      </EasterEggTrigger>
                    ) : (
                      <span className="font-black">{allResourceFolders.length}개 폴더</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between py-1.5">
                    <span className="text-sm font-bold">시스템 점검</span>
                    <EasterEggTrigger
                      ariaLabel="시스템 점검 상태 확인"
                      title="시스템 점검 상태 확인"
                      clickCount={
                        archiveEntryTargetId === "system-check-dot"
                          ? archiveEntryClickCount
                          : 5
                      }
                      className="group relative -m-2 flex h-12 w-12 items-center justify-center disabled:cursor-wait"
                    />
                  </div>
                </div>
              </section>

              <section
                data-testid="wolf-boundary-panel"
                className="relative min-h-0 overflow-visible border border-cyan-200 bg-[radial-gradient(circle_at_28%_0%,rgba(133,228,255,0.28),transparent_34%),radial-gradient(circle_at_88%_18%,rgba(198,179,244,0.22),transparent_30%),linear-gradient(180deg,rgba(248,252,255,0.98),rgba(236,250,255,0.9))] px-3 pb-3 pt-3"
              >
                {wolfAssistantOpen ? (
                  <div
                    data-testid="wolf-assistant-panel"
                    className="absolute bottom-[calc(100%-2px)] left-3 right-3 z-40 overflow-hidden rounded-[30px] border border-white/76 bg-[radial-gradient(circle_at_18%_0%,rgba(133,228,255,0.38),transparent_42%),radial-gradient(circle_at_90%_12%,rgba(214,88,159,0.22),transparent_36%),linear-gradient(150deg,rgba(232,252,255,0.9),rgba(255,255,255,0.62)_46%,rgba(242,235,255,0.8))] shadow-[0_34px_96px_rgba(15,23,42,0.24)] ring-1 ring-cyan-100/90 backdrop-blur-2xl"
                  >
                    <div className="h-1 bg-[linear-gradient(90deg,#85E4FF,#D6589F)]" />
                    <div className="flex items-center justify-between border-b border-white/60 bg-[linear-gradient(135deg,rgba(255,255,255,0.82),rgba(222,247,255,0.56),rgba(248,229,244,0.42))] px-3 py-2.5">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-2xl border border-white/70 bg-[linear-gradient(135deg,#07111f,#123e57)] text-white shadow-[0_10px_24px_rgba(15,23,42,0.22)]">
                          <MessageCircle size={14} />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-black">NCS Wolf Assistant</div>
                          <div className="truncate text-[11px] font-bold text-zinc-500">
                            {wolfAssistantPending ? "응답 준비 중" : "local LLM · site map"}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setWolfAssistantOpen(false);
                          setWolfAssistantInput("");
                          setWolfAssistantPending(false);
                          setWolfAssistantPhase("walking");
                        }}
                        className="flex h-8 w-8 items-center justify-center rounded-2xl border border-white/60 bg-white/70 text-zinc-500 transition hover:border-zinc-950 hover:text-zinc-950"
                        aria-label="Wolf Assistant 창 닫기"
                      >
                          <X size={15} />
                        </button>
                      </div>
                    <div className="max-h-[360px] min-h-[270px] space-y-2 overflow-auto bg-[linear-gradient(180deg,rgba(255,255,255,0.34),rgba(225,249,255,0.28),rgba(255,255,255,0.4))] p-3 thin-scrollbar 2xl:max-h-[420px] 2xl:min-h-[320px]">
                      {wolfAssistantMessages.slice(-8).map((message) => (
                        <div
                          key={message.id}
                          className={`max-w-[94%] rounded-2xl border px-3 py-2 text-[13px] leading-6 shadow-[0_8px_20px_rgba(15,23,42,0.06)] ${
                            message.role === "user"
                              ? "ml-auto border-zinc-950 bg-zinc-950/95 text-white"
                              : "border-white/80 bg-white/82 text-zinc-700 backdrop-blur"
                          }`}
                        >
                          <div className="break-keep">{message.content}</div>
                          {message.provider && message.role === "assistant" ? (
                            <div className="mt-1 text-[10px] font-black uppercase tracking-[0.14em] text-zinc-400">
                              {message.provider}
                            </div>
                          ) : null}
                        </div>
                      ))}
                      {wolfAssistantPending ? (
                        <div className="inline-flex items-center gap-2 rounded-2xl border border-white/80 bg-white/78 px-2.5 py-1.5 text-xs font-black text-zinc-500 shadow-[0_8px_20px_rgba(15,23,42,0.06)] backdrop-blur">
                          <LoaderCircle size={14} className="animate-spin" />
                          생각 정리 중
                        </div>
                      ) : null}
                      <div ref={wolfAssistantMessagesEndRef} />
                    </div>
                    <form
                      onSubmit={submitWolfAssistant}
                      className="grid grid-cols-[minmax(0,1fr)_42px] border-t border-white/64 bg-white/74"
                    >
                      <input
                        value={wolfAssistantInput}
                        disabled={wolfAssistantPending}
                        onChange={(event) => {
                          setWolfAssistantInput(event.target.value);
                          setWolfAssistantLastActiveAt(Date.now());
                          setWolfAssistantPhase(event.target.value.trim() ? "typing" : "sitting");
                        }}
                        placeholder="인트라넷에 대해 질문하기"
                        className="h-10 min-w-0 bg-transparent px-3 text-sm outline-none placeholder:text-zinc-400 disabled:cursor-wait"
                      />
                      <button
                        type="submit"
                        disabled={!wolfAssistantInput.trim() || wolfAssistantPending}
                        className="flex h-10 items-center justify-center bg-[linear-gradient(135deg,#07111f,#123e57)] text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:bg-none"
                        aria-label="질문 보내기"
                      >
                        {wolfAssistantPending ? (
                          <LoaderCircle size={16} className="animate-spin" />
                        ) : (
                          <Send size={16} />
                        )}
                      </button>
                    </form>
                  </div>
                ) : null}
                <div className="grid h-full min-h-0 place-items-end overflow-visible">
                  <WolfModelScene
                    className="h-full min-h-0 w-full"
                    interactionMode={wolfAssistantPhase}
                    interactionLabel={
                      wolfAssistantOpen ? "NCS Wolf Assistant 닫기" : "NCS Wolf Assistant 열기"
                    }
                    onInteract={toggleWolfAssistant}
                  />
                </div>
              </section>
            </aside>
          </section>
        ) : null}

        {activeView === "planner" ? (
          <section className="mx-auto max-w-[1920px] p-4 md:p-6 2xl:p-8">
            <ViewHeader tone="planner" title="플래너" description="엑셀처럼 촘촘한 학교 계획표로 수업시간표, 주간 계획, 월간 계획을 수정합니다." />
            <div className="mt-4 flex gap-2">
              {(["class", "weekly", "monthly"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setPlannerMode(mode)}
                  className={`h-10 border px-4 text-xs font-black uppercase ${
                    plannerMode === mode ? "border-zinc-950 bg-zinc-950 text-white" : "border-zinc-200 bg-white"
                  }`}
                >
                  {mode === "class" ? "class" : mode}
                </button>
              ))}
            </div>
            <div className="mt-5 overflow-auto border border-zinc-300 bg-white p-3 thin-scrollbar">
              {plannerMode === "class" ? (
                <ExcelSchedule
                  key={`${user.id}-${teacher ? "teacher" : "student"}`}
                  schedule={classSchedule}
                  userName={user.name}
                  showChoicePairs={teacher}
                />
              ) : plannerMode === "weekly" ? (
                <WeeklyPlanner />
              ) : (
                <MonthlyPlanner />
              )}
            </div>
          </section>
        ) : null}

        {activeView === "calendar" ? (
          <CalendarView
            cursor={calendarCursor}
            events={allEvents}
            currentUserName={user.name}
            onCursorChange={setCalendarCursor}
            onCreateEvent={(record) =>
              setTeacherEvents((items) => [
                record,
                ...items.filter((item) => item.id !== record.id),
              ])
            }
          />
        ) : null}

        {activeView === "assignments" ? (
          <section className="mx-auto grid max-w-[1920px] gap-5 p-4 md:p-6 lg:grid-cols-[320px_minmax(0,1fr)] 2xl:p-8">
            <aside className={`${mobileAssignmentDetailOpen ? "hidden md:block" : "block"} border border-zinc-200 bg-white`}>
              <div className="border-b border-zinc-100 p-4">
                <h2 className="text-xl font-black">과목 폴더</h2>
                <p className="mt-1 text-sm text-zinc-500">class 플래너 기준 과목과 선생님을 정리했습니다.</p>
              </div>
              <div className="max-h-[calc(100dvh-240px)] overflow-auto p-3 thin-scrollbar">
                {subjectFolders.map((folder) => (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => {
                      setSelectedSubject(folder.subject);
                      setSelectedAssignmentId(null);
                      setMobileAssignmentDetailOpen(true);
                    }}
                    className={`mb-2 w-full border p-3 text-left transition ${
                      selectedSubject === folder.subject ? "border-zinc-950 bg-zinc-950 text-white" : "border-zinc-200 bg-white hover:border-zinc-950"
                    }`}
                  >
                    <div className="font-black">{folder.subject}</div>
                    <div className={`mt-1 text-xs ${selectedSubject === folder.subject ? "text-white/65" : "text-zinc-500"}`}>
                      {folder.teacher} · {folder.room}
                    </div>
                  </button>
                ))}
              </div>
            </aside>
            <div className={`${mobileAssignmentDetailOpen ? "block" : "hidden md:block"} min-w-0`}>
              <button
                type="button"
                onClick={() => setMobileAssignmentDetailOpen(false)}
                className="mb-3 inline-flex h-10 items-center gap-2 border border-zinc-300 bg-white px-3 text-sm font-black md:hidden"
              >
                <ChevronLeft size={17} />
                과목 폴더
              </button>
              <AssignmentClassroom
                item={selectedAssignment}
                items={selectedSubjectItems.length ? selectedSubjectItems : allBoardItems.slice(0, 6)}
                onOpen={openAssignment}
                onPreview={(file) => setFilePreview(file)}
                onNotice={notify}
              />
            </div>
          </section>
        ) : null}

        {activeView === "projects" ? (
          <ProjectBoard
            projects={projects}
            setProjects={setProjects}
            activeKind={activeProjectKind}
            setActiveKind={setActiveProjectKind}
            selectedProjectId={selectedProjectId}
            setSelectedProjectId={setSelectedProjectId}
            mobileDetailOpen={mobileProjectDetailOpen}
            setMobileDetailOpen={setMobileProjectDetailOpen}
            teacher={teacher}
            masterclasses={masterclassItems}
            onNotice={notify}
          />
        ) : null}

        {false ? (
          <section className="mx-auto max-w-[1920px] p-4 md:p-6 2xl:p-8">
            <ViewHeader tone="projects" title="프로젝트" description="수업 과제를 실제 프로젝트 산출물과 포트폴리오 흐름으로 묶어 봅니다." />
            <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {[
                ["스타트업 빌드업", "고객 문제, MVP, 비즈니스모델 검증 과제를 한 보드로 정리합니다.", "startup", "스타트업 생태계의 이해 1"],
                ["AI·데이터 실험", "AI 기술산업생태계, AI윤리, 데이터 활용 과제를 프로젝트 로그로 묶습니다.", "tech", "AI 기술산업생태계 1"],
                ["글로벌 벤처 리서치", "영어, 글로벌벤처, 해외진출방법 수업의 조사와 발표 자료를 연결합니다.", "global", "Global Venture Ecosystem"],
                ["Masterclass 질문 저장소", "초청 연사 사전 질문과 후기, 기사 링크를 축적합니다.", "master", "CEO/Masterclass"],
                ["현장체험학습 포트폴리오", "방문 전 조사와 현장 기록, 회고를 하나의 산출물로 정리합니다.", "external", "현장체험학습"],
                ["개인 성장 기록", "Go Getter, 독서토론, 생각의그릇 기록을 개인 포트폴리오로 모읍니다.", "common", "혁신가 스토리"],
              ].map(([title, description, category, subject]) => (
                <article key={title} className="border border-zinc-200 bg-white p-5">
                  <div className={`h-2 w-14 ${cellTone[category as keyof typeof cellTone]}`} />
                  <h3 className="mt-4 text-xl font-black">{title}</h3>
                  <p className="mt-3 text-sm leading-6 text-zinc-600">{description}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedSubject(subject);
                      openView("assignments");
                    }}
                    className="mt-5 h-10 border border-zinc-300 px-4 text-xs font-black transition hover:border-zinc-950"
                  >
                    프로젝트 보드 열기
                  </button>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {activeView === "resources" ? (
          <section className="mx-auto max-w-[1920px] p-4 md:p-6 2xl:p-8">
            <ViewHeader tone="resources" title="자료실" description="모든 형식의 파일을 과목별 담당 선생님 폴더에 정리합니다." />
            <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(280px,360px)_minmax(0,1fr)]">
              <div className={`${mobileResourceDetailOpen ? "hidden md:grid" : "grid"} max-h-[calc(100dvh-190px)] gap-2 overflow-auto thin-scrollbar md:max-h-[calc(100dvh-210px)] md:gap-3`}>
                {allResourceFolders.map((folder) => (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => {
                      setSelectedSubject(folder.subject);
                      setMobileResourceDetailOpen(true);
                    }}
                    className={`border p-3 text-left transition md:p-4 ${
                      selectedSubject === folder.subject ? "border-zinc-950 bg-zinc-950 text-white" : "border-zinc-200 bg-white hover:border-zinc-950"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <FolderOpen size={22} />
                      <span className={`px-2 py-1 text-xs font-black ${selectedSubject === folder.subject ? "bg-white text-zinc-950" : "bg-zinc-950 text-white"}`}>{folder.count}개</span>
                    </div>
                    <h3 className="mt-3 text-lg font-black">{folder.subject}</h3>
                    <p className={`mt-1 text-xs ${selectedSubject === folder.subject ? "text-white/65" : "text-zinc-500"}`}>{folder.teacher} · {folder.room}</p>
                  </button>
                ))}
              </div>
              <div className={`${mobileResourceDetailOpen ? "block" : "hidden md:block"} min-w-0`}>
                <button
                  type="button"
                  onClick={() => setMobileResourceDetailOpen(false)}
                  className="mb-3 inline-flex h-10 items-center gap-2 border border-zinc-300 bg-white px-3 text-sm font-black md:hidden"
                >
                  <ChevronLeft size={17} />
                  자료 폴더
                </button>
                <ResourceFolderWorkspace
                  folder={allResourceFolders.find((folder) => folder.subject === selectedSubject) ?? allResourceFolders[0]}
                  boardItems={allBoardItems.filter((item) => item.subject === selectedSubject)}
                  resources={teacherResources.filter((item) => item.subject === selectedSubject)}
                  onOpenFile={(file) => setFilePreview(file)}
                  onUpload={() => {
                    if (teacher) {
                      openView("manage");
                    } else {
                      notify("자료 업로드는 교사 계정에서 사용할 수 있습니다.");
                    }
                  }}
                  onPermission={() => notify("폴더 권한은 관리자 콘솔의 접근 권한 정책과 연결됩니다.")}
                  canManage={teacher}
                />
              </div>
            </div>
          </section>
        ) : null}

        {activeView === "masterclass" ? (
          <MasterclassCompactView
            sessions={masterclassItems}
            activeId={activeMasterclassId}
            setActiveId={(id) => {
              setActiveMasterclassId(id);
              setActiveCardNewsIndex(0);
              setMobileMasterclassDetailOpen(true);
            }}
            mobileDetailOpen={mobileMasterclassDetailOpen}
            setMobileDetailOpen={setMobileMasterclassDetailOpen}
            onNotice={notify}
            researchBySession={masterclassResearchBySession}
            canEditResearch={user.name.trim() === masterclassResearchEditorName}
            researchEditorName={masterclassResearchEditorName}
            onSaveResearch={(sessionId, research) => {
              setMasterclassResearchBySession((items) => ({
                ...items,
                [sessionId]: research,
              }));
              notify(`${masterclassResearchEditorName} 검증 보강 메모를 저장했습니다.`);
            }}
          />
        ) : null}

        {false ? (
          <section className="mx-auto max-w-[1920px] p-4 md:p-6 2xl:p-8">
            <ViewHeader tone="masterclass" title="Masterclass" description="공식 포스터를 기반으로 로컬 LLM 카드뉴스 문구를 만들고, 한글 텍스트는 앱에서 직접 오버레이합니다." />
            {activeMasterclass && activeCardNews && activeSlide ? (
              <div className="mt-5 grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)] 2xl:grid-cols-[380px_minmax(0,1fr)]">
                <aside className="min-w-0 space-y-4">
                  <div className="border border-zinc-200 bg-zinc-950 p-3">
                    <div className="aspect-[3/4] overflow-hidden bg-black">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={activeMasterclass.posterUrl}
                        alt={`${activeMasterclass.speaker} Masterclass 포스터`}
                        className="h-full w-full object-contain"
                      />
                    </div>
                  </div>
                  <div className="grid max-h-[360px] gap-2 overflow-auto thin-scrollbar">
                    {masterclassItems.map((session) => (
                      <button
                        key={session.id}
                        type="button"
                        onClick={() => {
                          setActiveMasterclassId(session.id);
                          setActiveCardNewsIndex(0);
                        }}
                        className={`grid grid-cols-[56px_minmax(0,1fr)] gap-3 border p-2 text-left transition ${
                          session.id === activeMasterclass.id
                            ? "border-zinc-950 bg-zinc-950 text-white"
                            : "border-zinc-200 bg-white hover:border-zinc-950"
                        }`}
                      >
                        <div className="aspect-[3/4] overflow-hidden bg-zinc-100">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={session.posterUrl} alt="" className="h-full w-full object-cover" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-black">{session.speaker}</div>
                          <div className={`mt-1 line-clamp-2 text-xs leading-5 ${session.id === activeMasterclass.id ? "text-white/70" : "text-zinc-500"}`}>
                            {session.title}
                          </div>
                          <div className="mt-2 text-[11px] font-bold">{formatDate(session.date)}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </aside>

                <div className="min-w-0 space-y-4">
                  <div className="border border-zinc-200 bg-white p-4 md:p-5">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
                      <div className="min-w-0">
                        <div className="brand-gradient mb-4 h-1.5 w-20" />
                        <div className="text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
                          Cardnews Automation
                        </div>
                        <h2 className="mt-2 break-keep text-2xl font-black leading-tight md:text-3xl">
                          {activeMasterclass.title}
                        </h2>
                        <p className="mt-2 text-sm leading-6 text-zinc-500">
                          {activeMasterclass.speaker} · {activeMasterclass.role} · {formatDate(activeMasterclass.date)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={cardNewsPending}
                        onClick={() => generateCardNews(activeMasterclass)}
                        className="inline-flex h-11 shrink-0 items-center justify-center gap-2 bg-zinc-950 px-4 text-sm font-black text-white disabled:cursor-wait disabled:opacity-60"
                      >
                        <Sparkles size={17} />
                        {cardNewsPending ? "생성 중" : "로컬 LLM으로 재구성"}
                      </button>
                    </div>
                    <div className="mt-4 grid gap-2 text-xs md:grid-cols-3">
                      <div className="border border-zinc-200 bg-zinc-50 p-3">
                        <div className="font-black text-zinc-500">문구 엔진</div>
                        <div className="mt-1 truncate font-black">{activeCardNews.providerLabel}</div>
                      </div>
                      <div className="border border-zinc-200 bg-zinc-50 p-3">
                        <div className="font-black text-zinc-500">ComfyUI</div>
                        <div className="mt-1 truncate font-black">{activeCardNews.comfy.message}</div>
                      </div>
                      <div className="border border-zinc-200 bg-zinc-50 p-3">
                        <div className="font-black text-zinc-500">텍스트 렌더링</div>
                        <div className="mt-1 font-black">웹 오버레이 · 한글 고정</div>
                      </div>
                    </div>
                  </div>

                  <div className="grid gap-5 2xl:grid-cols-[minmax(420px,560px)_minmax(0,1fr)]">
                    <div className="min-w-0">
                      <div className="relative mx-auto aspect-[4/5] max-w-[560px] overflow-hidden border border-zinc-200 bg-zinc-950 text-white shadow-[0_24px_80px_rgba(18,22,33,0.22)]">
                        <div
                          className="absolute inset-0 opacity-70"
                          style={{
                            background:
                              activeSlide.backgroundImageUrl
                                ? `center / cover no-repeat url(${activeSlide.backgroundImageUrl})`
                                : `radial-gradient(circle at 20% 15%, ${activeSlide.accent}66, transparent 32%), linear-gradient(135deg, #10131f, #111827 55%, #020617)`,
                          }}
                        />
                        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(0,0,0,0.16),rgba(0,0,0,0.78))]" />
                        <div className="relative flex h-full flex-col justify-between p-6 md:p-8">
                          <div className="flex items-start justify-between gap-4">
                            <div className="text-xs font-black uppercase tracking-[0.22em] text-white/74">
                              {activeSlide.eyebrow}
                            </div>
                            <div className="border border-white/20 bg-white/10 px-2 py-1 text-[11px] font-black">
                              {activeCardNewsIndex + 1}/{activeCardNews.slides.length}
                            </div>
                          </div>
                          <div>
                            <div className="mb-5 h-1.5 w-16" style={{ backgroundColor: activeSlide.accent }} />
                            <h3 className="break-keep text-2xl font-black leading-[1.16] md:text-4xl">
                              {activeSlide.title}
                            </h3>
                            <p className="mt-4 break-keep text-sm font-bold leading-6 text-white/86 md:text-base md:leading-7">
                              {activeSlide.body}
                            </p>
                            <div className="mt-5 space-y-2">
                              {activeSlide.bullets.map((bullet) => (
                                <div key={bullet} className="border-l-2 border-white/40 pl-3 text-sm font-bold leading-6 text-white/82">
                                  {bullet}
                                </div>
                              ))}
                            </div>
                          </div>
                          <div className="flex items-end justify-between gap-4">
                            <div className="text-xs font-black uppercase tracking-[0.18em] text-white/60">
                              {activeSlide.footer}
                            </div>
                            <BrandMark compact dark className="justify-end" />
                          </div>
                        </div>
                      </div>
                      <div className="mt-3 flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => setActiveCardNewsIndex((index) => Math.max(index - 1, 0))}
                          className="flex h-10 w-10 items-center justify-center border border-zinc-300 bg-white"
                          aria-label="이전 카드"
                        >
                          <ChevronLeft size={18} />
                        </button>
                        {activeCardNews.slides.map((slide, index) => (
                          <button
                            key={slide.id}
                            type="button"
                            onClick={() => setActiveCardNewsIndex(index)}
                            aria-label={`${index + 1}번 카드`}
                            className={`h-2.5 w-8 border ${index === activeCardNewsIndex ? "border-zinc-950 bg-zinc-950" : "border-zinc-300 bg-white"}`}
                          />
                        ))}
                        <button
                          type="button"
                          onClick={() => setActiveCardNewsIndex((index) => Math.min(index + 1, activeCardNews.slides.length - 1))}
                          className="flex h-10 w-10 items-center justify-center border border-zinc-300 bg-white"
                          aria-label="다음 카드"
                        >
                          <ChevronRight size={18} />
                        </button>
                      </div>
                    </div>

                    <aside className="min-w-0 space-y-3">
                      <Panel title="생성 원칙">
                        <div className="space-y-3 text-sm leading-6 text-zinc-600">
                          <p>이미지 AI에는 한글을 굽지 않고 배경 프롬프트만 보냅니다.</p>
                          <p>로컬 LLM은 제목, 본문, bullet만 JSON으로 만들고 앱이 직접 렌더링합니다.</p>
                          <p className="break-all text-xs text-zinc-400">{activeSlide.backgroundPrompt}</p>
                        </div>
                      </Panel>
                      <Panel title="공식 링크">
                        <div className="flex flex-wrap gap-2">
                          {activeMasterclass.links.map((link) => (
                            <a
                              key={link.url}
                              href={link.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex h-10 items-center gap-2 border border-zinc-300 px-3 text-xs font-black transition hover:border-zinc-950"
                            >
                              {link.label}
                              <ExternalLink size={14} />
                            </a>
                          ))}
                        </div>
                      </Panel>
                    </aside>
                  </div>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        {activeView === "contests" ? (
          <ContestGallery contests={contests} />
        ) : null}

        {false ? (
          <section className="mx-auto grid max-w-[1920px] gap-4 p-4 md:p-6 xl:grid-cols-[minmax(0,1fr)_220px] 2xl:p-8">
            <div>
              <ViewHeader
                tone="contests"
                title="대회·공모전"
                description="중·고등학생이 참가 가능한 창업·AI·공공데이터 대회만 선별해 관리합니다."
              />
              <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {contests.map((contest) => (
                  <ContestCard key={contest.id} contest={contest} />
                ))}
              </div>
            </div>
            <aside className="space-y-3">
              <Panel title="자동화">
                <div className="space-y-2 text-xs leading-5 text-zinc-600">
                  <p>매일 07:00 KST에 /api/contests/refresh가 Contest Korea 중심 데이터를 정규화합니다.</p>
                  <p>필터는 제공된 2026 창업대회 리스트와 공식 확인 가능성입니다.</p>
                  <div className="border border-emerald-200 bg-emerald-50 p-2 font-black text-emerald-800">Vercel Cron 활성</div>
                </div>
              </Panel>
              <Panel title="수집 기준">
                <div className="flex flex-wrap gap-1.5 text-[11px] font-black text-zinc-600">
                  {["Contest Korea", "학생 가능", "포스터 저장", "D-day", "공식 링크"].map((item) => (
                    <span key={item} className="border border-zinc-200 bg-zinc-50 px-2 py-1">{item}</span>
                  ))}
                </div>
              </Panel>
            </aside>
          </section>
        ) : null}

        {activeView === "people" ? (
          <PeopleDirectory
            profileName={profile.name}
            userId={user.id}
            feedback={feedback}
            setFeedback={setFeedback}
            feedbackAnonymous={feedbackAnonymous}
            setFeedbackAnonymous={setFeedbackAnonymous}
            feedbackItems={feedbackItems}
            setFeedbackItems={setFeedbackItems}
          />
        ) : null}

        {false ? (
          <section className="mx-auto grid max-w-[1440px] gap-5 p-4 md:p-6 xl:grid-cols-[minmax(0,1fr)_minmax(380px,480px)] 2xl:p-8">
            <Panel title="연락처">
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {[
                  ["Academic Ops", "공지, 출결, 학사 일정 운영", "ops@ntranet.local"],
                  ["Project Lab", "프로젝트 제출, 팀별 검증계획 관리", "project@ntranet.local"],
                  ["Global Desk", "영어 과제, 글로벌 프로젝트 일정", "global@ntranet.local"],
                  ["Student Care", "상담 예약, 생활 지원, 건의 접수", "care@ntranet.local"],
                ].map(([name, role, email]) => (
                  <div key={name} className="border border-zinc-200 p-4">
                    <div className="font-black">{name}</div>
                    <div className="mt-2 text-sm text-zinc-500">{role}</div>
                    <div className="mt-4 flex min-w-0 items-center gap-2 text-xs font-semibold text-zinc-600">
                      <Globe2 size={15} className="shrink-0" />
                      <span className="truncate">{email}</span>
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
            <Panel title="건의함">
              <form
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!feedback.trim()) return;
                  setFeedbackItems((items) => [
                    {
                      id: `feedback-${Date.now()}`,
                      ownerId: user.id,
                      author: feedbackAnonymous ? "익명" : profile.name,
                      text: feedback.trim(),
                      createdAt: new Date().toLocaleString("ko-KR"),
                    },
                    ...items,
                  ]);
                  setFeedback("");
                }}
                className="rounded-none border border-zinc-200 bg-zinc-50 p-3"
              >
                <textarea
                  aria-label="건의 내용"
                  value={feedback}
                  onChange={(event) => setFeedback(event.target.value)}
                  className="min-h-32 w-full resize-none border border-zinc-300 bg-white p-3 text-sm leading-6 outline-none focus:border-zinc-950"
                  placeholder="개선 제안, 수업 피드백, 운영 건의를 남겨주세요."
                />
                <div className="mt-3 grid grid-cols-[1fr_1fr_auto] gap-2">
                  {[
                    { label: "익명", value: true },
                    { label: "실명", value: false },
                  ].map((option) => (
                    <button
                      key={option.label}
                      type="button"
                      onClick={() => setFeedbackAnonymous(option.value)}
                      className={`h-10 border text-xs font-black ${feedbackAnonymous === option.value ? "border-zinc-950 bg-zinc-950 text-white" : "border-zinc-200 bg-white"}`}
                    >
                      {option.label}
                    </button>
                  ))}
                  <button className="h-10 bg-zinc-950 px-4 text-sm font-black text-white">등록</button>
                </div>
              </form>
              <div className="mt-4 max-h-[420px] space-y-2 overflow-auto thin-scrollbar">
                {feedbackItems.length ? feedbackItems.map((item) => (
                  <div key={item.id} className="border border-zinc-200 bg-white p-3 text-sm">
                    <div className="flex items-start justify-between gap-3 text-xs text-zinc-500">
                      <div className="min-w-0 truncate">{item.author} · {item.createdAt}</div>
                      {item.ownerId === user.id ? (
                        <button
                          type="button"
                          onClick={() => setFeedbackItems((items) => items.filter((entry) => entry.id !== item.id))}
                          className="shrink-0 border border-zinc-200 bg-white px-2 py-1 text-[11px] font-black transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                          aria-label="내 건의 삭제"
                        >
                          삭제
                        </button>
                      ) : null}
                    </div>
                    <div className="mt-2 break-keep leading-6">{item.text}</div>
                  </div>
                )) : <div className="border border-dashed border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-500">아직 등록된 건의가 없습니다.</div>}
              </div>
            </Panel>
          </section>
        ) : null}

        {activeView === "profile" ? (
          <section className="mx-auto max-w-[1120px] p-4 pb-36 md:p-6 md:pb-36 2xl:p-8 2xl:pb-36">
            <ViewHeader tone="profile" title="내 정보" description="프로필, 위치, 소속, 동아리 정보를 인트라넷 사용자 정보로 관리합니다." />
            <div className="mt-5 grid items-start gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
              <div className="overflow-hidden border border-zinc-200 bg-white">
                <div className="grid-field-dark h-28 p-4 text-white">
                  <div className="brand-gradient h-1.5 w-20" />
                </div>
                <div className="-mt-12 p-5">
                  <div className="relative h-24 w-24 overflow-hidden border-4 border-white bg-zinc-100 shadow-[0_18px_42px_rgba(18,22,33,0.16)]">
                    {profile.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={profile.photoUrl}
                        alt={`${profile.name} 프로필 사진`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="brand-gradient flex h-full w-full items-center justify-center text-3xl font-black">
                        {profile.name.slice(0, 1)}
                      </div>
                    )}
                  </div>
                  <h2 className="mt-4 break-keep text-2xl font-black">{profile.name}</h2>
                  <p className="mt-2 break-all text-sm text-zinc-500">{profile.email}</p>
                  <p className="mt-4 break-keep text-sm leading-6 text-zinc-600">{profile.bio}</p>
                  <div className="mt-5 space-y-2 text-sm">
                    <div className="border border-zinc-200 p-3"><b>위치</b><br />{profile.position}</div>
                    <div className="border border-zinc-200 p-3"><b>소속</b><br />{profile.affiliation}</div>
                    {profile.club ? <div className="border border-zinc-200 p-3"><b>동아리/역할</b><br />{profile.club}</div> : null}
                  </div>
                </div>
              </div>
              <form
                className="border border-zinc-200 bg-white p-4 md:p-5 lg:max-h-[calc(100dvh-280px)] lg:overflow-auto thin-scrollbar"
                onSubmit={(event) => {
                  event.preventDefault();
                  setProfileSavedAt(new Date().toLocaleString("ko-KR"));
                }}
              >
                <div className="mb-4 flex flex-col gap-3 border-b border-zinc-100 pb-3 md:flex-row md:items-end md:justify-between">
                  <div>
                    <h2 className="text-xl font-black">프로필 편집</h2>
                    <p className="mt-1 text-sm text-zinc-500">
                      프로필 사진과 소속 정보를 바꾸고 저장합니다.
                    </p>
                  </div>
                  <button
                    type="submit"
                    data-testid="profile-save"
                    className="h-11 bg-zinc-950 px-5 text-sm font-black text-white transition hover:bg-zinc-800"
                  >
                    저장하기
                  </button>
                </div>
                <input
                  ref={profilePhotoInputRef}
                  data-testid="profile-photo-input"
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(event) => {
                    applyProfilePhotoFile(event.target.files?.[0]);
                    event.target.value = "";
                  }}
                />
                <div
                  data-testid="profile-photo-dropzone"
                  onDragEnter={(event) => {
                    event.preventDefault();
                    setProfilePhotoDragging(true);
                  }}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setProfilePhotoDragging(true);
                  }}
                  onDragLeave={(event) => {
                    if (event.currentTarget.contains(event.relatedTarget as Node | null)) {
                      return;
                    }
                    setProfilePhotoDragging(false);
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    setProfilePhotoDragging(false);
                    applyProfilePhotoFile(event.dataTransfer.files?.[0]);
                  }}
                  className={`mb-3 grid gap-3 border border-dashed p-3 transition md:grid-cols-[88px_minmax(0,1fr)_auto] md:items-center ${
                    profilePhotoDragging
                      ? "border-cyan-300 bg-cyan-50"
                      : "border-zinc-300 bg-zinc-50"
                  }`}
                >
                  <div className="h-[88px] w-[88px] overflow-hidden border border-zinc-200 bg-white">
                    {profile.photoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={profile.photoUrl} alt="" className="h-full w-full object-cover" />
                    ) : (
                      <div className="brand-gradient flex h-full w-full items-center justify-center text-3xl font-black">
                        {profile.name.slice(0, 1)}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black">프로필 사진</div>
                    <p className="mt-1 break-keep text-sm leading-6 text-zinc-500">
                      이미지 파일을 끌어다 놓거나 파일을 선택하면 바로 미리보기에 반영됩니다.
                    </p>
                    <p className="mt-1 text-xs font-bold text-zinc-400">
                      JPG, PNG, WebP · 최대 5MB
                    </p>
                    {profilePhotoError ? (
                      <p className="mt-2 text-xs font-black text-rose-600">{profilePhotoError}</p>
                    ) : null}
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-1">
                    <button
                      type="button"
                      onClick={() => profilePhotoInputRef.current?.click()}
                      className="inline-flex h-10 items-center justify-center gap-2 bg-zinc-950 px-4 text-xs font-black text-white transition hover:bg-zinc-800"
                    >
                      <Upload size={15} />
                      파일 선택
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfile((value) => ({ ...value, photoUrl: "" }));
                        setProfilePhotoError("");
                        setProfileSavedAt(null);
                      }}
                      className="h-10 border border-zinc-300 bg-white px-4 text-xs font-black transition hover:border-zinc-950"
                    >
                      사진 제거
                    </button>
                  </div>
                </div>
                <label className="mb-3 block">
                  <span className="mb-2 block text-xs font-black text-zinc-500">프로필 사진 URL</span>
                  <div className="grid gap-2 md:grid-cols-[1fr_auto]">
                    <input
                      value={profile.photoUrl}
                      onChange={(event) => {
                        setProfile((value) => ({ ...value, photoUrl: event.target.value }));
                        setProfilePhotoError("");
                        setProfileSavedAt(null);
                      }}
                      placeholder="https://... 또는 /profile/photo.jpg"
                      className="h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
                    />
                    <span className="inline-flex h-11 items-center justify-center gap-2 border border-zinc-200 bg-zinc-50 px-3 text-xs font-black text-zinc-500">
                      <ImageIcon size={15} />
                      미리보기 반영
                    </span>
                  </div>
                </label>
                {[
                  ["name", "이름"],
                  ["position", "위치"],
                  ["affiliation", "소속"],
                  ["club", "동아리/역할"],
                ].map(([key, label]) => (
                  <label key={key} className="mb-3 block">
                    <span className="mb-2 block text-xs font-black text-zinc-500">{label}</span>
                    <input
                      value={profile[key as keyof typeof profile]}
                      onChange={(event) => setProfile((value) => ({ ...value, [key]: event.target.value }))}
                      className="h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
                    />
                  </label>
                ))}
                <label className="block">
                  <span className="mb-2 block text-xs font-black text-zinc-500">소개</span>
                  <textarea
                    value={profile.bio}
                    onChange={(event) => setProfile((value) => ({ ...value, bio: event.target.value }))}
                    className="min-h-24 w-full resize-none border border-zinc-300 p-3 text-sm outline-none focus:border-zinc-950"
                  />
                </label>
                {profileSavedAt ? (
                  <div className="mt-4 border border-emerald-200 bg-emerald-50 p-3 text-sm font-bold text-emerald-800">
                    {profileSavedAt}에 프로필 변경사항을 저장했습니다.
                  </div>
                ) : null}
              </form>
            </div>
          </section>
        ) : null}

        {activeView === "manage" && teacher ? (
          <section className="mx-auto grid max-w-[1920px] gap-5 p-4 md:p-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(360px,0.75fr)] 2xl:p-8">
            <div className="min-w-0 space-y-5">
              <ViewHeader tone="manage" title="교사용 운영" description="공지, 과제, 일정, 자료를 작성하면 학생 홈과 과목 화면에 바로 반영됩니다." />

              <div className="grid gap-3 md:grid-cols-4">
                {[
                  ["공지", "전체 안내", allBoardItems.filter((item) => item.type === "공지").length],
                  ["과제", "마감 관리", allBoardItems.filter((item) => item.type === "과제").length],
                  ["자료", "첨부 공유", teacherResources.length],
                  ["일정", "달력 반영", teacherEvents.length],
                ].map(([title, caption, count]) => (
                  <div key={title} className="border border-zinc-200 bg-white p-4">
                    <div className="brand-gradient mb-4 h-1.5 w-10" />
                    <div className="text-xs font-bold text-zinc-500">{caption}</div>
                    <div className="mt-1 flex items-end justify-between gap-3">
                      <div className="text-lg font-black">{title}</div>
                      <div className="text-2xl font-black">{count}</div>
                    </div>
                  </div>
                ))}
              </div>

              {teacherSaveMessage ? (
                <div
                  className={`border p-3 text-sm font-bold ${
                    teacherSaveMessage.tone === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                      : "border-rose-200 bg-rose-50 text-rose-800"
                  }`}
                >
                  {teacherSaveMessage.text}
                </div>
              ) : null}

              <form onSubmit={createTeacherPost} className="border border-zinc-200 bg-white p-5">
                <div className="flex flex-col gap-3 border-b border-zinc-100 pb-4 md:flex-row md:items-end md:justify-between">
                  <div>
                    <div className="brand-gradient mb-3 h-1.5 w-14" />
                    <h3 className="text-2xl font-black">공지·과제 작성</h3>
                    <p className="mt-2 text-sm text-zinc-500">과목을 고르면 담당 선생님과 자료실 폴더가 자동으로 연결됩니다.</p>
                  </div>
                  <button
                    disabled={teacherSavePending}
                    className="h-11 bg-zinc-950 px-5 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {teacherSavePending ? "저장 중" : "학생 화면에 게시"}
                  </button>
                </div>
                <div className="mt-4 grid gap-3 md:grid-cols-[160px_minmax(0,1fr)]">
                  <label className="block">
                    <span className="mb-2 block text-xs font-black text-zinc-500">종류</span>
                    <select name="type" className="h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950">
                      <option>공지</option>
                      <option>과제</option>
                      <option>수업</option>
                      <option>자료</option>
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-xs font-black text-zinc-500">과목 / 담당</span>
                    <select name="subject" className="h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950">
                      {subjectFolders.map((folder) => (
                        <option key={folder.id} value={folder.subject}>
                          {folder.subject} · {folder.teacher}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block md:col-span-2">
                    <span className="mb-2 block text-xs font-black text-zinc-500">제목</span>
                    <input name="title" placeholder="예: 3차시 읽기자료 질문 정리" className="h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950" />
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-xs font-black text-zinc-500">게시일</span>
                    <input name="date" type="date" defaultValue="2026-06-03" className="h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950" />
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-xs font-black text-zinc-500">마감일</span>
                    <input name="due" type="date" className="h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950" />
                  </label>
                  <label className="block md:col-span-2">
                    <span className="mb-2 block text-xs font-black text-zinc-500">내용</span>
                    <textarea name="summary" placeholder="학생이 첫 화면에서 바로 이해할 수 있게 제출물, 분량, 참고자료를 적어주세요." className="min-h-32 w-full resize-none border border-zinc-300 p-3 text-sm outline-none focus:border-zinc-950" />
                  </label>
                </div>
              </form>

              <div className="grid gap-5 lg:grid-cols-2">
                <form onSubmit={createTeacherEvent} className="border border-zinc-200 bg-white p-5">
                  <h3 className="text-xl font-black">달력 일정 추가</h3>
                  <p className="mt-2 text-sm text-zinc-500">내부행사, 외부행사, Masterclass, 마감, 수업 색상이 달력에 다르게 표시됩니다.</p>
                  <input name="title" placeholder="일정 제목" className="mt-4 h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950" />
                  <div className="mt-3 grid grid-cols-2 gap-3">
                    <input name="date" type="date" defaultValue="2026-06-03" className="h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950" />
                    <input name="time" type="time" defaultValue="16:00" className="h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950" />
                  </div>
                  <select name="category" className="mt-3 h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950">
                    <option>내부행사</option>
                    <option>외부행사</option>
                    <option>Masterclass</option>
                    <option>마감</option>
                    <option>수업</option>
                  </select>
                  <button
                    disabled={teacherSavePending}
                    className="mt-4 h-11 w-full bg-zinc-950 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {teacherSavePending ? "저장 중" : "달력에 추가"}
                  </button>
                </form>

                <form onSubmit={createTeacherResource} className="border border-zinc-200 bg-white p-5">
                  <h3 className="text-xl font-black">자료 업로드</h3>
                  <p className="mt-2 text-sm leading-6 text-zinc-500">
                    PDF, 이미지, 문서, 압축파일 등 모든 자료를 과목 폴더에 연결합니다. 5MB 이하는 직접 저장하고, 큰 파일은 URL로 등록합니다.
                  </p>
                  <select name="resourceSubject" className="mt-4 h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950">
                      {subjectFolders.map((folder) => (
                        <option key={folder.id} value={folder.subject}>
                        {folder.subject} · {folder.teacher}
                      </option>
                    ))}
                  </select>
                  <input name="resourceTitle" placeholder="자료 제목" className="mt-3 h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950" />
                  <input name="resourceFile" type="file" className="mt-3 w-full border border-dashed border-zinc-300 bg-zinc-50 p-3 text-sm file:mr-3 file:border-0 file:bg-zinc-950 file:px-3 file:py-2 file:text-xs file:font-black file:text-white" />
                  <input name="resourceUrl" type="url" placeholder="파일 URL 또는 /hiclass/... 경로" className="mt-3 h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950" />
                  <textarea name="resourceNote" placeholder="자료 설명과 사용 차시" className="mt-3 min-h-24 w-full resize-none border border-zinc-300 p-3 text-sm outline-none focus:border-zinc-950" />
                  <button
                    disabled={teacherSavePending}
                    className="mt-4 h-11 w-full bg-zinc-950 text-sm font-black text-white disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {teacherSavePending ? "저장 중" : "자료실에 등록"}
                  </button>
                </form>
              </div>
            </div>

            <aside className="min-w-0 space-y-5">
              <Panel title="최근 등록">
                <div className="max-h-[380px] space-y-2 overflow-auto thin-scrollbar">
                  {[...teacherPosts.slice(0, 4), ...teacherResources.slice(0, 3)].length ? (
                    <>
                      {teacherPosts.slice(0, 4).map((item) => (
                        <div key={item.id} className="border border-zinc-200 p-3">
                          <div className="flex items-center gap-2">
                            <span className="bg-zinc-950 px-2 py-1 text-[11px] font-black text-white">{item.type}</span>
                            <span className="text-xs font-bold text-zinc-500">{item.subject}</span>
                          </div>
                          <div className="mt-2 text-sm font-black">{item.title}</div>
                          <div className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-500">{item.summary}</div>
                        </div>
                      ))}
                      {teacherResources.slice(0, 3).map((item) => (
                        <div key={item.id} className="border border-cyan-100 bg-cyan-50/50 p-3">
                          <div className="text-xs font-black text-cyan-800">자료 · {item.subject}</div>
                          <div className="mt-2 text-sm font-black">{item.title}</div>
                          <div className="mt-1 text-xs text-zinc-500">{item.fileName}</div>
                        </div>
                      ))}
                    </>
                  ) : (
                    <div className="bg-zinc-50 p-4 text-sm leading-6 text-zinc-500">
                      아직 이번 세션에서 등록한 게시물이나 자료가 없습니다.
                    </div>
                  )}
                </div>
              </Panel>

              <Panel title="과목 폴더 바로가기">
                <div className="grid max-h-[460px] gap-2 overflow-auto thin-scrollbar">
                  {allResourceFolders.slice(0, 12).map((folder) => (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={() => {
                        setSelectedSubject(folder.subject);
                        openView("resources");
                      }}
                      className="flex items-center justify-between gap-3 border border-zinc-200 p-3 text-left transition hover:border-zinc-950"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-black">{folder.subject}</div>
                        <div className="mt-1 truncate text-xs text-zinc-500">{folder.teacher}</div>
                      </div>
                      <span className="shrink-0 bg-zinc-950 px-2 py-1 text-xs font-black text-white">{folder.count}</span>
                    </button>
                  ))}
                </div>
              </Panel>
            </aside>
          </section>
        ) : null}

        {mobileMoreOpen ? (
          <div className="fixed bottom-28 left-4 right-4 z-50 border border-zinc-200 bg-white p-4 shadow-[0_24px_80px_rgba(12,18,30,0.18)] xl:hidden">
            <div className="flex items-center justify-between">
              <div>
                <p className="brand-display text-[10px] font-black uppercase tracking-[0.2em] text-zinc-400">
                  Menu
                </p>
                <h2 className="mt-1 text-lg font-black">더보기</h2>
              </div>
              <button
                type="button"
                aria-label="더보기 닫기"
                onClick={() => setMobileMoreOpen(false)}
                className="flex h-9 w-9 items-center justify-center border border-zinc-200"
              >
                <X size={16} />
              </button>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2">
              {mobileMoreItems.map((item) => {
                const Icon = item.icon;
                const selected = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openView(item.id)}
                    className={`flex h-12 items-center gap-3 border px-3 text-left text-sm font-black transition ${
                      selected
                        ? "border-zinc-950 bg-zinc-950 text-white"
                        : "border-zinc-200 bg-white text-zinc-700 active:bg-zinc-100"
                    }`}
                  >
                    <Icon size={18} />
                    <span className="min-w-0 truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
            <form action={logoutAction} className="mt-3">
              <button
                type="submit"
                className="flex h-11 w-full items-center justify-center gap-2 border border-zinc-300 text-sm font-black transition active:bg-zinc-100"
              >
                <LockKeyhole size={17} />
                로그아웃
              </button>
            </form>
          </div>
        ) : null}

        <nav
          aria-label="모바일 하단 메뉴"
          className="fixed bottom-4 left-4 right-4 z-50 flex items-center justify-around border border-zinc-200 bg-white/96 px-2 py-2 shadow-[0_18px_60px_rgba(18,22,33,0.18)] backdrop-blur xl:hidden"
        >
          {mobilePrimaryNav.map((item) => {
            const Icon = item.icon;
            const selected = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => openView(item.id)}
                aria-current={activeView === item.id ? "page" : undefined}
                className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-black transition ${
                  selected
                    ? "bg-zinc-100 text-zinc-950"
                    : "text-zinc-500 active:bg-zinc-50"
                }`}
              >
                <Icon size={22} strokeWidth={2.2} />
                <span className="max-w-full truncate">{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileMoreOpen((value) => !value)}
            className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-black transition ${
              mobileMoreActive || mobileMoreOpen
                ? "bg-zinc-100 text-zinc-950"
                : "text-zinc-500 active:bg-zinc-50"
            }`}
          >
            <Menu size={22} strokeWidth={2.2} />
            <span>더보기</span>
          </button>
        </nav>

        <footer className="fixed bottom-0 left-0 right-0 z-30 hidden border-t border-zinc-200 bg-white/95 px-4 py-3 text-xs text-zinc-500 backdrop-blur md:px-8 xl:left-72 xl:block">
          <div className="mx-auto flex max-w-[1920px] flex-col gap-1 md:flex-row md:items-center md:justify-between">
            <div className="font-semibold">@NC SCHOOL INTERNAL</div>
            <div>Next Challenge School operational intranet. Indexing disabled.</div>
          </div>
        </footer>
        {actionNotice ? (
          <div className="fixed bottom-28 right-4 z-40 max-w-sm border border-zinc-200 bg-white p-4 text-sm font-bold text-zinc-800 shadow-[0_16px_50px_rgba(18,22,33,0.14)] md:bottom-20 md:right-8">
            <div className="flex items-start gap-3">
              <Bell size={18} className="mt-0.5 shrink-0 text-zinc-500" />
              <div className="min-w-0 flex-1 leading-6">{actionNotice}</div>
              <button
                type="button"
                aria-label="알림 닫기"
                onClick={() => setActionNotice(null)}
                className="shrink-0 text-zinc-400 hover:text-zinc-950"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        ) : null}
        {filePreview ? (
          <FilePreviewDialog file={filePreview} onClose={() => setFilePreview(null)} />
        ) : null}
      </div>
    </main>
  );
}

type ViewHeaderTone =
  | "default"
  | "planner"
  | "calendar"
  | "assignments"
  | "projects"
  | "resources"
  | "masterclass"
  | "contests"
  | "people"
  | "profile"
  | "manage";

const viewHeaderToneMap: Record<
  ViewHeaderTone,
  {
    eyebrow: string;
    meta: string[];
    accent: string;
    dot: string;
    surface: string;
    chip: string;
  }
> = {
  default: {
    eyebrow: "NCS Workspace",
    meta: ["공식", "동기화", "모바일 대응"],
    accent: "from-cyan-300 via-sky-200 to-fuchsia-400",
    dot: "bg-cyan-300",
    surface: "bg-white",
    chip: "border-zinc-200 bg-white text-zinc-600",
  },
  planner: {
    eyebrow: "Planner",
    meta: ["Class", "Weekly", "Monthly"],
    accent: "from-cyan-300 via-emerald-200 to-lime-300",
    dot: "bg-emerald-400",
    surface: "bg-[#f7fcfb]",
    chip: "border-emerald-200 bg-white text-emerald-900",
  },
  calendar: {
    eyebrow: "Calendar",
    meta: ["내부행사", "외부행사", "Masterclass"],
    accent: "from-sky-300 via-blue-200 to-indigo-300",
    dot: "bg-sky-400",
    surface: "bg-[#f7faff]",
    chip: "border-sky-200 bg-white text-sky-900",
  },
  assignments: {
    eyebrow: "Course Room",
    meta: ["게시판", "수업 과제", "자료"],
    accent: "from-zinc-950 via-zinc-500 to-cyan-300",
    dot: "bg-zinc-950",
    surface: "bg-white",
    chip: "border-zinc-200 bg-zinc-50 text-zinc-700",
  },
  projects: {
    eyebrow: "Project Studio",
    meta: ["팀", "개인", "연구", "투고"],
    accent: "from-cyan-300 via-violet-300 to-fuchsia-400",
    dot: "bg-fuchsia-400",
    surface: "bg-[#fbf9ff]",
    chip: "border-fuchsia-200 bg-white text-fuchsia-950",
  },
  resources: {
    eyebrow: "Library",
    meta: ["과목 폴더", "미리보기", "교사용 업로드"],
    accent: "from-zinc-950 via-cyan-300 to-sky-300",
    dot: "bg-cyan-300",
    surface: "bg-[#f8fcff]",
    chip: "border-cyan-200 bg-white text-cyan-950",
  },
  masterclass: {
    eyebrow: "Speaker Session",
    meta: ["포스터", "후기", "검증 보강"],
    accent: "from-amber-300 via-lime-200 to-cyan-300",
    dot: "bg-amber-300",
    surface: "bg-[#fffdf7]",
    chip: "border-amber-200 bg-white text-amber-950",
  },
  contests: {
    eyebrow: "Opportunities",
    meta: ["창업", "AI/SW", "올림피아드"],
    accent: "from-rose-300 via-fuchsia-300 to-sky-300",
    dot: "bg-rose-400",
    surface: "bg-[#fff8fb]",
    chip: "border-rose-200 bg-white text-rose-950",
  },
  people: {
    eyebrow: "Community",
    meta: ["학생", "교사", "연락처"],
    accent: "from-violet-300 via-cyan-200 to-emerald-300",
    dot: "bg-violet-400",
    surface: "bg-[#fafaff]",
    chip: "border-violet-200 bg-white text-violet-950",
  },
  profile: {
    eyebrow: "Profile",
    meta: ["사진", "소속", "역할"],
    accent: "from-cyan-300 via-sky-200 to-zinc-950",
    dot: "bg-cyan-300",
    surface: "bg-[#f9fbff]",
    chip: "border-sky-200 bg-white text-sky-950",
  },
  manage: {
    eyebrow: "Teacher Console",
    meta: ["공지 작성", "일정 추가", "자료 등록"],
    accent: "from-zinc-950 via-zinc-700 to-fuchsia-400",
    dot: "bg-zinc-950",
    surface: "bg-white",
    chip: "border-zinc-200 bg-zinc-50 text-zinc-700",
  },
};

function ViewHeader({
  title,
  description,
  tone = "default",
  meta,
  actions,
}: {
  title: string;
  description: string;
  tone?: ViewHeaderTone;
  meta?: string[];
  actions?: ReactNode;
}) {
  const config = viewHeaderToneMap[tone];
  const chips = meta ?? config.meta;

  return (
    <div className={`relative overflow-hidden border border-zinc-200 ${config.surface} p-5 shadow-[0_1px_0_rgba(18,22,33,0.04)] md:p-6`}>
      <div className={`absolute left-0 top-0 h-1 w-full bg-gradient-to-r ${config.accent}`} />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] font-black uppercase text-zinc-500">
            <span className={`h-2 w-2 shrink-0 ${config.dot}`} />
            <span>{config.eyebrow}</span>
          </div>
          <h1 className="mt-3 break-keep text-2xl font-black leading-tight text-zinc-950 md:text-3xl">
            {title}
          </h1>
          <p className="mt-2 max-w-3xl break-keep text-sm leading-6 text-zinc-500">
            {description}
          </p>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2 lg:justify-end">
          {chips.map((item) => (
            <span key={item} className={`border px-2.5 py-1 text-[11px] font-black ${config.chip}`}>
              {item}
            </span>
          ))}
          {actions}
        </div>
      </div>
    </div>
  );
}

function Panel({
  title,
  children,
  className = "",
}: {
  title: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`border border-zinc-200 bg-white p-5 shadow-[0_1px_0_rgba(18,22,33,0.04)] ${className}`}>
      <div className="flex items-center gap-2">
        <span className="brand-gradient h-4 w-1 shrink-0" />
        <h2 className="text-xl font-black">{title}</h2>
      </div>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function normalizeResearchUrl(value: string) {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      return "";
    }

    return url.toString();
  } catch {
    return "";
  }
}

function sourceKindLabel(kind: MasterclassSpeakerResearch["sourceLinks"][number]["kind"]) {
  if (kind === "official") {
    return "공식";
  }

  if (kind === "news") {
    return "기사";
  }

  return "프로필";
}

function parseSourceLinkLines(value: string): MasterclassSpeakerResearch["sourceLinks"] {
  return value
    .split(/\r?\n/)
    .map((line) => {
      const [rawLabel, rawUrl, rawKind] = line.split("|").map((part) => part.trim());
      const url = normalizeResearchUrl(rawUrl ?? "");
      const kind =
        rawKind === "news" || rawKind === "profile" || rawKind === "official"
          ? rawKind
          : "profile";

      if (!rawLabel || !url) {
        return null;
      }

      return {
        label: rawLabel.slice(0, 60),
        url,
        kind,
      };
    })
    .filter((item): item is MasterclassSpeakerResearch["sourceLinks"][number] =>
      Boolean(item),
    );
}

function parseSocialLinkLines(value: string): MasterclassSpeakerResearch["socialLinks"] {
  return value
    .split(/\r?\n/)
    .map((line) => {
      const [rawLabel, rawUrl] = line.split("|").map((part) => part.trim());
      const url = normalizeResearchUrl(rawUrl ?? "");

      if (!rawLabel || !url) {
        return null;
      }

      return {
        label: rawLabel.slice(0, 60),
        url,
      };
    })
    .filter((item): item is MasterclassSpeakerResearch["socialLinks"][number] =>
      Boolean(item),
    );
}

function sourceLinksToText(links: MasterclassSpeakerResearch["sourceLinks"]) {
  return links
    .map((link) => `${link.label} | ${link.url} | ${link.kind}`)
    .join("\n");
}

function socialLinksToText(links: MasterclassSpeakerResearch["socialLinks"]) {
  return links.map((link) => `${link.label} | ${link.url}`).join("\n");
}

function ContestCard({
  contest,
  onOpen,
}: {
  contest: Contest;
  onOpen?: (contest: Contest) => void;
}) {
  const titleFit = fitText(contest.title, 310, "900 16px Inter, sans-serif", 22);
  const deadlineText = dDay(contest.deadline);
  const confirmed = !contest.source.includes("확인 필요");

  return (
    <article
      role={onOpen ? "button" : undefined}
      tabIndex={onOpen ? 0 : undefined}
      onClick={onOpen ? () => onOpen(contest) : undefined}
      onKeyDown={(event) => {
        if (!onOpen) {
          return;
        }

        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen(contest);
        }
      }}
      className={`flex min-h-[520px] flex-col overflow-hidden border border-zinc-200 bg-white transition hover:border-zinc-950 hover:shadow-[0_16px_48px_rgba(18,22,33,0.12)] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
        onOpen ? "cursor-pointer" : ""
      }`}
    >
      <div className="relative h-[250px] border-b border-zinc-100 bg-zinc-100 md:h-[258px] 2xl:h-[264px]">
        {contest.posterUrl ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={contest.posterUrl}
              alt={`${contest.title} 포스터`}
              className="h-full w-full object-cover object-center"
              loading="lazy"
            />
          </>
        ) : (
          <div className="grid h-full place-items-center bg-[linear-gradient(135deg,#0a0b10,#1f2430)] p-5 text-white">
            <div className="w-full">
              <div className="h-1.5 w-20 bg-[linear-gradient(90deg,#85E4FF,#D6589F)]" />
              <div className="mt-5 text-[11px] font-black uppercase tracking-[0.22em] text-cyan-100">
                NTRANET 2026
              </div>
              <div className="mt-3 line-clamp-3 break-keep text-xl font-black leading-tight">
                {contest.title}
              </div>
              <div className="mt-5 inline-flex items-center gap-2 border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-black">
                <ImageIcon size={14} />
                포스터 확인 필요
              </div>
            </div>
          </div>
        )}
        <div
          className={`absolute right-3 top-3 px-2.5 py-1 text-xs font-black ${
            confirmed ? "bg-emerald-500 text-white" : "bg-amber-300 text-zinc-950"
          }`}
        >
          {confirmed ? "확인" : "확인 필요"}
        </div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-start gap-2 text-[11px] font-black text-zinc-500">
          <div className="flex min-w-0 flex-wrap gap-2">
            <span className="border border-zinc-200 bg-zinc-50 px-2 py-1">{contest.source}</span>
            <span className="border border-zinc-200 bg-zinc-50 px-2 py-1">{contest.category}</span>
          </div>
          <span
            data-testid="contest-dday-badge"
            className="ml-auto shrink-0 rotate-[-1.5deg] border-2 border-red-500 bg-white px-3 py-1 text-center text-base font-black leading-none text-red-600 shadow-[0_6px_18px_rgba(239,68,68,0.12)]"
          >
            {deadlineText}
          </span>
        </div>
        <h3 className={`mt-3 break-keep font-black leading-snug ${titleFit.className} ${titleFit.lineClamp}`}>
          {contest.title}
        </h3>
        <p className="mt-2 line-clamp-1 text-xs font-bold text-zinc-500">{contest.organizer}</p>
        <p className="mt-3 line-clamp-2 break-keep text-sm leading-6 text-zinc-600">{contest.summary}</p>
        <div className="mt-2 line-clamp-2 break-keep text-xs font-black leading-5 text-blue-700">{contest.audience}</div>
        <p className="mt-2 line-clamp-2 break-keep border-l-2 border-zinc-950 pl-2 text-[11px] font-bold leading-5 text-zinc-500">
          {contest.verifiedBy}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {contest.tags.slice(0, 4).map((tag) => (
            <span key={tag} className="border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] font-bold text-zinc-600">
              {tag}
            </span>
          ))}
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 pt-2">
          <span className="text-xs font-bold text-zinc-500">
            {contest.deadline ? `마감 ${formatDate(contest.deadline)}` : "마감 일정 확인 필요"}
          </span>
          <a
            href={contest.url}
            target="_blank"
            rel="noreferrer"
            onClick={(event) => event.stopPropagation()}
            className="inline-flex h-9 items-center gap-2 border border-zinc-300 px-3 text-xs font-black transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
          >
            보기
            <ExternalLink size={13} />
          </a>
        </div>
      </div>
    </article>
  );
}

function ContestDetailDialog({
  contest,
  onClose,
}: {
  contest: Contest;
  onClose: () => void;
}) {
  const confirmed = !contest.source.includes("확인 필요");

  return (
    <div
      className="fixed inset-0 z-[120] flex items-center justify-center bg-zinc-950/62 p-3 backdrop-blur-sm md:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="contest-detail-title"
      onClick={onClose}
    >
      <div
        className="grid max-h-[92vh] w-full max-w-[1180px] overflow-hidden border border-white/25 bg-white shadow-[0_30px_120px_rgba(0,0,0,0.35)] md:grid-cols-[minmax(0,0.92fr)_minmax(360px,0.72fr)]"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="min-h-[300px] overflow-auto bg-zinc-950 p-3 md:max-h-[92vh] md:p-5">
          <div className="grid min-h-full place-items-center">
            {contest.posterUrl ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={contest.posterUrl}
                  alt={`${contest.title} 전체 포스터`}
                  className="max-h-[82vh] w-full object-contain"
                />
              </>
            ) : (
              <div className="grid min-h-[360px] w-full place-items-center border border-white/15 text-white">
                <div className="text-center">
                  <ImageIcon className="mx-auto" size={34} />
                  <p className="mt-3 text-sm font-black">포스터 확인 필요</p>
                </div>
              </div>
            )}
          </div>
        </div>
        <div className="flex max-h-[92vh] flex-col overflow-auto p-5 md:p-7">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap gap-2 text-[11px] font-black text-zinc-600">
                <span className="border border-zinc-200 bg-zinc-50 px-2 py-1">{contest.source}</span>
                <span className="border border-zinc-200 bg-zinc-50 px-2 py-1">{contest.category}</span>
                <span className={confirmed ? "bg-emerald-500 px-2 py-1 text-white" : "bg-amber-300 px-2 py-1 text-zinc-950"}>
                  {confirmed ? "확인" : "확인 필요"}
                </span>
              </div>
              <h2 id="contest-detail-title" className="mt-4 break-keep text-2xl font-black leading-tight text-zinc-950 md:text-3xl">
                {contest.title}
              </h2>
              <p className="mt-3 text-sm font-bold text-zinc-500">{contest.organizer}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center border border-zinc-200 text-zinc-600 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
              aria-label="대회 상세 닫기"
            >
              <X size={18} />
            </button>
          </div>
          <div className="mt-5 flex items-center justify-between gap-3 border-y border-zinc-200 py-4">
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.18em] text-zinc-400">Deadline</p>
              <p className="mt-1 text-sm font-black text-zinc-950">
                {contest.deadline ? `마감 ${formatDate(contest.deadline)}` : "마감 일정 확인 필요"}
              </p>
            </div>
            <span className="rotate-[-1.5deg] border-2 border-red-500 bg-white px-4 py-2 text-xl font-black leading-none text-red-600 shadow-[0_8px_24px_rgba(239,68,68,0.14)]">
              {dDay(contest.deadline)}
            </span>
          </div>
          <div className="mt-5 space-y-5">
            <section>
              <h3 className="text-sm font-black text-zinc-950">대회 요약</h3>
              <p className="mt-2 break-keep text-sm leading-7 text-zinc-700">{contest.summary}</p>
            </section>
            <section>
              <h3 className="text-sm font-black text-zinc-950">참가 대상</h3>
              <p className="mt-2 break-keep text-sm font-bold leading-7 text-blue-700">{contest.audience}</p>
            </section>
            <section>
              <h3 className="text-sm font-black text-zinc-950">확인 근거</h3>
              <p className="mt-2 break-keep border-l-2 border-zinc-950 pl-3 text-xs font-bold leading-6 text-zinc-500">
                {contest.verifiedBy}
              </p>
            </section>
            <section>
              <h3 className="text-sm font-black text-zinc-950">태그</h3>
              <div className="mt-2 flex flex-wrap gap-2">
                {contest.tags.map((tag) => (
                  <span key={tag} className="border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-bold text-zinc-600">
                    {tag}
                  </span>
                ))}
              </div>
            </section>
          </div>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <a
              href={contest.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 flex-1 items-center justify-center gap-2 bg-zinc-950 px-4 text-sm font-black text-white transition hover:bg-zinc-800"
            >
              공식 공고 보기
              <ExternalLink size={15} />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-11 flex-1 items-center justify-center border border-zinc-300 px-4 text-sm font-black text-zinc-950 transition hover:border-zinc-950"
            >
              닫기
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ContestGallery({ contests }: { contests: Contest[] }) {
  const [selectedContest, setSelectedContest] = useState<Contest | null>(null);

  return (
    <section className="mx-auto max-w-[1720px] p-4 md:p-6 2xl:p-8">
      <ViewHeader
        tone="contests"
        title="대회·공모전"
        description="대학생 전용 항목은 제외하고, 중·고등학생이 참가 가능한 창업·AI·공공데이터 대회만 관리합니다."
      />
      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {contests.map((contest) => (
          <ContestCard key={contest.id} contest={contest} onOpen={setSelectedContest} />
        ))}
      </div>
      {selectedContest ? (
        <ContestDetailDialog contest={selectedContest} onClose={() => setSelectedContest(null)} />
      ) : null}
    </section>
  );
}

function projectKindLabel(kind: ProjectKind) {
  return projectKinds.find((item) => item.id === kind)?.label ?? kind;
}

const projectWorkspaceKinds = new Set<ProjectKind>([
  "startup-team",
  "startup-personal",
  "academic-research",
]);

const projectKindVisualMap: Record<
  ProjectKind,
  {
    card: string;
    accent: string;
    badge: string;
    modeLabel: string;
  }
> = {
  "startup-team": {
    card: "bg-zinc-950 text-white hover:shadow-[0_22px_60px_rgba(18,22,33,0.22)]",
    accent: "bg-gradient-to-r from-cyan-300 to-fuchsia-400",
    badge: "bg-white text-zinc-950",
    modeLabel: "팀 보드",
  },
  "startup-personal": {
    card: "bg-white text-zinc-950 hover:bg-[#fbf9ff]",
    accent: "bg-gradient-to-r from-fuchsia-300 to-violet-300",
    badge: "bg-fuchsia-50 text-fuchsia-950",
    modeLabel: "개인 빌드",
  },
  "academic-research": {
    card: "bg-[#f7faff] text-zinc-950 hover:bg-white",
    accent: "bg-gradient-to-r from-sky-300 to-indigo-300",
    badge: "bg-sky-50 text-sky-950",
    modeLabel: "연구 로그",
  },
  "masterclass-repository": {
    card: "bg-[#fffdf7] text-zinc-950 hover:bg-white",
    accent: "bg-gradient-to-r from-amber-300 to-lime-300",
    badge: "bg-amber-50 text-amber-950",
    modeLabel: "후기 투고",
  },
  "field-trip-portfolio": {
    card: "bg-[#f8fcff] text-zinc-950 hover:bg-white",
    accent: "bg-gradient-to-r from-cyan-300 to-emerald-300",
    badge: "bg-cyan-50 text-cyan-950",
    modeLabel: "현장 기록",
  },
  "growth-record": {
    card: "bg-white text-zinc-950 hover:bg-zinc-50",
    accent: "bg-gradient-to-r from-zinc-950 to-cyan-300",
    badge: "bg-zinc-100 text-zinc-950",
    modeLabel: "성장 아카이브",
  },
};

function ProjectBoard({
  projects,
  setProjects,
  activeKind,
  setActiveKind,
  selectedProjectId,
  setSelectedProjectId,
  mobileDetailOpen,
  setMobileDetailOpen,
  teacher,
  masterclasses,
  onNotice,
}: {
  projects: StudentProject[];
  setProjects: Dispatch<SetStateAction<StudentProject[]>>;
  activeKind: ProjectKind;
  setActiveKind: (kind: ProjectKind) => void;
  selectedProjectId: string;
  setSelectedProjectId: (id: string) => void;
  mobileDetailOpen: boolean;
  setMobileDetailOpen: (open: boolean) => void;
  teacher: boolean;
  masterclasses: MasterclassItem[];
  onNotice: (message: string) => void;
}) {
  const visibleProjects = teacher
    ? projects.filter((project) => project.visibility === "public")
    : projects;
  const activeKindMeta =
    projectKinds.find((kind) => kind.id === activeKind) ?? projectKinds[0];
  const filteredProjects = visibleProjects.filter(
    (project) => project.kind === activeKind,
  );
  const activeProject =
    filteredProjects.find((project) => project.id === selectedProjectId) ??
    filteredProjects[0] ??
    null;

  function openKind(kind: ProjectKind) {
    const nextProjectId =
      visibleProjects.find((project) => project.kind === kind)?.id ?? "";
    setActiveKind(kind);
    setSelectedProjectId(nextProjectId);
    setMobileDetailOpen(true);
  }

  function updateProject(id: string, patch: Partial<StudentProject>) {
    setProjects((current) =>
      current.map((project) =>
        project.id === id
          ? { ...project, ...patch, updatedAt: isoDate(new Date()) }
          : project,
      ),
    );
  }

  function inviteMember(event: FormEvent<HTMLFormElement>, project: StudentProject) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const member = String(form.get("member") ?? "");

    if (!member || project.members.includes(member)) {
      return;
    }

    updateProject(project.id, { members: [...project.members, member] });
    event.currentTarget.reset();
    onNotice(`${member}님에게 프로젝트 초대 알림을 보냈습니다.`);
  }

  if (!mobileDetailOpen) {
    return (
      <section className="mx-auto max-w-[1920px] p-4 md:p-6 2xl:p-8">
        <ViewHeader
          tone="projects"
          title="프로젝트"
          description={
            teacher
              ? "학생들이 공개로 설정한 프로젝트와 투고형 기록을 카테고리별로 확인합니다."
              : "6개 저장소 중 하나를 선택해 프로젝트 관리 또는 글쓰기 작업공간으로 들어갑니다."
          }
        />

        <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {projectKinds.map((kind) => {
            const count = visibleProjects.filter(
              (project) => project.kind === kind.id,
            ).length;
            const visual = projectKindVisualMap[kind.id];

            return (
              <button
                key={kind.id}
                type="button"
                data-testid={`project-kind-${kind.id}`}
                onClick={() => openKind(kind.id)}
                className={`min-h-40 border border-zinc-200 p-5 text-left transition hover:border-zinc-950 ${visual.card}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className={`mb-4 h-1.5 w-14 ${visual.accent}`} />
                    <div className="break-keep text-xl font-black leading-snug">
                      {kind.label}
                    </div>
                  </div>
                  <span className={`shrink-0 px-2 py-1 text-xs font-black ${visual.badge}`}>
                    {count}
                  </span>
                </div>
                <p className={`mt-3 break-keep text-sm leading-6 ${kind.id === "startup-team" ? "text-white/70" : "text-zinc-500"}`}>
                  {kind.description}
                </p>
                <div className={`mt-4 inline-flex border px-2.5 py-1 text-xs font-black ${kind.id === "startup-team" ? "border-white/20 text-white" : "border-zinc-200 text-zinc-600"}`}>
                  {visual.modeLabel}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-[1920px] p-4 md:p-6 2xl:p-8">
      <button
        type="button"
        onClick={() => setMobileDetailOpen(false)}
        className="mb-4 inline-flex h-10 items-center gap-2 border border-zinc-300 bg-white px-3 text-sm font-black transition hover:border-zinc-950"
      >
        <ChevronLeft size={17} />
        프로젝트 카테고리
      </button>

      {projectWorkspaceKinds.has(activeKind) ? (
        <ProjectWorkspacePanel
          activeKindMeta={activeKindMeta}
          projects={filteredProjects}
          activeProject={activeProject}
          selectedProjectId={selectedProjectId}
          setSelectedProjectId={setSelectedProjectId}
          updateProject={updateProject}
          inviteMember={inviteMember}
          teacher={teacher}
        />
      ) : (
        <EditorialWorkspacePanel
          activeKind={activeKind}
          activeKindMeta={activeKindMeta}
          projects={filteredProjects}
          activeProject={activeProject}
          selectedProjectId={selectedProjectId}
          setSelectedProjectId={setSelectedProjectId}
          updateProject={updateProject}
          masterclasses={masterclasses}
          teacher={teacher}
          onNotice={onNotice}
        />
      )}
    </section>
  );
}

function ProjectWorkspacePanel({
  activeKindMeta,
  projects,
  activeProject,
  selectedProjectId,
  setSelectedProjectId,
  updateProject,
  inviteMember,
  teacher,
}: {
  activeKindMeta: (typeof projectKinds)[number];
  projects: StudentProject[];
  activeProject: StudentProject | null;
  selectedProjectId: string;
  setSelectedProjectId: (id: string) => void;
  updateProject: (id: string, patch: Partial<StudentProject>) => void;
  inviteMember: (event: FormEvent<HTMLFormElement>, project: StudentProject) => void;
  teacher: boolean;
}) {
  return (
    <section className="border border-zinc-200 bg-white p-4 md:p-5" data-testid="project-kind-panel">
      <div className="flex flex-col gap-2 border-b border-zinc-100 pb-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="brand-gradient mb-3 h-1.5 w-16" />
          <h2 className="break-keep text-2xl font-black">{activeKindMeta.label}</h2>
          <p className="mt-2 break-keep text-sm leading-6 text-zinc-500">
            {activeKindMeta.description}
          </p>
        </div>
        <div className="text-xs font-black text-zinc-500">
          카드를 선택하면 세부 설정이 열립니다.
        </div>
      </div>

      {projects.length ? (
        <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(420px,560px)_minmax(0,1fr)]">
          <div className="space-y-4">
            {projects.map((project) => (
              <ProjectWorkspaceCard
                key={project.id}
                project={project}
                selected={project.id === selectedProjectId}
                onSelect={() => setSelectedProjectId(project.id)}
              />
            ))}
          </div>

          {activeProject ? (
            <ProjectDetailEditor
              project={activeProject}
              updateProject={updateProject}
              inviteMember={inviteMember}
              teacher={teacher}
            />
          ) : null}
        </div>
      ) : (
        <div className="mt-5 border border-dashed border-zinc-200 bg-zinc-50 p-6 text-sm text-zinc-500">
          이 카테고리에 표시할 프로젝트가 없습니다.
        </div>
      )}
    </section>
  );
}

function ProjectWorkspaceCard({
  project,
  selected,
  onSelect,
}: {
  project: StudentProject;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className={`block w-full border bg-white p-4 text-left transition ${
        selected
          ? "border-zinc-950 shadow-[0_18px_48px_rgba(18,22,33,0.10)]"
          : "border-zinc-200 hover:border-zinc-950"
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] font-black text-zinc-600">
          {projectKindLabel(project.kind)}
        </span>
        <span
          className={`px-2 py-1 text-[11px] font-black ${
            project.visibility === "public"
              ? "bg-emerald-50 text-emerald-700"
              : "bg-zinc-100 text-zinc-500"
          }`}
        >
          {project.visibility === "public" ? "공개" : "비공개"}
        </span>
      </div>
      <h3 className="mt-4 line-clamp-2 break-keep text-lg font-black leading-snug">
        {project.title}
      </h3>
      <p className="mt-2 line-clamp-2 break-keep text-sm leading-6 text-zinc-600">
        {project.summary}
      </p>
      <div className="mt-4">
        <div className="flex items-center justify-between text-xs font-black text-zinc-500">
          <span>{project.owner}</span>
          <span>{project.progress}%</span>
        </div>
        <div className="mt-2 h-2 bg-zinc-100">
          <div className="h-full brand-gradient" style={{ width: `${project.progress}%` }} />
        </div>
      </div>
    </button>
  );
}

function ProjectDetailEditor({
  project,
  updateProject,
  inviteMember,
  teacher,
}: {
  project: StudentProject;
  updateProject: (id: string, patch: Partial<StudentProject>) => void;
  inviteMember: (event: FormEvent<HTMLFormElement>, project: StudentProject) => void;
  teacher: boolean;
}) {
  return (
    <aside className="min-h-[520px] border border-zinc-200 bg-zinc-50 p-4">
      <h2 className="text-xl font-black">프로젝트 작업공간</h2>
      <p className="mt-2 break-keep text-sm leading-6 text-zinc-500">
        진행률, 공개 범위, 팀원, 실행 링크를 관리합니다.
      </p>

      <div className="mt-5 border border-zinc-200 bg-white p-4">
        <h3 className="break-keep text-2xl font-black leading-tight">
          {project.title}
        </h3>
        <p className="mt-3 break-keep text-sm leading-6 text-zinc-600">
          {project.summary}
        </p>

        <label className="mt-5 block">
          <span className="mb-2 block text-xs font-black text-zinc-500">진행률</span>
          <input
            type="range"
            min={0}
            max={100}
            disabled={teacher}
            value={project.progress}
            onChange={(event) =>
              updateProject(project.id, { progress: Number(event.target.value) })
            }
            className="w-full accent-zinc-950"
          />
        </label>

        {!teacher ? (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {(["public", "private"] as ProjectVisibility[]).map((visibility) => (
              <button
                key={visibility}
                type="button"
                onClick={() => updateProject(project.id, { visibility })}
                className={`h-10 border text-xs font-black ${
                  project.visibility === visibility
                    ? "border-zinc-950 bg-zinc-950 text-white"
                    : "border-zinc-300 bg-white"
                }`}
              >
                {visibility === "public" ? "공개" : "비공개"}
              </button>
            ))}
          </div>
        ) : null}

        {project.kind === "startup-team" && !teacher ? (
          <form onSubmit={(event) => inviteMember(event, project)} className="mt-3 border border-zinc-200 bg-zinc-50 p-3">
            <div className="text-xs font-black text-zinc-500">팀원 초대</div>
            <div className="mt-2 grid grid-cols-[1fr_auto] gap-2">
              <select name="member" className="h-10 min-w-0 border border-zinc-300 bg-white px-2 text-sm outline-none focus:border-zinc-950">
                {studentDirectory
                  .filter((student) => !project.members.includes(student))
                  .map((student) => (
                    <option key={student}>{student}</option>
                  ))}
              </select>
              <button className="h-10 bg-zinc-950 px-3 text-xs font-black text-white">초대</button>
            </div>
          </form>
        ) : null}

        <div className="mt-4">
          <div className="mb-2 text-xs font-black text-zinc-500">팀/작성자</div>
          <div className="flex flex-wrap gap-1.5">
            {[project.owner, ...project.members.filter((member) => member !== project.owner)].map((member) => (
              <span key={member} className="border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs font-bold text-zinc-600">
                {member}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-2 text-xs font-black text-zinc-500">링크</div>
          {project.links.length ? (
            <div className="flex flex-wrap gap-2">
              {project.links.map((link) => (
                <a
                  key={link.url}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-9 items-center gap-2 border border-zinc-300 bg-white px-3 text-xs font-black transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
                >
                  {link.label}
                  <ExternalLink size={13} />
                </a>
              ))}
            </div>
          ) : (
            <div className="border border-dashed border-zinc-200 bg-zinc-50 p-3 text-xs text-zinc-500">
              등록된 실행 링크가 없습니다.
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}

function EditorialWorkspacePanel({
  activeKind,
  activeKindMeta,
  projects,
  activeProject,
  selectedProjectId,
  setSelectedProjectId,
  updateProject,
  masterclasses,
  teacher,
  onNotice,
}: {
  activeKind: ProjectKind;
  activeKindMeta: (typeof projectKinds)[number];
  projects: StudentProject[];
  activeProject: StudentProject | null;
  selectedProjectId: string;
  setSelectedProjectId: (id: string) => void;
  updateProject: (id: string, patch: Partial<StudentProject>) => void;
  masterclasses: MasterclassItem[];
  teacher: boolean;
  onNotice: (message: string) => void;
}) {
  const editor = useEditor({
    extensions: [StarterKit],
    content: `<p>${activeProject?.summary ?? "새 글의 초안을 작성하세요."}</p>`,
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class:
          "min-h-[260px] border border-zinc-300 bg-white p-4 text-sm leading-7 outline-none focus:border-zinc-950",
      },
    },
  });
  const selectedMasterclass =
    activeProject?.relatedMasterclassId ?? masterclasses[0]?.id ?? "";
  const activeProjectId = activeProject?.id;
  const activeProjectSummary = activeProject?.summary ?? "";

  useEffect(() => {
    editor?.setEditable(!teacher);
  }, [editor, teacher]);

  useEffect(() => {
    if (!editor || !activeProjectId) {
      return;
    }

    editor.commands.setContent({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: activeProjectSummary
            ? [{ type: "text", text: activeProjectSummary }]
            : [],
        },
      ],
    });
  }, [activeProjectId, activeProjectSummary, editor]);

  return (
    <section className="border border-zinc-200 bg-white p-4 md:p-5" data-testid="project-kind-panel">
      <div className="flex flex-col gap-2 border-b border-zinc-100 pb-4 md:flex-row md:items-end md:justify-between">
        <div>
          <div className="brand-gradient mb-3 h-1.5 w-16" />
          <h2 className="break-keep text-2xl font-black">{activeKindMeta.label}</h2>
          <p className="mt-2 break-keep text-sm leading-6 text-zinc-500">
            {activeKindMeta.description}
          </p>
        </div>
        <div className="text-xs font-black text-zinc-500">
          투고형 글쓰기 저장소
        </div>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(280px,360px)_minmax(0,1fr)]">
        <aside className="space-y-3">
          {projects.length ? (
            projects.map((project) => (
              <button
                key={project.id}
                type="button"
                onClick={() => setSelectedProjectId(project.id)}
                className={`w-full border p-4 text-left transition ${
                  project.id === selectedProjectId
                    ? "border-zinc-950 bg-zinc-950 text-white"
                    : "border-zinc-200 bg-white hover:border-zinc-950"
                }`}
              >
                <div className="text-xs font-black opacity-70">
                  {project.owner} · {project.updatedAt}
                </div>
                <h3 className="mt-2 break-keep text-lg font-black leading-snug">
                  {project.title}
                </h3>
                <p className={`mt-2 line-clamp-3 break-keep text-sm leading-6 ${
                  project.id === selectedProjectId ? "text-white/70" : "text-zinc-500"
                }`}>
                  {project.summary}
                </p>
              </button>
            ))
          ) : (
            <div className="border border-dashed border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-500">
              아직 투고된 글이 없습니다.
            </div>
          )}
        </aside>

        <main className="min-w-0 border border-zinc-200 bg-zinc-50 p-4">
          <div className="grid gap-3 md:grid-cols-[1fr_auto]">
            <label className="block">
              <span className="mb-2 block text-xs font-black text-zinc-500">
                제목
              </span>
              <input
                value={activeProject?.title ?? ""}
                disabled={teacher || !activeProject}
                onChange={(event) =>
                  activeProject
                    ? updateProject(activeProject.id, { title: event.target.value })
                    : undefined
                }
                className="h-11 w-full border border-zinc-300 bg-white px-3 text-sm font-black outline-none focus:border-zinc-950 disabled:bg-zinc-100"
              />
            </label>
            {activeKind === "masterclass-repository" ? (
              <label className="block md:min-w-64">
                <span className="mb-2 block text-xs font-black text-zinc-500">
                  완료된 Masterclass
                </span>
                <select
                  value={selectedMasterclass}
                  disabled={teacher || !activeProject}
                  onChange={(event) =>
                    activeProject
                      ? updateProject(activeProject.id, {
                          relatedMasterclassId: event.target.value,
                        })
                      : undefined
                  }
                  className="h-11 w-full border border-zinc-300 bg-white px-3 text-sm outline-none focus:border-zinc-950 disabled:bg-zinc-100"
                >
                  {masterclasses.map((session) => (
                    <option key={session.id} value={session.id}>
                      {session.speaker} · {formatDate(session.date)}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>

          <div className="mt-4 flex flex-wrap gap-2 border border-zinc-200 bg-white p-2">
            <button
              type="button"
              disabled={!editor || teacher}
              onClick={() => editor?.chain().focus().toggleBold().run()}
              className="h-8 border border-zinc-300 px-3 text-xs font-black disabled:opacity-40"
            >
              B
            </button>
            <button
              type="button"
              disabled={!editor || teacher}
              onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
              className="h-8 border border-zinc-300 px-3 text-xs font-black disabled:opacity-40"
            >
              H2
            </button>
            <button
              type="button"
              disabled={!editor || teacher}
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
              className="h-8 border border-zinc-300 px-3 text-xs font-black disabled:opacity-40"
            >
              목록
            </button>
          </div>
          <div className="mt-3">
            <EditorContent editor={editor} />
          </div>

          <div className="mt-4 grid gap-2 md:grid-cols-[1fr_auto] md:items-center">
            <div className="text-xs leading-5 text-zinc-500">
              TipTap/ProseMirror 기반 에디터입니다. 후기, 포트폴리오, 개인 성장 기록을 투고형 글로 저장합니다.
            </div>
            <button
              type="button"
              disabled={teacher || !activeProject}
              onClick={() => {
                if (!activeProject) return;
                updateProject(activeProject.id, {
                  summary: editor?.getText().slice(0, 220) || activeProject.summary,
                });
                onNotice("투고형 기록을 저장했습니다.");
              }}
              className="h-10 bg-zinc-950 px-4 text-xs font-black text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              저장·투고
            </button>
          </div>
        </main>
      </div>
    </section>
  );
}

function MasterclassCompactView({
  sessions,
  activeId,
  setActiveId,
  mobileDetailOpen,
  setMobileDetailOpen,
  onNotice,
  researchBySession,
  canEditResearch,
  researchEditorName,
  onSaveResearch,
}: {
  sessions: MasterclassItem[];
  activeId: string;
  setActiveId: (id: string) => void;
  mobileDetailOpen: boolean;
  setMobileDetailOpen: (open: boolean) => void;
  onNotice: (message: string) => void;
  researchBySession: Record<string, MasterclassSpeakerResearch>;
  canEditResearch: boolean;
  researchEditorName: string;
  onSaveResearch: (sessionId: string, research: MasterclassSpeakerResearch) => void;
}) {
  const active = sessions.find((session) => session.id === activeId) ?? sessions[0];
  if (!active) {
    return null;
  }
  const research = researchBySession[active.id] ?? {
    sessionId: active.id,
    updatedAt: new Date().toISOString().slice(0, 10),
    status: "source-limited",
    summary: active.summary,
    verifiedFacts: ["NCS 공식 포스터와 학교 공지를 1차 출처로 표시합니다."],
    sourceLinks: active.links.map((link) => ({
      label: link.label,
      url: link.url,
      kind: "official" as const,
    })),
    socialLinks: [],
    reliabilityNote:
      "자동화가 찾은 외부 연사 정보는 동일 인물 검증이 끝난 뒤 수동으로 추가합니다.",
  };

  return (
    <section className="mx-auto max-w-[1920px] p-4 md:p-6 2xl:p-8">
      <ViewHeader
        tone="masterclass"
        title="Masterclass"
        description="공식 포스터와 핵심 정보, 후기 작성 흐름을 한 화면에서 다룹니다."
      />
      <div className="mt-5 grid gap-5 xl:grid-cols-[320px_minmax(0,1fr)_340px]">
        <aside className={`${mobileDetailOpen ? "hidden md:block" : "block"} min-w-0 space-y-2 overflow-auto xl:max-h-[calc(100dvh-230px)] thin-scrollbar`}>
          {sessions.map((session) => (
            <button
              key={session.id}
              type="button"
              onClick={() => {
                setActiveId(session.id);
                setMobileDetailOpen(true);
              }}
              className={`grid w-full grid-cols-[54px_minmax(0,1fr)] gap-3 border p-2 text-left transition ${
                session.id === active.id
                  ? "border-zinc-950 bg-zinc-950 text-white"
                  : "border-zinc-200 bg-white hover:border-zinc-950"
              }`}
            >
              <div className="aspect-[3/4] overflow-hidden bg-zinc-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={session.posterUrl}
                  alt=""
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-black">{session.speaker}</div>
                <div
                  className={`mt-1 line-clamp-2 text-xs leading-5 ${
                    session.id === active.id ? "text-white/70" : "text-zinc-500"
                  }`}
                >
                  {session.title}
                </div>
                <div className="mt-2 text-[11px] font-bold">
                  {formatDate(session.date)}
                </div>
              </div>
            </button>
          ))}
        </aside>

        <main className={`${mobileDetailOpen ? "block" : "hidden md:block"} min-w-0 overflow-hidden border border-zinc-200 bg-white p-4 md:p-5`}>
          <button
            type="button"
            onClick={() => setMobileDetailOpen(false)}
            className="mb-3 inline-flex h-10 items-center gap-2 border border-zinc-300 bg-white px-3 text-sm font-black md:hidden"
          >
            <ChevronLeft size={17} />
            Masterclass 목록
          </button>
          <div className="grid gap-5 2xl:grid-cols-[minmax(220px,340px)_minmax(0,1fr)]">
            <div className="flex items-start justify-center overflow-hidden border border-zinc-200 bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={active.posterUrl}
                alt={`${active.speaker} Masterclass poster`}
                className="h-auto max-h-[560px] w-full object-contain"
              />
            </div>
            <div className="min-w-0 overflow-hidden">
              <div className="brand-gradient mb-5 h-1.5 w-20" />
              <div className="text-xs font-black uppercase tracking-[0.18em] text-zinc-500">
                Masterclass Brief
              </div>
              <h2 className="mt-3 break-words text-2xl font-black leading-tight 2xl:text-3xl">
                {active.title}
              </h2>
              <div className="mt-4 grid gap-2 text-sm md:grid-cols-2">
                <div className="border border-zinc-200 bg-zinc-50 p-3">
                  <b>연사</b>
                  <div className="mt-1">{active.speaker}</div>
                </div>
                <div className="border border-zinc-200 bg-zinc-50 p-3">
                  <b>일시</b>
                  <div className="mt-1">{formatDate(active.date)}</div>
                </div>
                <div className="border border-zinc-200 bg-zinc-50 p-3 md:col-span-2">
                  <b>장소</b>
                  <div className="mt-1 break-keep">{active.location}</div>
                </div>
              </div>
              <p className="mt-4 break-keep text-sm leading-7 text-zinc-600">
                {active.summary}
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                {active.links.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-10 items-center gap-2 border border-zinc-300 px-3 text-xs font-black transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
                  >
                    {link.label}
                    <ExternalLink size={14} />
                  </a>
                ))}
              </div>
            </div>
          </div>
        </main>

        <aside className={`${mobileDetailOpen ? "block" : "hidden md:block"} min-w-0`}>
          <Panel title="후기·정리 작성">
            <form
              onSubmit={(event) => {
                event.preventDefault();
                onNotice(`${active.speaker} Masterclass 정리 초안을 저장했습니다.`);
              }}
            >
              <select className="h-10 w-full border border-zinc-300 px-2 text-sm outline-none focus:border-zinc-950">
                {sessions.map((session) => (
                  <option key={session.id}>
                    {session.speaker} · {formatDate(session.date)}
                  </option>
                ))}
              </select>
              <textarea
                className="mt-3 min-h-48 w-full resize-none border border-zinc-300 p-3 text-sm leading-6 outline-none focus:border-zinc-950"
                placeholder="핵심 인사이트, 인상 깊은 문장, 다음 질문, 프로젝트에 적용할 점을 적어두세요."
              />
              <button className="mt-3 h-10 w-full bg-zinc-950 text-xs font-black text-white">
                정리 저장
              </button>
            </form>
          </Panel>
          <Panel title="검증 보강" className="mt-5">
            <div className="flex items-center justify-between gap-3">
              <span
                className={`border px-2 py-1 text-[11px] font-black uppercase tracking-[0.12em] ${
                  research.status === "verified"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-amber-200 bg-amber-50 text-amber-700"
                }`}
              >
                {research.status === "verified" ? "verified" : "source-limited"}
              </span>
              <span className="text-[11px] font-bold text-zinc-400">
                {research.updatedAt}
              </span>
            </div>
            <p className="mt-3 break-keep text-xs leading-6 text-zinc-600">
              {research.summary}
            </p>
            <div className="mt-3 border border-zinc-200 bg-zinc-50 p-3">
              <div className="text-xs font-black">검증 기준</div>
              <ul className="mt-2 space-y-1.5 text-xs leading-5 text-zinc-600">
                {research.verifiedFacts.slice(0, 4).map((fact) => (
                  <li key={fact}>· {fact}</li>
                ))}
              </ul>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {research.sourceLinks.map((link) => (
                <a
                  key={`${link.kind}-${link.url}`}
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 border border-zinc-300 px-2 text-[11px] font-black transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
                >
                  {sourceKindLabel(link.kind)} · {link.label}
                  <ExternalLink size={12} />
                </a>
              ))}
            </div>
            {research.socialLinks.length ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {research.socialLinks.map((link) => (
                  <a
                    key={link.url}
                    href={link.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex h-8 items-center gap-1.5 border border-cyan-200 bg-cyan-50 px-2 text-[11px] font-black text-cyan-700 transition hover:border-cyan-700"
                  >
                    {link.label}
                    <ExternalLink size={12} />
                  </a>
                ))}
              </div>
            ) : null}
            <p className="mt-3 break-keep border-t border-zinc-100 pt-3 text-xs leading-6 text-zinc-500">
              {research.reliabilityNote}
            </p>
            {canEditResearch ? (
              <form
                key={active.id}
                data-testid="masterclass-research-editor"
                className="mt-4 space-y-3 border border-zinc-300 bg-white p-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  const formData = new FormData(event.currentTarget);
                  const summary = String(formData.get("summary") ?? "").trim();
                  const reliabilityNote = String(
                    formData.get("reliabilityNote") ?? "",
                  ).trim();
                  const verifiedFacts = String(formData.get("verifiedFacts") ?? "")
                    .split(/\r?\n/)
                    .map((line) => line.trim())
                    .filter(Boolean)
                    .slice(0, 8);
                  const sourceLinks = parseSourceLinkLines(
                    String(formData.get("sourceLinks") ?? ""),
                  );
                  const socialLinks = parseSocialLinkLines(
                    String(formData.get("socialLinks") ?? ""),
                  );
                  const status =
                    formData.get("status") === "verified" ? "verified" : "source-limited";

                  onSaveResearch(active.id, {
                    sessionId: active.id,
                    updatedAt: new Date().toISOString().slice(0, 10),
                    status,
                    summary: summary || active.summary,
                    verifiedFacts: verifiedFacts.length
                      ? verifiedFacts
                      : ["NCS 공식 포스터와 학교 공지를 1차 출처로 표시합니다."],
                    sourceLinks: sourceLinks.length
                      ? sourceLinks
                      : active.links.map((link) => ({
                          label: link.label,
                          url: link.url,
                          kind: "official" as const,
                        })),
                    socialLinks,
                    reliabilityNote:
                      reliabilityNote ||
                      "동일 인물 검증이 끝난 자료만 보강 링크로 유지합니다.",
                  });
                }}
              >
                <div className="text-xs font-black">
                  {researchEditorName} 전용 수정 UI
                </div>
                <label className="block text-xs font-bold text-zinc-600">
                  상태
                  <select
                    name="status"
                    defaultValue={research.status}
                    className="mt-1 h-9 w-full border border-zinc-300 px-2 text-xs outline-none focus:border-zinc-950"
                  >
                    <option value="source-limited">source-limited</option>
                    <option value="verified">verified</option>
                  </select>
                </label>
                <label className="block text-xs font-bold text-zinc-600">
                  연사 정보 메모
                  <textarea
                    name="summary"
                    defaultValue={research.summary}
                    className="mt-1 min-h-20 w-full resize-none border border-zinc-300 p-2 text-xs leading-5 outline-none focus:border-zinc-950"
                  />
                </label>
                <label className="block text-xs font-bold text-zinc-600">
                  검증 기준 한 줄씩
                  <textarea
                    name="verifiedFacts"
                    defaultValue={research.verifiedFacts.join("\n")}
                    className="mt-1 min-h-20 w-full resize-none border border-zinc-300 p-2 text-xs leading-5 outline-none focus:border-zinc-950"
                  />
                </label>
                <label className="block text-xs font-bold text-zinc-600">
                  출처 링크
                  <textarea
                    name="sourceLinks"
                    defaultValue={sourceLinksToText(research.sourceLinks)}
                    placeholder="라벨 | https://... | official/news/profile"
                    className="mt-1 min-h-20 w-full resize-none border border-zinc-300 p-2 text-xs leading-5 outline-none focus:border-zinc-950"
                  />
                </label>
                <label className="block text-xs font-bold text-zinc-600">
                  소셜·프로필 링크
                  <textarea
                    name="socialLinks"
                    defaultValue={socialLinksToText(research.socialLinks)}
                    placeholder="LinkedIn | https://..."
                    className="mt-1 min-h-16 w-full resize-none border border-zinc-300 p-2 text-xs leading-5 outline-none focus:border-zinc-950"
                  />
                </label>
                <label className="block text-xs font-bold text-zinc-600">
                  신뢰도 메모
                  <textarea
                    name="reliabilityNote"
                    defaultValue={research.reliabilityNote}
                    className="mt-1 min-h-16 w-full resize-none border border-zinc-300 p-2 text-xs leading-5 outline-none focus:border-zinc-950"
                  />
                </label>
                <button className="h-10 w-full bg-zinc-950 text-xs font-black text-white">
                  검증 보강 저장
                </button>
              </form>
            ) : (
              <div
                data-testid="masterclass-research-locked"
                className="mt-4 border border-zinc-200 bg-zinc-50 p-3 text-xs leading-6 text-zinc-500"
              >
                연사 프로필과 외부 링크 보강은 {researchEditorName}에게만 열려 있습니다.
                자동화 결과는 유지하되, 동일 인물 검증이 불명확한 정보는 이곳에서 수동 검수 후 추가합니다.
              </div>
            )}
          </Panel>
        </aside>
      </div>
    </section>
  );
}

function PeopleDirectory({
  profileName,
  userId,
  feedback,
  setFeedback,
  feedbackAnonymous,
  setFeedbackAnonymous,
  feedbackItems,
  setFeedbackItems,
}: {
  profileName: string;
  userId: string;
  feedback: string;
  setFeedback: (value: string) => void;
  feedbackAnonymous: boolean;
  setFeedbackAnonymous: (value: boolean) => void;
  feedbackItems: FeedbackItem[];
  setFeedbackItems: Dispatch<SetStateAction<FeedbackItem[]>>;
}) {
  return (
    <section className="mx-auto max-w-[1920px] p-4 md:p-6 2xl:p-8">
      <ViewHeader
        tone="people"
        title="구성원"
        description="교사 연락처를 빠르게 훑고, 필요한 건의는 익명 또는 실명으로 남깁니다."
      />
      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(260px,380px)_minmax(0,1fr)]">
        <Panel title="교사 연락처">
          <div className="max-h-[calc(100dvh-260px)] space-y-2 overflow-auto thin-scrollbar">
            {teacherContacts.map((contact) => (
              <article
                key={`${contact.name}-${contact.role}`}
                className="grid grid-cols-[42px_minmax(0,1fr)] gap-3 border border-zinc-200 bg-zinc-50 p-3"
              >
                <div className="brand-gradient flex h-10 w-10 items-center justify-center text-sm font-black">
                  {contact.name.slice(0, 1)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate text-sm font-black">{contact.name}</h3>
                    <span className="shrink-0 border border-zinc-200 bg-white px-1.5 py-0.5 text-[10px] font-black text-zinc-500">
                      {contact.role}
                    </span>
                  </div>
                  <div className="mt-2 flex min-w-0 items-center gap-2 text-xs font-semibold text-zinc-600">
                    <Globe2 size={15} className="shrink-0" />
                    <span className="truncate">{contact.email}</span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </Panel>

        <Panel title="건의함">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!feedback.trim()) {
                return;
              }
              setFeedbackItems((items) => [
                {
                  id: `feedback-${Date.now()}`,
                  ownerId: userId,
                  author: feedbackAnonymous ? "익명" : profileName,
                  text: feedback.trim(),
                  createdAt: new Date().toLocaleString("ko-KR"),
                },
                ...items,
              ]);
              setFeedback("");
            }}
            className="border border-zinc-200 bg-zinc-50 p-3"
          >
            <textarea
              aria-label="건의 내용"
              value={feedback}
              onChange={(event) => setFeedback(event.target.value)}
              className="min-h-32 w-full resize-none border border-zinc-300 bg-white p-3 text-sm leading-6 outline-none focus:border-zinc-950"
              placeholder="개선 제안, 수업 피드백, 운영 건의를 적어주세요."
            />
            <div className="mt-3 grid grid-cols-[1fr_1fr_auto] gap-2">
              {[
                { label: "익명", value: true },
                { label: "실명", value: false },
              ].map((option) => (
                <button
                  key={option.label}
                  type="button"
                  onClick={() => setFeedbackAnonymous(option.value)}
                  className={`h-10 border text-xs font-black ${
                    feedbackAnonymous === option.value
                      ? "border-zinc-950 bg-zinc-950 text-white"
                      : "border-zinc-200 bg-white"
                  }`}
                >
                  {option.label}
                </button>
              ))}
              <button className="h-10 bg-zinc-950 px-4 text-sm font-black text-white">
                등록
              </button>
            </div>
          </form>
          <div className="mt-4 max-h-[420px] space-y-2 overflow-auto thin-scrollbar">
            {feedbackItems.length ? (
              feedbackItems.map((item) => (
                <div key={item.id} className="border border-zinc-200 bg-white p-3 text-sm">
                  <div className="flex items-start justify-between gap-3 text-xs text-zinc-500">
                    <div className="min-w-0 truncate">
                      {item.author} · {item.createdAt}
                    </div>
                    {item.ownerId === userId ? (
                      <button
                        type="button"
                        onClick={() =>
                          setFeedbackItems((items) =>
                            items.filter((entry) => entry.id !== item.id),
                          )
                        }
                        className="shrink-0 border border-zinc-200 bg-white px-2 py-1 text-[11px] font-black transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                        aria-label="건의 삭제"
                      >
                        삭제
                      </button>
                    ) : null}
                  </div>
                  <div className="mt-2 break-keep leading-6">{item.text}</div>
                </div>
              ))
            ) : (
              <div className="border border-dashed border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-500">
                아직 등록된 건의가 없습니다.
              </div>
            )}
          </div>
        </Panel>
      </div>
    </section>
  );
}

function fileFromBoardItem(item: BoardItem): FilePreview | null {
  if (!item.attachment) {
    return null;
  }

  return {
    id: item.id,
    title: item.title,
    fileName: item.attachment,
    url: item.attachmentUrl,
    mimeType: item.attachmentMimeType,
    note: item.summary,
  };
}

function fileKind(file: FilePreview) {
  const name = file.fileName.toLowerCase();
  const mime = file.mimeType?.toLowerCase() ?? "";

  if (mime.includes("presentation") || /\.(ppt|pptx)$/.test(name)) {
    return "presentation";
  }

  if (mime.includes("pdf") || name.endsWith(".pdf")) {
    return "pdf";
  }

  if (mime.startsWith("image/") || /\.(png|jpe?g|gif|webp|svg)$/.test(name)) {
    return "image";
  }

  return "file";
}

function publicFileUrl(url: string) {
  if (/^https?:\/\//i.test(url)) {
    return url;
  }

  if (typeof window === "undefined") {
    return url;
  }

  return new URL(url, window.location.origin).toString();
}

function FilePreviewDialog({
  file,
  onClose,
}: {
  file: FilePreview;
  onClose: () => void;
}) {
  const kind = fileKind(file);
  const absoluteUrl = file.url ? publicFileUrl(file.url) : "";
  const officeViewerUrl =
    kind === "presentation" && absoluteUrl
      ? `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(absoluteUrl)}`
      : "";

  return (
    <div className="fixed inset-0 z-50 bg-zinc-950/62 p-3 backdrop-blur-sm md:p-6" role="dialog" aria-modal="true">
      <section className="mx-auto flex h-full max-w-6xl flex-col border border-zinc-200 bg-white shadow-[0_24px_90px_rgba(0,0,0,0.28)]">
        <header className="flex items-start justify-between gap-4 border-b border-zinc-200 p-4 md:p-5">
          <div className="min-w-0">
            <div className="text-xs font-black uppercase tracking-[0.16em] text-zinc-500">
              자료 미리보기
            </div>
            <h2 className="mt-2 truncate text-xl font-black">{file.title}</h2>
            <p className="mt-1 truncate text-sm text-zinc-500">{file.fileName}</p>
          </div>
          <button
            type="button"
            aria-label="미리보기 닫기"
            onClick={onClose}
            className="flex h-10 w-10 shrink-0 items-center justify-center border border-zinc-300 transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
          >
            <X size={18} />
          </button>
        </header>
        <div className="min-h-0 flex-1 bg-[#f4f6fa] p-3 md:p-5">
          {absoluteUrl ? (
            kind === "image" ? (
              <div className="flex h-full items-center justify-center overflow-auto bg-white">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={file.url} alt={file.title} className="max-h-full max-w-full object-contain" />
              </div>
            ) : kind === "pdf" ? (
              <iframe title={file.title} src={file.url} className="h-full min-h-[68vh] w-full border border-zinc-200 bg-white" />
            ) : kind === "presentation" ? (
              <iframe title={file.title} src={officeViewerUrl} className="h-full min-h-[68vh] w-full border border-zinc-200 bg-white" />
            ) : (
              <div className="grid h-full min-h-[58vh] place-items-center border border-zinc-200 bg-white p-8 text-center">
                <div>
                  <FileText className="mx-auto text-zinc-400" size={44} />
                  <h3 className="mt-4 text-xl font-black">브라우저 미리보기가 제한된 파일입니다.</h3>
                  <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-500">
                    이 형식은 바로 열기 대신 원본 파일 링크로 확인합니다.
                  </p>
                </div>
              </div>
            )
          ) : (
            <div className="grid h-full min-h-[58vh] place-items-center border border-dashed border-zinc-300 bg-white p-8 text-center">
              <div>
                <FileText className="mx-auto text-zinc-400" size={44} />
                <h3 className="mt-4 text-xl font-black">원본 파일 URL이 아직 연결되지 않았습니다.</h3>
                <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-500">
                  하이클래스에서 내려받은 파일을 public/hiclass 폴더에 넣거나 교사용 운영에서 파일 URL을 등록하면 여기서 바로 열립니다.
                </p>
              </div>
            </div>
          )}
        </div>
        <footer className="flex flex-col gap-3 border-t border-zinc-200 p-4 text-sm md:flex-row md:items-center md:justify-between">
          <p className="min-w-0 leading-6 text-zinc-500">{file.note ?? "자료 설명이 없습니다."}</p>
          {absoluteUrl ? (
            <a
              href={file.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 border border-zinc-300 px-3 text-xs font-black transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
            >
              원본 열기
              <ExternalLink size={14} />
            </a>
          ) : null}
        </footer>
      </section>
    </div>
  );
}

function BoardCard({
  item,
  compact = false,
  onOpen,
}: {
  item: BoardItem;
  compact?: boolean;
  onOpen?: (item: BoardItem) => void;
}) {
  return (
    <article className={`border border-zinc-200 bg-white transition hover:border-zinc-950 ${compact ? "p-2.5" : "p-4"}`}>
      <div className="flex items-center gap-2">
        <span className="bg-zinc-950 px-2 py-1 text-[11px] font-black text-white">{item.type}</span>
        {item.required ? <span className="bg-rose-50 px-2 py-1 text-[11px] font-black text-rose-700">필독</span> : null}
        {item.submitted ? <CheckCircle2 size={16} className="ml-auto text-emerald-600" /> : null}
      </div>
      <button
        type="button"
        onClick={() => onOpen?.(item)}
        className={`block w-full text-left font-black leading-snug hover:underline ${compact ? "mt-2 text-[15px]" : "mt-3 text-lg"}`}
      >
        <span className="line-clamp-2">{item.title}</span>
      </button>
      <div className={`${compact ? "mt-1.5" : "mt-2"} truncate text-xs font-bold text-zinc-500`}>{item.teacher} · {item.subject}</div>
      <p className={`${compact ? "mt-1.5 line-clamp-1 text-xs leading-5" : "mt-3 text-sm leading-6"} text-zinc-600`}>{item.summary}</p>
      <div className={`${compact ? "mt-2" : "mt-4"} flex flex-wrap gap-2 text-xs font-semibold text-zinc-500`}>
        <span>{formatDate(item.date)}</span>
        {item.due ? <span className="text-rose-600">마감 {formatDate(item.due)}</span> : null}
        {item.attachment ? <span>{item.attachment}</span> : null}
      </div>
    </article>
  );
}

function AssignmentClassroom({
  item,
  items,
  onOpen,
  onPreview,
  onNotice,
}: {
  item: BoardItem;
  items: BoardItem[];
  onOpen: (item: BoardItem) => void;
  onPreview: (file: FilePreview) => void;
  onNotice: (message: string) => void;
}) {
  const [activeTab, setActiveTab] = useState<"게시판" | "수업 과제" | "사용자">("게시판");
  const itemFile = fileFromBoardItem(item);
  const assignmentItems = items.filter((entry) => entry.type === "과제");
  const classUsers = [
    { name: item.teacher, role: "담당 교사" },
    ...studentDirectory.slice(0, 10).map((name) => ({ name, role: "학생" })),
  ];

  return (
    <div className="space-y-5">
      <section className="overflow-hidden border border-zinc-200 bg-white">
        <div className="grid-field-dark min-h-56 p-6 text-white md:p-8">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="brand-gradient mb-5 h-1.5 w-20" />
              <h1 className="max-w-4xl text-3xl font-black leading-tight md:text-5xl">
                {item.subject}
              </h1>
              <p className="mt-3 text-lg font-bold text-white/80">{item.teacher}</p>
            </div>
            <div className="hidden border border-white/18 bg-white/10 px-4 py-3 text-right text-xs font-black text-white/70 md:block">
              클래스룸형 과제
            </div>
          </div>
        </div>
        <div className="flex gap-7 border-b border-zinc-200 px-5 text-sm font-black">
          {(["게시판", "수업 과제", "사용자"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveTab(tab)}
              aria-current={activeTab === tab ? "page" : undefined}
              data-testid={`assignment-tab-${tab}`}
              className={`h-14 border-b-4 ${
                activeTab === tab
                  ? "border-blue-600 text-blue-700"
                  : "border-transparent text-zinc-500"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="space-y-4">
          <div className="border border-zinc-200 bg-white p-4">
            <h2 className="text-base font-black">곧 마감되는 과제</h2>
            <p className="mt-3 text-sm leading-6 text-zinc-600">
              {item.due ? `${dDay(item.due)} · ${formatDate(item.due)}까지 제출` : "마감일이 지정되지 않았습니다."}
            </p>
            <button
              type="button"
              onClick={() => onNotice("제출 상태 패널은 현재 과제별 제출 로그와 연결됩니다.")}
              className="mt-4 h-10 w-full border border-zinc-300 text-xs font-black text-blue-700"
            >
              제출 상태 보기
            </button>
          </div>
          <div className="border border-zinc-200 bg-white p-4">
            <h2 className="text-base font-black">과목 자료</h2>
            <div className="mt-3 space-y-2 text-sm text-zinc-600">
              {items.slice(0, 3).map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => onOpen(entry)}
                  className="block w-full truncate border border-zinc-100 bg-zinc-50 px-3 py-2 text-left hover:border-zinc-300"
                >
                  {entry.title}
                </button>
              ))}
            </div>
          </div>
        </aside>

        <div className="space-y-4">
          {activeTab === "게시판" ? (
            <>
              <article className="border border-zinc-200 bg-white p-5" data-testid="assignment-active-card">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div>
                    <div className="text-xs font-black text-blue-700">{item.type}</div>
                    <h2 className="mt-2 break-keep text-2xl font-black" data-testid="assignment-active-title">
                      {item.title}
                    </h2>
                    <p className="mt-2 text-sm font-bold text-zinc-500">
                      {item.teacher} · {formatDate(item.date)}
                    </p>
                  </div>
                  {item.due ? (
                    <div className="shrink-0 border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-black text-rose-700">
                      {dDay(item.due)}
                    </div>
                  ) : null}
                </div>
                <div className="mt-5 border-t border-zinc-100 pt-5">
                  <h3 className="text-sm font-black">과제 본문</h3>
                  <p className="mt-3 break-keep text-sm leading-7 text-zinc-700">{item.summary}</p>
                  <div className="mt-4 grid gap-2 text-sm md:grid-cols-3">
                    <div className="border border-zinc-200 bg-zinc-50 p-3">
                      <b>제출 기준</b>
                      <p className="mt-2 text-xs leading-5 text-zinc-500">본문 안내를 읽고 과목별 산출물을 제출합니다.</p>
                    </div>
                    <div className="border border-zinc-200 bg-zinc-50 p-3">
                      <b>마감</b>
                      <p className="mt-2 text-xs leading-5 text-zinc-500">
                        {item.due ? `${dDay(item.due)} · ${formatDate(item.due)}` : "마감 없음"}
                      </p>
                    </div>
                    <div className="border border-zinc-200 bg-zinc-50 p-3">
                      <b>자료</b>
                      <p className="mt-2 truncate text-xs leading-5 text-zinc-500">
                        {item.attachment ?? "첨부자료 없음"}
                      </p>
                    </div>
                  </div>
                </div>
                {item.attachment ? (
                  <div className="mt-5 border border-zinc-200 bg-zinc-50 p-3 text-sm font-bold text-zinc-600">
                    첨부자료 · {item.attachment}
                  </div>
                ) : null}
                <div className="mt-6 grid gap-3 md:grid-cols-3">
                  {["내 제출물", "댓글", "자료"].map((label) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => {
                        if (label === "자료") {
                          if (itemFile) {
                            onPreview(itemFile);
                          } else {
                            onNotice("이 과제에는 아직 연결된 자료 파일이 없습니다.");
                          }
                          return;
                        }

                        onNotice(label === "내 제출물" ? "제출물 작성/업로드 패널을 열 준비가 됐습니다." : "댓글 스레드 패널을 열 준비가 됐습니다.");
                      }}
                      className="h-11 border border-zinc-300 text-xs font-black hover:border-zinc-950"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </article>

              <div className="space-y-3">
                {items.filter((entry) => entry.id !== item.id).map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => onOpen(entry)}
                    className="flex w-full items-start gap-4 rounded-none border border-zinc-200 bg-[#f1f5fb] p-4 text-left transition hover:border-blue-400"
                  >
                    <FileText size={20} className="mt-1 shrink-0 text-zinc-700" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-black">{entry.teacher}님이 새 게시물 등록: {entry.title}</div>
                      <div className="mt-1 text-xs text-zinc-500">{formatDate(entry.date)}</div>
                    </div>
                    <span className="text-xl font-black text-zinc-400">⋮</span>
                  </button>
                ))}
              </div>
            </>
          ) : null}

          {activeTab === "수업 과제" ? (
            <section className="border border-zinc-200 bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-black">수업 과제</h2>
                <span className="border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs font-black text-zinc-500">
                  {assignmentItems.length}개
                </span>
              </div>
              <div className="mt-4 space-y-3">
                {(assignmentItems.length ? assignmentItems : items).map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    onClick={() => onOpen(entry)}
                    className={`grid w-full gap-3 border p-4 text-left transition md:grid-cols-[auto_minmax(0,1fr)_auto] md:items-center ${
                      entry.id === item.id ? "border-blue-500 bg-blue-50" : "border-zinc-200 bg-white hover:border-zinc-950"
                    }`}
                  >
                    <ClipboardList size={20} className="text-zinc-700" />
                    <div className="min-w-0">
                      <div className="break-keep text-sm font-black">{entry.title}</div>
                      <div className="mt-1 text-xs font-bold text-zinc-500">
                        {entry.teacher} · 게시 {formatDate(entry.date)}
                      </div>
                    </div>
                    <div className="justify-self-start border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-black text-rose-700 md:justify-self-end">
                      {entry.due ? dDay(entry.due) : "마감 없음"}
                    </div>
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {activeTab === "사용자" ? (
            <section className="border border-zinc-200 bg-white p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-xl font-black">사용자</h2>
                <span className="border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs font-black text-zinc-500">
                  {classUsers.length}명
                </span>
              </div>
              <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {classUsers.map((member) => (
                  <article key={`${member.name}-${member.role}`} className="flex items-center gap-3 border border-zinc-200 bg-zinc-50 p-3">
                    <div className="brand-gradient flex h-10 w-10 shrink-0 items-center justify-center text-sm font-black">
                      {member.name.slice(0, 1)}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-black">{member.name}</div>
                      <div className="truncate text-xs font-bold text-zinc-500">{member.role}</div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function ResourceFolderWorkspace({
  folder,
  boardItems,
  resources,
  onOpenFile,
  onUpload,
  onPermission,
  canManage,
}: {
  folder?: ResourceFolder;
  boardItems: BoardItem[];
  resources: TeacherResourceUpload[];
  onOpenFile: (file: FilePreview) => void;
  onUpload: () => void;
  onPermission: () => void;
  canManage: boolean;
}) {
  if (!folder) {
    return null;
  }

  const files = [
    ...resources.map((resource) => ({
      id: resource.id,
      title: resource.title,
      meta: resource.fileName,
      note: resource.note,
      fileName: resource.fileName,
      url: resource.fileUrl,
      mimeType: resource.mimeType,
    })),
    ...boardItems
      .filter((item) => item.attachment)
      .map((item) => ({
        id: item.id,
        title: item.title,
        meta: item.attachment ?? "첨부자료",
        note: item.summary,
        fileName: item.attachment ?? "첨부자료",
        url: item.attachmentUrl,
        mimeType: item.attachmentMimeType,
      })),
  ];

  return (
    <section className="border border-zinc-200 bg-white">
      <div className="border-b border-zinc-100 p-4 md:p-5">
        <div className="brand-gradient mb-4 h-1.5 w-16" />
        <h2 className="break-keep text-xl font-black md:text-2xl">{folder.subject}</h2>
        <p className="mt-2 text-sm text-zinc-500">{folder.teacher} · {folder.room}</p>
        <p className="mt-3 line-clamp-3 break-keep text-sm leading-6 text-zinc-600 md:mt-4">{folder.description}</p>
      </div>
      <div className="grid gap-4 p-4 md:p-5 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="space-y-3">
          {(files.length ? files : [{ id: "empty", title: "등록된 자료가 없습니다", meta: "교사용 운영에서 업로드하면 여기에 표시됩니다.", note: "", fileName: "첨부 파일 없음", url: undefined, mimeType: undefined }]).map((file) => (
            <article key={file.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 border border-zinc-200 bg-zinc-50 p-3 md:flex md:items-start md:gap-4 md:p-4">
              <FileText size={20} className="mt-1 shrink-0 text-zinc-700" />
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-black">{file.title}</h3>
                <p className="mt-1 truncate text-xs font-bold text-zinc-500">{file.meta}</p>
                {file.note ? <p className="mt-2 line-clamp-2 text-xs leading-5 text-zinc-600">{file.note}</p> : null}
              </div>
              <button
                type="button"
                onClick={() =>
                  onOpenFile({
                    id: file.id,
                    title: file.title,
                    fileName: file.fileName ?? file.meta,
                    url: file.url,
                    mimeType: file.mimeType,
                    note: file.note,
                  })
                }
                className="col-span-2 h-9 shrink-0 border border-zinc-300 px-3 text-xs font-black hover:border-zinc-950 md:col-auto md:h-auto md:py-2"
              >
                열기
              </button>
            </article>
          ))}
        </div>
        <aside className="space-y-3">
          {canManage ? (
            <>
              <button type="button" onClick={onUpload} className="h-11 w-full bg-zinc-950 text-sm font-black text-white">자료 업로드</button>
              <button type="button" onClick={onPermission} className="h-11 w-full border border-zinc-300 text-sm font-black">폴더 권한</button>
            </>
          ) : (
            <div className="border border-zinc-200 bg-zinc-50 p-4 text-xs font-bold leading-5 text-zinc-500">
              학생 계정은 등록된 자료를 열람할 수 있습니다. 자료 등록과 폴더 권한 관리는 교사 계정에서 처리합니다.
            </div>
          )}
          <div className="border border-zinc-200 bg-zinc-50 p-4 text-xs leading-5 text-zinc-500">
            5MB 이하 파일은 바로 등록되고, 더 큰 파일이나 PPTX 뷰어가 필요한 자료는 공개 URL을 등록하면 미리보기로 연결됩니다.
          </div>
        </aside>
      </div>
    </section>
  );
}

const scheduleToneClass = {
  cyan: "bg-[#dff5ff]",
  rose: "bg-[#fde2ea]",
  amber: "bg-[#fff2cc]",
  mint: "bg-[#dff3d6]",
} satisfies Record<ScheduleTone, string>;

const scheduleToneOrder: ScheduleTone[] = ["cyan", "rose", "amber", "mint"];

function sameScheduleCell(a: ScheduleCell, b: ScheduleCell) {
  return (
    a.subject === b.subject &&
    a.teacher === b.teacher &&
    a.category === b.category &&
    a.groupLabel === b.groupLabel
  );
}

function buildDefaultScheduleMerge(schedule: ScheduleCell[][]) {
  const merged: Record<string, MergeSpan> = {};
  const hidden = new Set<string>();

  for (let row = 0; row < schedule.length; row += 1) {
    const first = schedule[row]?.[0];
    if (
      first &&
      ["혁신가 스토리", "LUNCH", "멘토링/상담"].includes(first.subject) &&
      schedule[row].every((cell) => sameScheduleCell(cell, first))
    ) {
      merged[`${row}-0`] = { rows: 1, cols: classDays.length };
      for (let col = 1; col < classDays.length; col += 1) {
        hidden.add(`${row}-${col}`);
      }
    }
  }

  for (let col = 0; col < classDays.length; col += 1) {
    let row = 0;
    while (row < schedule.length) {
      const key = `${row}-${col}`;
      if (hidden.has(key)) {
        row += 1;
        continue;
      }

      const cell = schedule[row]?.[col];
      if (!cell || cell.category === "break") {
        row += 1;
        continue;
      }

      let rowSpan = 1;
      while (
        row + rowSpan < schedule.length &&
        !hidden.has(`${row + rowSpan}-${col}`) &&
        sameScheduleCell(cell, schedule[row + rowSpan][col])
      ) {
        rowSpan += 1;
      }

      if (rowSpan > 1) {
        merged[key] = { rows: rowSpan, cols: merged[key]?.cols ?? 1 };
        for (let offset = 1; offset < rowSpan; offset += 1) {
          hidden.add(`${row + offset}-${col}`);
        }
      }

      row += rowSpan;
    }
  }

  return { merged, hidden };
}

function buildScheduleToneMap(
  schedule: ScheduleCell[][],
  merged: Record<string, MergeSpan>,
  hidden: Set<string>,
) {
  const masterByPosition = new Map<string, string>();
  const toneByMaster = new Map<string, ScheduleTone>();

  for (let row = 0; row < schedule.length; row += 1) {
    for (let col = 0; col < classDays.length; col += 1) {
      const key = `${row}-${col}`;
      if (hidden.has(key)) {
        continue;
      }

      const span = merged[key] ?? { rows: 1, cols: 1 };
      for (let r = row; r < row + span.rows; r += 1) {
        for (let c = col; c < col + span.cols; c += 1) {
          masterByPosition.set(`${r}-${c}`, key);
        }
      }
    }
  }

  for (let row = 0; row < schedule.length; row += 1) {
    for (let col = 0; col < classDays.length; col += 1) {
      const key = `${row}-${col}`;
      if (hidden.has(key) || toneByMaster.has(key)) {
        continue;
      }

      const cell = schedule[row]?.[col];
      if (!cell || cell.category === "break") {
        continue;
      }

      const span = merged[key] ?? { rows: 1, cols: 1 };
      const used = new Set<ScheduleTone>();

      for (let r = row; r < row + span.rows; r += 1) {
        for (let c = col; c < col + span.cols; c += 1) {
          for (const neighbor of [`${r - 1}-${c}`, `${r}-${c - 1}`]) {
            const neighborMaster = masterByPosition.get(neighbor);
            const tone = neighborMaster ? toneByMaster.get(neighborMaster) : undefined;
            if (tone && neighborMaster !== key) {
              used.add(tone);
            }
          }
        }
      }

      toneByMaster.set(
        key,
        scheduleToneOrder.find((tone) => !used.has(tone)) ?? scheduleToneOrder[0],
      );
    }
  }

  return toneByMaster;
}

function ExcelSchedule({
  schedule,
  userName,
  showChoicePairs,
}: {
  schedule: ScheduleCell[][];
  userName: string;
  showChoicePairs: boolean;
}) {
  const [selectedCell, setSelectedCell] = useState("0-0");
  const [selectedCells, setSelectedCells] = useState<Set<string>>(new Set(["0-0"]));
  const [editingCell, setEditingCell] = useState<string | null>(null);
  const [dragAnchor, setDragAnchor] = useState<string | null>(null);
  const defaultMerge = useMemo(() => buildDefaultScheduleMerge(schedule), [schedule]);
  const [mergedCells, setMergedCells] = useState<Record<string, MergeSpan>>(defaultMerge.merged);
  const [hiddenCells, setHiddenCells] = useState<Set<string>>(defaultMerge.hidden);
  const [cellStyles, setCellStyles] = useState<Record<string, CellStyle>>({});
  const [cellTexts, setCellTexts] = useState<Record<string, string>>({});
  const cellRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const activeAlign = cellStyles[selectedCell]?.align ?? "center";
  const AlignIcon = activeAlign === "left" ? AlignLeft : activeAlign === "center" ? AlignCenter : AlignRight;
  const toneByCell = useMemo(
    () => buildScheduleToneMap(schedule, mergedCells, hiddenCells),
    [hiddenCells, mergedCells, schedule],
  );

  useEffect(() => {
    function handleMouseUp() {
      setDragAnchor(null);
    }

    window.addEventListener("mouseup", handleMouseUp);
    return () => window.removeEventListener("mouseup", handleMouseUp);
  }, []);

  useEffect(() => {
    if (!editingCell) {
      return;
    }

    const element = cellRefs.current[editingCell];
    if (!element) {
      return;
    }

    element.focus();

    const range = document.createRange();
    range.selectNodeContents(element);
    range.collapse(false);

    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }, [editingCell]);

  function defaultCellText(cell: ScheduleCell) {
    const label = cell.groupLabel ? `${cell.groupLabel}\n` : "";
    return `${label}${[cell.subject, cell.teacher].filter(Boolean).join("\n")}`;
  }

  function setSelectedStyle(style: Partial<CellStyle>) {
    setCellStyles((current) => ({
      ...current,
      ...Array.from(selectedCells).reduce<Record<string, CellStyle>>(
        (next, key) => {
          next[key] = {
            ...current[key],
            ...style,
          };
          return next;
        },
        {},
      ),
    }));
  }

  function cycleAlign() {
    const order: CellAlignment[] = ["left", "center", "right"];
    const next = order[(order.indexOf(activeAlign) + 1) % order.length];
    setSelectedStyle({ align: next });
  }

  function parseCellKey(key: string) {
    const [row, col] = key.split("-").map(Number);
    return { row, col };
  }

  function rangeSelection(fromKey: string, toKey: string) {
    const from = parseCellKey(fromKey);
    const to = parseCellKey(toKey);
    const next = new Set<string>();
    const rowStart = Math.min(from.row, to.row);
    const rowEnd = Math.max(from.row, to.row);
    const colStart = Math.min(from.col, to.col);
    const colEnd = Math.max(from.col, to.col);

    for (let row = rowStart; row <= rowEnd; row += 1) {
      for (let col = colStart; col <= colEnd; col += 1) {
        const key = `${row}-${col}`;
        if (!hiddenCells.has(key)) {
          next.add(key);
        }
      }
    }

    return next;
  }

  function selectCell(cellKey: string, event: MouseEvent<HTMLDivElement>) {
    if (editingCell && editingCell !== cellKey) {
      setEditingCell(null);
    }

    if (event.shiftKey) {
      setSelectedCells(rangeSelection(selectedCell, cellKey));
      setSelectedCell(cellKey);
      return;
    }

    if (event.ctrlKey || event.metaKey) {
      setSelectedCells((current) => {
        const next = new Set(current);
        if (next.has(cellKey) && next.size > 1) {
          next.delete(cellKey);
        } else {
          next.add(cellKey);
        }
        return next;
      });
      setSelectedCell(cellKey);
      return;
    }

    setSelectedCell(cellKey);
    setSelectedCells(new Set([cellKey]));
  }

  function beginEdit(cellKey: string, event: MouseEvent<HTMLDivElement>) {
    event.preventDefault();
    setSelectedCell(cellKey);
    setSelectedCells(new Set([cellKey]));
    setEditingCell(cellKey);
  }

  function toggleMerge() {
    const selected = Array.from(selectedCells)
      .map(parseCellKey)
      .sort((a, b) => a.row - b.row || a.col - b.col);

    if (!selected.length) {
      return;
    }

    const rows = selected.map((cell) => cell.row);
    const cols = selected.map((cell) => cell.col);
    const minRow = Math.min(...rows);
    const maxRow = Math.max(...rows);
    const minCol = Math.min(...cols);
    const maxCol = Math.max(...cols);
    const masterKey = `${minRow}-${minCol}`;
    const existingSpan = mergedCells[masterKey];

    if (existingSpan && selectedCells.size === 1) {
      setMergedCells((current) => {
        const next = { ...current };
        delete next[masterKey];
        return next;
      });
      setHiddenCells((current) => {
        const next = new Set(current);
        for (let row = minRow; row < minRow + existingSpan.rows; row += 1) {
          for (let col = minCol; col < minCol + existingSpan.cols; col += 1) {
            next.delete(`${row}-${col}`);
          }
        }
        return next;
      });
      return;
    }

    const rowCount = maxRow - minRow + 1;
    const colCount = maxCol - minCol + 1;
    const rectangular = selected.length > 1 && selected.length === rowCount * colCount;

    if (!rectangular) {
      return;
    }

    setMergedCells((current) => {
      const next = { ...current };
      next[masterKey] = { rows: rowCount, cols: colCount };
      return next;
    });
    setHiddenCells((current) => {
      const next = new Set(current);
      for (let row = minRow; row <= maxRow; row += 1) {
        for (let col = minCol; col <= maxCol; col += 1) {
          const key = `${row}-${col}`;
          if (key !== masterKey) {
            next.add(key);
          }
        }
      }
      return next;
    });
    setSelectedCell(masterKey);
    setSelectedCells(new Set([masterKey]));
  }

  return (
    <div className="min-w-[1040px] text-[12px]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border border-zinc-300 bg-white p-3">
        <div>
          <div className="brand-display text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">
            2026년 6월 수업시간표
          </div>
          <div className="mt-1 text-sm font-black">
            {showChoicePairs ? "교사용 선택반 통합 보기" : `${userName} 개인 시간표`}
          </div>
        </div>
        <div className="text-xs font-bold text-zinc-500">
          선택과목은 로그인 사용자 기준으로 자동 반영됩니다.
        </div>
      </div>
      <div className="sticky left-0 top-0 z-10 mb-3 flex flex-wrap items-center gap-2 border border-zinc-300 bg-white p-2">
        <button
          type="button"
          onClick={() => setSelectedStyle({ bold: !cellStyles[selectedCell]?.bold })}
          className={`h-8 border px-3 font-black ${cellStyles[selectedCell]?.bold ? "border-zinc-950 bg-zinc-950 text-white" : "border-zinc-300"}`}
          title="굵게"
        >
          B
        </button>
        <button
          type="button"
          onClick={cycleAlign}
          className="flex h-8 w-9 items-center justify-center border border-zinc-300"
          title={`정렬: ${activeAlign === "left" ? "왼쪽" : activeAlign === "center" ? "가운데" : "오른쪽"}`}
          aria-label="정렬 순환"
        >
          <AlignIcon size={15} />
        </button>
        <button
          type="button"
          data-testid="planner-merge"
          onClick={toggleMerge}
          className="h-8 border border-zinc-300 px-3 font-black"
        >
          병합
        </button>
        <span className="border-l border-zinc-200 pl-2 text-xs font-bold text-zinc-500">
          {selectedCells.size}칸 선택 · 더블클릭 편집
        </span>
        <select onChange={(event) => setSelectedStyle({ size: event.target.value })} className="h-8 border border-zinc-300 px-2 text-xs font-bold">
          <option value="12px">12px</option>
          <option value="13px">13px</option>
          <option value="14px">14px</option>
          <option value="16px">16px</option>
        </select>
        {["#111827", "#1d4ed8", "#be123c", "#047857"].map((color) => (
          <button
            key={color}
            type="button"
            onClick={() => setSelectedStyle({ color })}
            aria-label={`글자색 ${color}`}
            className="h-8 w-8 border border-zinc-300"
            style={{ backgroundColor: color }}
          />
        ))}
        {["#ffffff", "#d9ead3", "#f4cccc", "#fff2cc", "#c9daf8", "#fce5cd"].map((fill) => (
          <button
            key={fill}
            type="button"
            onClick={() => setSelectedStyle({ fill })}
            aria-label={`셀 색 ${fill}`}
            className="h-8 w-8 border border-zinc-300"
            style={{ backgroundColor: fill }}
          />
        ))}
      </div>
      <div className="grid grid-cols-[48px_98px_repeat(5,minmax(116px,1fr))] border-l border-t border-zinc-300">
        <div className="border-b border-r border-zinc-300 bg-zinc-100 p-2 text-center font-black">#</div>
        <div className="border-b border-r border-zinc-300 bg-zinc-100 p-2 text-center font-black">시간</div>
        {classDays.map((day) => (
          <div key={day} className="border-b border-r border-zinc-300 bg-zinc-100 p-2 text-center font-black">{day}</div>
        ))}
        {classRows.map((row, rowIndex) => [
          <div key={`${row.label}-num`} className="border-b border-r border-zinc-300 bg-zinc-50 p-2 text-center font-mono">{rowIndex + 1}</div>,
          <div key={`${row.label}-time`} className="border-b border-r border-zinc-300 bg-zinc-50 p-2 font-bold">
            <div>{row.label}</div>
            <div className="text-[11px] text-zinc-500">{row.time}</div>
          </div>,
          ...classDays.map((day, colIndex) => {
            const cell = schedule[rowIndex][colIndex];
            const cellKey = `${rowIndex}-${colIndex}`;
            const style = cellStyles[cellKey];
            const editing = editingCell === cellKey;
            const align = style?.align ?? "center";
            const tone = toneByCell.get(cellKey);
            const alignClass =
              align === "left"
                ? "items-center justify-start text-left"
                : align === "right"
                  ? "items-center justify-end text-right"
                  : "items-center justify-center text-center";
            if (hiddenCells.has(cellKey)) {
              return null;
            }
            return (
              <div
                key={`${day}-${row.label}`}
                data-testid={`schedule-cell-${rowIndex}-${colIndex}`}
                data-editing={editing ? "true" : "false"}
                data-selected={selectedCells.has(cellKey) ? "true" : "false"}
                ref={(node) => {
                  cellRefs.current[cellKey] = node;
                }}
                contentEditable={editing}
                suppressContentEditableWarning
                onMouseDown={(event) => {
                  if (editing) {
                    return;
                  }

                  event.preventDefault();
                  selectCell(cellKey, event);
                  setDragAnchor(cellKey);
                }}
                onMouseEnter={(event) => {
                  if (dragAnchor && !editing && event.buttons === 1) {
                    setSelectedCells(rangeSelection(dragAnchor, cellKey));
                  }
                }}
                onDoubleClick={(event) => beginEdit(cellKey, event)}
                onBlur={() => setEditingCell(null)}
                onInput={(event) =>
                  setCellTexts((current) => ({
                    ...current,
                    [cellKey]: event.currentTarget?.innerText ?? "",
                  }))
                }
                style={{
                  backgroundColor: style?.fill,
                  color: style?.color,
                  fontSize: style?.size,
                  textAlign: align,
                  gridColumn: mergedCells[cellKey]
                    ? `span ${mergedCells[cellKey].cols} / span ${mergedCells[cellKey].cols}`
                    : undefined,
                  gridRow: mergedCells[cellKey]
                    ? `span ${mergedCells[cellKey].rows} / span ${mergedCells[cellKey].rows}`
                    : undefined,
                  minHeight: mergedCells[cellKey]
                    ? `${42 * mergedCells[cellKey].rows}px`
                    : undefined,
                  whiteSpace: "pre-line",
                }}
                className={`flex min-h-[42px] border-b border-r border-zinc-300 p-1.5 leading-tight outline-none transition ${alignClass} ${
                  editing ? "cursor-text select-text bg-white shadow-[inset_0_0_0_2px_#2563eb]" : "cursor-cell select-none"
                } ${style?.bold === false ? "font-semibold" : "font-bold"} ${
                  style?.fill ? "" : cell.category === "break" ? cellTone.break : tone ? scheduleToneClass[tone] : cellTone[cell.category ?? "common"]
                } ${selectedCells.has(cellKey) ? "shadow-[inset_0_0_0_2px_#18181b]" : ""}`}
              >
                {cellTexts[cellKey] ?? defaultCellText(cell)}
              </div>
            );
          }),
        ])}
      </div>
    </div>
  );
}

function WeeklyPlanner() {
  return (
    <div className="grid min-w-[900px] grid-cols-7 border-l border-t border-zinc-300 text-sm">
      {["월", "화", "수", "목", "금", "토", "일"].map((day) => (
        <div key={day} className="min-h-44 border-b border-r border-zinc-300 bg-white p-3">
          <div className="font-black">{day}</div>
          <div contentEditable suppressContentEditableWarning className="mt-3 min-h-28 rounded-none border border-dashed border-zinc-300 p-2 text-zinc-600 outline-none focus:border-zinc-950">
            계획 입력
          </div>
        </div>
      ))}
    </div>
  );
}

function MonthlyPlanner() {
  const today = new Date();
  const monthDays = buildMonth(today.getFullYear(), today.getMonth());
  const todayIso = isoDate(today);
  const monthLabel = new Intl.DateTimeFormat("ko-KR", {
    year: "numeric",
    month: "long",
  }).format(today);

  return (
    <div className="min-w-[900px] text-sm">
      <div className="flex items-center justify-between border border-b-0 border-zinc-300 bg-white p-3">
        <div>
          <div className="text-xs font-black uppercase tracking-[0.16em] text-zinc-500">Monthly Planner</div>
          <div className="mt-1 text-xl font-black">{monthLabel}</div>
        </div>
        <div className="border border-zinc-950 bg-zinc-950 px-3 py-2 text-xs font-black text-white">
          오늘 {formatDate(todayIso)}
        </div>
      </div>
      <div className="grid grid-cols-7 border-l border-t border-zinc-300">
        {["일", "월", "화", "수", "목", "금", "토"].map((day) => (
          <div key={day} className="border-b border-r border-zinc-300 bg-zinc-100 p-2 text-center text-xs font-black text-zinc-500">
            {day}
          </div>
        ))}
        {monthDays.map((date) => {
          const dateIso = isoDate(date);
          const isToday = dateIso === todayIso;
          const muted = date.getMonth() !== today.getMonth();

          return (
            <div
              key={dateIso}
              className={`min-h-24 border-b border-r border-zinc-300 bg-white p-2 ${
                isToday ? "shadow-[inset_0_0_0_2px_#18181b]" : ""
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-black ${muted ? "text-zinc-300" : "text-zinc-500"}`}>{date.getDate()}</span>
                {isToday ? <span className="bg-zinc-950 px-1.5 py-0.5 text-[10px] font-black text-white">오늘</span> : null}
              </div>
              <div contentEditable suppressContentEditableWarning className="mt-2 min-h-12 text-xs leading-5 outline-none focus:bg-zinc-50" />
            </div>
          );
        })}
      </div>
    </div>
  );
}

function CalendarView({
  cursor,
  events,
  currentUserName,
  onCursorChange,
  onCreateEvent,
}: {
  cursor: Date;
  events: CalendarEvent[];
  currentUserName: string;
  onCursorChange: (date: Date) => void;
  onCreateEvent: (event: CalendarEvent) => void;
}) {
  const categories = Object.keys(eventTone) as CalendarEvent["category"][];
  const [viewMode, setViewMode] = useState<CalendarViewMode>("month");
  const [selectedDate, setSelectedDate] = useState(() => isoDate(cursor));
  const [calendarQuery, setCalendarQuery] = useState("");
  const [activeCategories, setActiveCategories] =
    useState<CalendarEvent["category"][]>(categories);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const monthDays = buildMonth(cursor.getFullYear(), cursor.getMonth());
  const weekDays = buildWeek(cursor);
  const todayIso = isoDate(new Date());
  const query = calendarQuery.trim().toLowerCase();
  const filteredEvents = useMemo(() => {
    const categorySet = new Set(activeCategories);

    return events
      .filter((event) => categorySet.has(event.category))
      .filter((event) =>
        query
          ? `${event.title} ${event.owner} ${event.category} ${event.time}`
              .toLowerCase()
              .includes(query)
          : true,
      )
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }, [activeCategories, events, query]);
  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();

    for (const event of filteredEvents) {
      const bucket = map.get(event.date) ?? [];
      bucket.push(event);
      map.set(event.date, bucket);
    }

    return map;
  }, [filteredEvents]);
  const selectedDateEvents = eventsByDate.get(selectedDate) ?? [];
  const agendaEvents = filteredEvents
    .filter((event) => event.date >= isoDate(new Date(cursor.getFullYear(), cursor.getMonth(), 1)))
    .slice(0, 24);
  const upcomingEvents = filteredEvents
    .filter((event) => event.date >= todayIso)
    .slice(0, 6);
  const selectedDateLabel = new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "long",
  }).format(dateFromIso(selectedDate));

  function focusDate(date: Date) {
    setSelectedDate(isoDate(date));
    onCursorChange(date);
  }

  function moveCalendar(offset: number) {
    let next: Date;

    if (viewMode === "day") {
      next = addDays(cursor, offset);
    } else if (viewMode === "week") {
      next = addDays(cursor, offset * 7);
    } else {
      next = new Date(cursor.getFullYear(), cursor.getMonth() + offset, 1);
    }

    focusDate(next);
  }

  function goToday() {
    focusDate(new Date());
  }

  function toggleCategory(category: CalendarEvent["category"]) {
    setActiveCategories((current) =>
      current.includes(category)
        ? current.filter((item) => item !== category)
        : [...current, category],
    );
  }

  function submitQuickEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get("title") ?? "").trim();
    const date = String(form.get("date") ?? selectedDate);
    const time = String(form.get("time") ?? "09:00");
    const category = String(form.get("category") ?? "내부행사") as CalendarEvent["category"];

    if (!title) {
      return;
    }

    onCreateEvent({
      id: `calendar-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title,
      date,
      time,
      category,
      owner: currentUserName,
      createdByUserId: currentUserName,
      createdAt: new Date().toISOString(),
    });
    focusDate(dateFromIso(date));
    setQuickAddOpen(false);
    event.currentTarget.reset();
  }

  return (
    <section className="mx-auto max-w-[1920px] p-3 md:p-6 2xl:p-8">
      <div className="relative overflow-hidden border border-zinc-200 bg-[#f7faff] p-4 shadow-[0_1px_0_rgba(18,22,33,0.04)] md:p-5">
        <div className="absolute left-0 top-0 h-1 w-full bg-gradient-to-r from-sky-300 via-blue-200 to-indigo-300" />
        <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-black uppercase text-zinc-500">
              <span className="h-2 w-2 shrink-0 bg-sky-400" />
              Calendar
            </div>
            <h1 className="mt-3 text-xl font-black md:text-2xl">학사 달력</h1>
            <p className="mt-1 text-sm text-zinc-500">
              {calendarRangeLabel(viewMode, cursor)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="grid grid-cols-4 border border-zinc-300 bg-white text-xs font-black">
              {([
                ["month", "월"],
                ["week", "주"],
                ["day", "일"],
                ["agenda", "일정"],
              ] as const).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`h-9 px-3 transition ${
                    viewMode === mode ? "bg-zinc-950 text-white" : "hover:bg-zinc-50"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => moveCalendar(-1)} aria-label="이전 기간" className="flex h-9 w-9 items-center justify-center border border-zinc-300"><ChevronLeft size={18} /></button>
            <button type="button" onClick={goToday} className="h-9 border border-zinc-300 px-3 text-sm font-black">오늘</button>
            <button type="button" onClick={() => moveCalendar(1)} aria-label="다음 기간" className="flex h-9 w-9 items-center justify-center border border-zinc-300"><ChevronRight size={18} /></button>
            <button
              type="button"
              onClick={() => setQuickAddOpen((open) => !open)}
              className="h-9 bg-zinc-950 px-4 text-sm font-black text-white"
            >
              새 일정
            </button>
          </div>
        </div>

        <div className="mt-4 grid gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="flex flex-nowrap gap-2 overflow-x-auto pb-1 thin-scrollbar md:flex-wrap md:overflow-visible md:pb-0">
            {categories.map((category) => {
              const active = activeCategories.includes(category);

              return (
                <button
                  key={category}
                  type="button"
                  onClick={() => toggleCategory(category)}
                  className={`border px-2 py-1 text-xs font-black transition ${
                    active ? eventTone[category] : "border-zinc-200 bg-white text-zinc-400"
                  }`}
                >
                  {category}
                </button>
              );
            })}
          </div>
          <label className="flex h-10 min-w-0 items-center gap-2 border border-zinc-300 px-3">
            <Search size={16} className="text-zinc-500" />
            <input
              value={calendarQuery}
              onChange={(event) => setCalendarQuery(event.target.value)}
              placeholder="일정, 담당자 검색"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
          </label>
        </div>
      </div>

      {quickAddOpen ? (
        <form
          key={selectedDate}
          onSubmit={submitQuickEvent}
          className="mt-3 grid gap-2 border border-zinc-200 bg-white p-3 md:grid-cols-[minmax(0,1fr)_150px_120px_160px_auto]"
        >
          <input
            name="title"
            required
            placeholder="일정 제목"
            className="h-10 min-w-0 border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
          />
          <input
            name="date"
            type="date"
            defaultValue={selectedDate}
            className="h-10 border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
          />
          <input
            name="time"
            type="time"
            defaultValue="09:00"
            className="h-10 border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
          />
          <select
            name="category"
            defaultValue="내부행사"
            className="h-10 border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
          >
            {categories.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
          <button className="h-10 bg-zinc-950 px-4 text-sm font-black text-white">
            저장
          </button>
        </form>
      ) : null}

      <div className="mt-3 grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="overflow-hidden border border-zinc-200 bg-white">
          {viewMode === "month" ? (
            <>
              <div className="grid grid-cols-7 border-b border-zinc-200 bg-zinc-50 text-center text-xs font-black text-zinc-500">
                {["일", "월", "화", "수", "목", "금", "토"].map((day) => <div key={day} className="p-2 md:p-3">{day}</div>)}
              </div>
              <div className="grid grid-cols-7">
                {monthDays.map((day) => {
                  const date = isoDate(day);
                  const dayEvents = eventsByDate.get(date) ?? [];
                  const muted = day.getMonth() !== cursor.getMonth();
                  const isToday = date === todayIso;
                  const selected = date === selectedDate;

                  return (
                    <button
                      key={date}
                      type="button"
                      onClick={() => focusDate(day)}
                      className={`min-h-[64px] border-b border-r border-zinc-100 p-1.5 text-left align-top hover:bg-zinc-50 md:min-h-32 md:p-2 ${
                        isToday ? "shadow-[inset_0_0_0_2px_#18181b]" : ""
                      } ${selected ? "bg-cyan-50/70" : ""}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-black md:text-sm ${muted ? "text-zinc-300" : "text-zinc-950"}`}>{day.getDate()}</span>
                        {isToday ? <span className="bg-zinc-950 px-1 py-0.5 text-[9px] font-black text-white md:px-1.5 md:text-[10px]">오늘</span> : null}
                      </div>
                      <div className="mt-1 flex flex-wrap gap-1 md:hidden">
                        {dayEvents.slice(0, 3).map((event) => (
                          <span
                            key={event.id}
                            className={`h-1.5 w-1.5 border ${eventTone[event.category]}`}
                            aria-label={`${event.time} ${event.title}`}
                          />
                        ))}
                        {dayEvents.length > 3 ? (
                          <span className="text-[10px] font-black text-zinc-500">+{dayEvents.length - 3}</span>
                        ) : null}
                      </div>
                      <div className="mt-2 hidden space-y-1 md:block">
                        {dayEvents.slice(0, 3).map((event) => (
                          <div key={event.id} className={`truncate border px-1.5 py-1 text-[11px] font-bold ${eventTone[event.category]}`}>
                            {event.time} {event.title}
                          </div>
                        ))}
                        {dayEvents.length > 3 ? (
                          <div className="px-1.5 text-[11px] font-black text-zinc-500">
                            +{dayEvents.length - 3}개 더보기
                          </div>
                        ) : null}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : null}

          {viewMode === "week" ? (
            <div className="grid min-w-[720px] grid-cols-7">
              {weekDays.map((day) => {
                const date = isoDate(day);
                const dayEvents = eventsByDate.get(date) ?? [];
                const isToday = date === todayIso;
                const selected = date === selectedDate;

                return (
                  <button
                    key={date}
                    type="button"
                    onClick={() => focusDate(day)}
                    className={`flex min-h-[360px] flex-col items-stretch justify-start border-r border-zinc-100 p-3 text-left hover:bg-zinc-50 ${
                      selected ? "bg-cyan-50/70" : ""
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-zinc-100 pb-3">
                      <span className="text-xs font-black text-zinc-500">
                        {new Intl.DateTimeFormat("ko-KR", { weekday: "short" }).format(day)}
                      </span>
                      <span className={`flex h-8 w-8 items-center justify-center text-sm font-black ${isToday ? "bg-zinc-950 text-white" : "bg-zinc-100 text-zinc-700"}`}>
                        {day.getDate()}
                      </span>
                    </div>
                    <div className="mt-3 space-y-2">
                      {dayEvents.map((event) => (
                        <div key={event.id} className={`border p-2 text-xs ${eventTone[event.category]}`}>
                          <div className="font-black">{event.time}</div>
                          <div className="mt-1 line-clamp-2 font-bold">{event.title}</div>
                        </div>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : null}

          {viewMode === "day" ? (
            <div className="p-4">
              <div className="border-b border-zinc-100 pb-4">
                <div className="text-xs font-black uppercase tracking-[0.18em] text-zinc-500">Day View</div>
                <h2 className="mt-1 text-2xl font-black">{selectedDateLabel}</h2>
              </div>
              <div className="mt-4 space-y-3">
                {selectedDateEvents.length ? (
                  selectedDateEvents.map((event) => (
                    <button
                      key={event.id}
                      type="button"
                      className="grid w-full grid-cols-[72px_minmax(0,1fr)] gap-3 border border-zinc-200 bg-white p-3 text-left hover:border-zinc-950"
                    >
                      <div className="font-black text-zinc-950">{event.time}</div>
                      <div>
                        <span className={`border px-2 py-1 text-xs font-black ${eventTone[event.category]}`}>{event.category}</span>
                        <h3 className="mt-2 break-keep text-lg font-black">{event.title}</h3>
                        <p className="mt-1 text-sm text-zinc-500">{event.owner}</p>
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="border border-dashed border-zinc-200 bg-zinc-50 p-6 text-sm text-zinc-500">
                    선택한 날짜에 등록된 일정이 없습니다.
                  </div>
                )}
              </div>
            </div>
          ) : null}

          {viewMode === "agenda" ? (
            <div className="divide-y divide-zinc-100">
              {agendaEvents.length ? (
                agendaEvents.map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => focusDate(dateFromIso(event.date))}
                    className="grid w-full gap-3 p-4 text-left hover:bg-zinc-50 md:grid-cols-[150px_minmax(0,1fr)_120px]"
                  >
                    <div>
                      <div className="text-sm font-black">{formatDate(event.date)}</div>
                      <div className="mt-1 text-xs text-zinc-500">{event.time}</div>
                    </div>
                    <div>
                      <h3 className="break-keep text-base font-black">{event.title}</h3>
                      <p className="mt-1 text-sm text-zinc-500">{event.owner}</p>
                    </div>
                    <div>
                      <span className={`inline-block border px-2 py-1 text-xs font-black ${eventTone[event.category]}`}>{event.category}</span>
                    </div>
                  </button>
                ))
              ) : (
                <div className="p-6 text-sm text-zinc-500">표시할 일정이 없습니다.</div>
              )}
            </div>
          ) : null}
        </div>

        <aside className="grid gap-3 xl:grid-rows-[auto_minmax(0,1fr)]">
          <div className="border border-zinc-200 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-black uppercase tracking-[0.18em] text-zinc-500">
                  Selected
                </div>
                <h2 className="mt-1 break-keep text-xl font-black">{selectedDateLabel}</h2>
              </div>
              <button
                type="button"
                onClick={() => setQuickAddOpen(true)}
                className="h-9 border border-zinc-300 px-3 text-xs font-black hover:border-zinc-950"
              >
                추가
              </button>
            </div>
            <div className="mt-4 space-y-2">
              {selectedDateEvents.length ? (
                selectedDateEvents.map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    className="w-full border border-zinc-200 p-3 text-left hover:border-zinc-950"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`border px-2 py-1 text-xs font-black ${eventTone[event.category]}`}>{event.category}</span>
                      <span className="text-xs font-black text-zinc-500">{event.time}</span>
                    </div>
                    <div className="mt-2 break-keep text-sm font-black">{event.title}</div>
                    <div className="mt-1 text-xs text-zinc-500">{event.owner}</div>
                  </button>
                ))
              ) : (
                <div className="border border-dashed border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-500">
                  이 날짜에는 일정이 없습니다.
                </div>
              )}
            </div>
          </div>

          <div className="border border-zinc-200 bg-white p-4">
            <h2 className="text-lg font-black">다가오는 일정</h2>
            <div className="mt-3 max-h-[360px] space-y-2 overflow-auto pr-1 thin-scrollbar">
              {upcomingEvents.length ? (
                upcomingEvents.map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => focusDate(dateFromIso(event.date))}
                    className="w-full border border-zinc-200 p-3 text-left hover:border-zinc-950"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-black text-zinc-500">{formatDate(event.date)}</span>
                      <span className="text-xs font-black text-zinc-500">{event.time}</span>
                    </div>
                    <div className="mt-2 line-clamp-2 break-keep text-sm font-black">{event.title}</div>
                  </button>
                ))
              ) : (
                <div className="text-sm text-zinc-500">앞으로 표시할 일정이 없습니다.</div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
