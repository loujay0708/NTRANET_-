"use client";

import { useMemo, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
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
  LayoutDashboard,
  LockKeyhole,
  Megaphone,
  Search,
  Trophy,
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
import type {
  IntranetEventRecord,
  IntranetPostRecord,
  IntranetResourceRecord,
} from "@/lib/intranet-content-types";
import { ActivityHeartbeat } from "./activity-heartbeat";
import { BrandMark } from "./brand-mark";
import { EasterEggTrigger } from "./easter-egg-trigger";
import { RepresentativeConsoleTrigger } from "./representative-console-trigger";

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

type ScheduleCell = {
  subject: string;
  teacher?: string;
  room?: string;
  category?: "common" | "global" | "startup" | "tech" | "master" | "external" | "break";
};

type BoardItem = IntranetPostRecord;

type CalendarEvent = IntranetEventRecord;

type Contest = {
  id: string;
  title: string;
  organizer: string;
  source: string;
  url: string;
  posterUrl?: string;
  deadline: string;
  category: string;
  audience: string;
  tags: string[];
  summary: string;
  verifiedBy: string;
};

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

type TeacherResourceUpload = IntranetResourceRecord;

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
  links: { label: string; url: string }[];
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
    teacher: "이성우",
    shortLabel: "스업포2",
    room: "Project Lab",
    category: "startup",
    description: "포트폴리오 심화, 발표자료, 검증 로그",
  },
  {
    id: "chinese",
    subject: "중국어",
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
    subject: "스타트업 해외진출방법",
    teacher: "라힐",
    shortLabel: "해외진출",
    room: "Global Desk",
    category: "global",
    description: "해외 시장 진입, 현지화, 글로벌 발표 자료",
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

const classSchedule: ScheduleCell[][] = [
  classDays.map(() => ({ subject: "혁신가 스토리", teacher: "김영록", category: "common" })),
  [
    { subject: "중국어", teacher: "남지수", category: "common" },
    { subject: "스타트업 생태계의 이해 1", teacher: "최진교", category: "startup" },
    { subject: "TECH", teacher: "연사", category: "tech" },
    { subject: "영어 2", teacher: "자넷", category: "global" },
    { subject: "영어공통", teacher: "임소연", category: "common" },
  ],
  [
    { subject: "중국어", teacher: "남지수", category: "common" },
    { subject: "독서토론", teacher: "정효진", category: "common" },
    { subject: "스타트업 생태계의 이해 2", teacher: "이성우", category: "startup" },
    { subject: "영어 2", teacher: "자넷", category: "global" },
    { subject: "영어공통", teacher: "임소연", category: "common" },
  ],
  classDays.map(() => ({ subject: "LUNCH", category: "break" })),
  [
    { subject: "바이오", teacher: "모하메드", category: "tech" },
    { subject: "스타트업 비즈니스모델의 이해 1", teacher: "위현정", category: "startup" },
    { subject: "AI 기술산업생태계 1", teacher: "최정인", category: "tech" },
    { subject: "영어 2", teacher: "자넷", category: "global" },
    { subject: "Global Venture Ecosystem", teacher: "타잉", category: "global" },
  ],
  [
    { subject: "바이오", teacher: "모하메드", category: "tech" },
    { subject: "스타트업 비즈니스모델의 이해 2", teacher: "김정수", category: "startup" },
    { subject: "AI 기술산업생태계 2", teacher: "최정인", category: "tech" },
    { subject: "영어 1", teacher: "임소연", category: "global" },
    { subject: "멘토링 / 오피스", teacher: "멘토링", category: "common" },
  ],
  [
    { subject: "정치학과 기업가정신", teacher: "최혜인", category: "common" },
    { subject: "경제기업가", teacher: "강린아", category: "common" },
    { subject: "스타트업 포트폴리오 1", teacher: "이성우", category: "startup" },
    { subject: "CEO/Masterclass", teacher: "CEO/Masterclass", category: "master" },
    { subject: "현장체험학습", teacher: "현장체험학습", category: "external" },
  ],
  [
    { subject: "생각의그릇", teacher: "캠프", category: "common" },
    { subject: "스타트업 해외진출방법", teacher: "라힐", category: "global" },
    { subject: "스타트업 포트폴리오 2", teacher: "이성우", category: "startup" },
    { subject: "CEO/Masterclass", teacher: "CEO/Masterclass", category: "master" },
    { subject: "멘토링 / 오피스", teacher: "멘토링", category: "common" },
  ],
  classDays.map(() => ({ subject: "멘토링/상담", category: "common" })),
];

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

const contests: Contest[] = [
  {
    id: "busan-startup-idea",
    title: "제12회 부산 창업 아이디어 경진대회 참가자 모집",
    organizer: "부산광역시 / 부산기술창업투자원",
    source: "Contest Korea",
    url: "https://www.contestkorea.com/sub/view.php?Txt_bcode=031410001&Txt_gbn=1&str_no=202605130071",
    posterUrl: "https://www.contestkorea.com/admincenter/files/meet/202605131650450022116.png",
    deadline: "2026-06-07",
    category: "창업",
    audience: "전국 17~39세 고등학생 및 대학(원)생, 2~6명 팀",
    tags: ["창업아이디어", "고등학생", "팀참가", "멘토링"],
    summary: "기술 기반 창업 아이디어를 팀 단위로 고도화하는 경진대회입니다. NCS 프로젝트 팀이 사업계획서와 MVP 검증을 연결하기 좋습니다.",
    verifiedBy: "Contest Korea 상세 공고 참가대상: 고등학생, 대학생, 대학원생",
  },
  {
    id: "incheon-publicdata-ai",
    title: "2026년 인천광역시 공공데이터·AI 활용 창업경진대회",
    organizer: "인천광역시 외 / 인천광역시",
    source: "Contest Korea",
    url: "https://www.contestkorea.com/sub/view.php?Txt_bcode=031410001&Txt_gbn=1&str_no=202604230046",
    posterUrl: "https://www.contestkorea.com/admincenter/files/meet/202604231309117736320.png",
    deadline: "2026-06-12",
    category: "공공데이터·AI",
    audience: "대한민국 국민 누구나, 개인 또는 팀",
    tags: ["공공데이터", "AI", "창업경진대회", "중고등학생 가능"],
    summary: "공공데이터와 AI를 활용한 아이디어 기획 또는 제품·서비스 개발 부문으로 참가할 수 있습니다.",
    verifiedBy: "Contest Korea 참가자격: 대한민국 국민 누구나",
  },
  {
    id: "ai-creative-2026",
    title: "2026 전국민 인공지능(AI) 창작 경진대회",
    organizer: "국립광주과학관",
    source: "Contest Korea",
    url: "https://www.contestkorea.com/sub/view.php?Txt_bcode=030310001&int_gbn=1&str_no=202603230018",
    posterUrl: "https://www.contestkorea.com/admincenter/files/meet/202604030918009696078.png",
    deadline: "2026-06-30",
    category: "AI 창작",
    audience: "11세 이상 대한민국 국민 누구나, 음악분야 중고등부 14~19세",
    tags: ["AI", "창작", "중고등부", "포트폴리오"],
    summary: "인공지능 창작도구로 미술 또는 음악 작품을 제출하는 공모전입니다. 기술과 표현을 함께 보여줄 수 있어 AI·콘텐츠 프로젝트 학생에게 적합합니다.",
    verifiedBy: "Contest Korea 상세 공고 참가자격 및 분야별 참가대상",
  },
  {
    id: "ai-xr-service-2026",
    title: "2026년 AI가상융합 서비스 개발자 경진대회",
    organizer: "과학기술정보통신부 / 정보통신산업진흥원, 한국전파진흥협회",
    source: "Contest Korea",
    url: "https://www.contestkorea.com/sub/view.php?Txt_bcode=031410001&Txt_gbn=1&str_no=202605130067",
    posterUrl: "https://www.contestkorea.com/admincenter/files/meet/202605141024468582459.png",
    deadline: "2026-06-26",
    category: "AI·XR",
    audience: "AI·가상융합 서비스 개발에 관심 있는 누구나, 19세 미만 학생 부문 포함",
    tags: ["AI", "XR", "서비스개발", "학생가능"],
    summary: "AI와 가상융합(XR)을 결합한 서비스·콘텐츠 개발 경험을 쌓는 경진대회입니다. 개발 장비와 교육 지원 혜택이 있어 기술 프로젝트 팀에 맞습니다.",
    verifiedBy: "Contest Korea 상세 공고 참가대상 및 AI 3줄 요약",
  },
  {
    id: "koai-2026",
    title: "한국인공지능올림피아드(KOAI) 2026",
    organizer: "한국정보기술진흥원",
    source: "Contest Korea",
    url: "https://www.contestkorea.com/sub/view.php?Txt_bcode=030310001&int_gbn=1&str_no=202605020002",
    posterUrl: "https://www.contestkorea.com/admincenter/files/meet/202605021330204734116.png",
    deadline: "2026-06-07",
    category: "AI/SW",
    audience: "중학생, 고등학생",
    tags: ["AI", "올림피아드", "중학생", "고등학생"],
    summary: "AI/SW 관심 학생에게 직접 맞는 기술 역량 대회입니다. 창업형 대회와 별도로 포트폴리오에 넣기 좋은 역량 검증형 대회로 표시했습니다.",
    verifiedBy: "Contest Korea 목록 및 상세 공고 참가대상",
  },
];

const masterclassItems: MasterclassItem[] = [
  {
    id: "song-yuri-intel",
    title: "Agentic AI 시대의 인텔 AI 비전과 미래 사업주도하는 기업가 되기",
    speaker: "송유리",
    role: "인텔 코리아 부사장",
    date: "2026-06-04",
    location: "넥스트챌린지스쿨 캠퍼스, 이화여대길 59 2층",
    posterUrl: "/masterclass/song-yuri-masterclass.svg",
    summary:
      "사용자 제공 포스터의 일정과 주제를 기준으로 등록했습니다. 송유리 부사장의 인텔 코리아 직책은 넥스트챌린지 관련 보도에서 교차 확인했습니다.",
    links: [
      { label: "NCS 공식 Master Class 섹션", url: "https://www.ncschool.ai/" },
      { label: "송유리 부사장 관련 보도", url: "https://dbr.donga.com/kfocus/view/article_no/764" },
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
  return user.role === "Representative root admin" || user.scopes.includes("admin:manage");
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(new Date(`${value}T00:00:00`));
}

function dDay(deadline: string) {
  const today = new Date();
  const target = new Date(`${deadline}T00:00:00`);
  const diff = Math.ceil((target.getTime() - today.setHours(0, 0, 0, 0)) / 86400000);

  if (diff === 0) return "D-DAY";
  return diff > 0 ? `D-${diff}` : `D+${Math.abs(diff)}`;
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

function isoDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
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

function subjectsFromSchedule() {
  const map = new Map<string, ResourceFolder>();
  for (const row of classSchedule) {
    for (const cell of row) {
      if (!cell.teacher || ["LUNCH", "Go Getter", "멘토링/상담", "멘토링/오피스아워"].includes(cell.subject)) {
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
  const [activeView, setActiveView] = useState<ViewId>("home");
  const [noticeOpen, setNoticeOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedSubject, setSelectedSubject] = useState(subjectsFromSchedule()[0]?.subject ?? "혁신가 스토리");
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
  });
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

  const navItems = navBase.filter((item) => item.id !== "manage" || teacher);
  const allBoardItems = [...teacherPosts, ...boardItems];
  const allEvents = [...teacherEvents, ...calendarEvents];
  const subjectFolders = useMemo(() => subjectsFromSchedule(), []);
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
    allBoardItems.find((item) => item.id === selectedAssignmentId) ??
    selectedSubjectItems[0] ??
    allBoardItems[0];
  const archiveEntryTargetId = archiveEntryTarget?.id ?? "system-check-dot";
  const archiveEntryClickCount = archiveEntryTarget?.clickCount ?? 5;

  function openAssignment(item: BoardItem) {
    setSelectedSubject(item.subject);
    setSelectedAssignmentId(item.id);
    openView("assignments");
  }

  function openView(view: ViewId) {
    if (view === "manage" && !teacher) {
      setActiveView("home");
      return;
    }
    if (view !== "assignments") {
      setSelectedAssignmentId(null);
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

    form.delete("resourceFile");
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
    <main className="min-h-dvh bg-[#f4f6fa] pb-20 text-zinc-950">
      <ActivityHeartbeat page="/" />
      <aside className="fixed left-0 top-0 z-30 hidden h-dvh w-72 border-r border-zinc-200 bg-white xl:block">
        <div className="grid-field-dark h-44 p-6 text-white">
          <BrandMark dark />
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
          <div aria-hidden="true" className="brand-gradient flex h-10 w-10 items-center justify-center text-sm font-black">
            {profile.name.slice(0, 1)}
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-black">{profile.name}</div>
            <div className="truncate text-xs text-zinc-500">{profile.position}</div>
          </div>
        </button>
      </aside>

      <div className="xl:pl-72">
        <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/95 backdrop-blur">
          <div className="flex h-16 items-center justify-between px-4 md:px-8">
            <BrandMark compact className="min-w-0" />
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
          <nav aria-label="모바일 인트라넷 메뉴" className="flex gap-2 overflow-x-auto border-t border-zinc-100 px-4 py-2 md:px-8 xl:hidden">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => openView(item.id)}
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
          <section className="mx-auto grid h-[calc(100dvh-116px)] max-w-[1920px] gap-5 overflow-hidden p-4 md:p-6 lg:grid-cols-[minmax(0,1.25fr)_380px] 2xl:p-8">
            <div className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-5">
              <div className="grid-field-dark relative overflow-hidden border border-zinc-800 p-5 text-white md:p-7">
                <div className="brand-gradient absolute left-0 top-0 h-1 w-full" />
                <div className="flex items-start justify-between gap-5">
                  <div>
                    <p className="brand-display text-[11px] font-black uppercase tracking-[0.24em] text-cyan-200">
                      NCS 학교 현황
                    </p>
                    <h1 className="mt-4 max-w-3xl text-3xl font-black leading-tight md:text-5xl">
                      홈에서 확인할 공지와 과제
                    </h1>
                    <p className="mt-4 max-w-2xl text-sm leading-6 text-white/70">
                      하이클래스형 소식, 마감, 자료, 일정 정보를 한 화면 안에서 정리합니다.
                    </p>
                  </div>
                  <RepresentativeConsoleTrigger enabled={representative} />
                </div>
                <div className="mt-8 grid grid-cols-3 gap-3">
                  {[
                    ["새 소식", allBoardItems.length],
                    ["미제출", dueSoon.length],
                    ["이번 달 일정", allEvents.length],
                  ].map(([label, value]) => (
                    <div key={label} className="border border-white/14 bg-white/[0.045] p-3">
                      <div className="brand-gradient mb-3 h-1.5 w-10" />
                      <div className="text-xs text-white/55">{label}</div>
                      <div className="mt-1 text-2xl font-black">{value}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="min-h-0 border border-zinc-200 bg-white">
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
                <div className="max-h-full min-h-0 overflow-auto p-4 thin-scrollbar">
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {filteredBoard.map((item) => (
                      <BoardCard key={item.id} item={item} compact onOpen={openAssignment} />
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <aside className="min-h-0 space-y-5 overflow-auto thin-scrollbar">
              <Panel title="다가오는 마감">
                <div className="space-y-3">
                  {dueSoon.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        openAssignment(item);
                      }}
                      className="w-full border border-zinc-200 p-3 text-left hover:border-zinc-950"
                    >
                      <div className="text-sm font-black">{item.title}</div>
                      <div className="mt-2 text-xs text-zinc-500">{item.due ? formatDate(item.due) : "마감 없음"}</div>
                    </button>
                  ))}
                </div>
              </Panel>
              <Panel title="시스템 상태">
                <div className="flex items-center justify-between border-b border-zinc-100 py-3">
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
                <div className="flex items-center justify-between border-b border-zinc-100 py-3">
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
                <div className="flex items-center justify-between py-3">
                  <span className="text-sm font-bold">시스템 점검</span>
                  {archiveEntryTargetId === "system-check-dot" ? (
                    <EasterEggTrigger clickCount={archiveEntryClickCount} />
                  ) : (
                    <button
                      type="button"
                      aria-label="시스템 동기화 상태 확인"
                      title="시스템 동기화 상태 확인"
                      className="group relative flex h-8 w-8 items-center justify-center"
                    >
                      <span className="absolute h-5 w-5 border border-emerald-300/50" />
                      <span className="h-2.5 w-2.5 bg-emerald-400 transition group-hover:bg-cyan-300" />
                    </button>
                  )}
                </div>
              </Panel>
            </aside>
          </section>
        ) : null}

        {activeView === "planner" ? (
          <section className="mx-auto max-w-[1920px] p-4 md:p-6 2xl:p-8">
            <ViewHeader title="플래너" description="엑셀처럼 촘촘한 학교 계획표로 수업시간표, 주간 계획, 월간 계획을 수정합니다." />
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
              {plannerMode === "class" ? <ExcelSchedule /> : plannerMode === "weekly" ? <WeeklyPlanner /> : <MonthlyPlanner />}
            </div>
          </section>
        ) : null}

        {activeView === "calendar" ? (
          <CalendarView
            cursor={calendarCursor}
            events={allEvents}
            onMove={(offset) => setCalendarCursor(new Date(calendarCursor.getFullYear(), calendarCursor.getMonth() + offset, 1))}
            onToday={() => setCalendarCursor(new Date(2026, 5, 3))}
          />
        ) : null}

        {activeView === "assignments" ? (
          <section className="mx-auto grid max-w-[1920px] gap-5 p-4 md:p-6 lg:grid-cols-[320px_minmax(0,1fr)] 2xl:p-8">
            <aside className="border border-zinc-200 bg-white">
              <div className="border-b border-zinc-100 p-4">
                <h2 className="text-xl font-black">과목 폴더</h2>
                <p className="mt-1 text-sm text-zinc-500">class 플래너 기준 과목과 선생님을 정리했습니다.</p>
              </div>
              <div className="max-h-[calc(100dvh-240px)] overflow-auto p-3 thin-scrollbar">
                {subjectFolders.map((folder) => (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => setSelectedSubject(folder.subject)}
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
            <div className="min-w-0">
              <AssignmentClassroom
                item={selectedAssignment}
                items={selectedSubjectItems.length ? selectedSubjectItems : allBoardItems.slice(0, 6)}
                onOpen={openAssignment}
              />
            </div>
          </section>
        ) : null}

        {activeView === "projects" ? (
          <section className="mx-auto max-w-[1920px] p-4 md:p-6 2xl:p-8">
            <ViewHeader title="프로젝트" description="수업 과제를 실제 프로젝트 산출물과 포트폴리오 흐름으로 묶어 봅니다." />
            <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {[
                ["스타트업 빌드업", "고객 문제, MVP, 비즈니스모델 검증 과제를 한 보드로 정리합니다.", "startup"],
                ["AI·데이터 실험", "AI 기술산업생태계, AI윤리, 데이터 활용 과제를 프로젝트 로그로 묶습니다.", "tech"],
                ["글로벌 벤처 리서치", "영어, 글로벌벤처, 해외진출방법 수업의 조사와 발표 자료를 연결합니다.", "global"],
                ["Masterclass 질문 저장소", "초청 연사 사전 질문과 후기, 기사 링크를 축적합니다.", "master"],
                ["현장체험학습 포트폴리오", "방문 전 조사와 현장 기록, 회고를 하나의 산출물로 정리합니다.", "external"],
                ["개인 성장 기록", "Go Getter, 독서토론, 생각의그릇 기록을 개인 포트폴리오로 모읍니다.", "common"],
              ].map(([title, description, category]) => (
                <article key={title} className="border border-zinc-200 bg-white p-5">
                  <div className={`h-2 w-14 ${cellTone[category as keyof typeof cellTone]}`} />
                  <h3 className="mt-4 text-xl font-black">{title}</h3>
                  <p className="mt-3 text-sm leading-6 text-zinc-600">{description}</p>
                  <button className="mt-5 h-10 border border-zinc-300 px-4 text-xs font-black transition hover:border-zinc-950">
                    프로젝트 보드 열기
                  </button>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {activeView === "resources" ? (
          <section className="mx-auto max-w-[1920px] p-4 md:p-6 2xl:p-8">
            <ViewHeader title="자료실" description="모든 형식의 파일을 과목별 담당 선생님 폴더에 정리합니다." />
            <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(280px,360px)_minmax(0,1fr)]">
              <div className="grid max-h-[calc(100dvh-210px)] gap-3 overflow-auto thin-scrollbar">
                {allResourceFolders.map((folder) => (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => setSelectedSubject(folder.subject)}
                    className={`border p-4 text-left transition ${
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
              <ResourceFolderWorkspace
                folder={allResourceFolders.find((folder) => folder.subject === selectedSubject) ?? allResourceFolders[0]}
                boardItems={allBoardItems.filter((item) => item.subject === selectedSubject)}
                resources={teacherResources.filter((item) => item.subject === selectedSubject)}
              />
            </div>
          </section>
        ) : null}

        {activeView === "masterclass" ? (
          <section className="mx-auto max-w-[1920px] p-4 md:p-6 2xl:p-8">
            <ViewHeader title="Masterclass" description="NCS 공식 Master Class 흐름에 맞춰 강연자 포스터, 일정, 검증 링크를 함께 정리합니다." />
            <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(320px,420px)_minmax(0,1fr)]">
              {masterclassItems.map((session) => (
                <article key={session.id} className="contents">
                  <div className="overflow-hidden border border-zinc-200 bg-white">
                    <div
                      role="img"
                      aria-label={`${session.speaker} Masterclass 포스터`}
                      className="aspect-[3/4] w-full bg-cover bg-center"
                      style={{ backgroundImage: `url(${session.posterUrl})` }}
                    />
                  </div>
                  <div className="border border-zinc-200 bg-white p-5 md:p-7">
                    <div className="brand-gradient mb-5 h-1.5 w-20" />
                    <div className="text-xs font-black uppercase tracking-[0.18em] text-zinc-500">공개강좌 · Masterclass</div>
                    <h2 className="mt-3 text-3xl font-black leading-tight">{session.title}</h2>
                    <div className="mt-5 grid gap-3 text-sm md:grid-cols-2">
                      <div className="border border-zinc-200 bg-zinc-50 p-3">
                        <div className="text-xs font-black text-zinc-500">강연자</div>
                        <div className="mt-1 font-black">{session.speaker} · {session.role}</div>
                      </div>
                      <div className="border border-zinc-200 bg-zinc-50 p-3">
                        <div className="text-xs font-black text-zinc-500">일시</div>
                        <div className="mt-1 font-black">{formatDate(session.date)} 오후 3시</div>
                      </div>
                      <div className="border border-zinc-200 bg-zinc-50 p-3 md:col-span-2">
                        <div className="text-xs font-black text-zinc-500">장소</div>
                        <div className="mt-1 font-black">{session.location}</div>
                      </div>
                    </div>
                    <p className="mt-5 text-sm leading-7 text-zinc-600">{session.summary}</p>
                    <div className="mt-5 flex flex-wrap gap-2">
                      {session.links.map((link) => (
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
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {activeView === "contests" ? (
          <section className="mx-auto grid max-w-[1920px] gap-5 p-4 md:p-6 lg:grid-cols-[minmax(0,1fr)_360px] 2xl:p-8">
            <div>
              <ViewHeader title="대회·공모전" description="창업, 스타트업, AI/SW, 올림피아드 중심으로 매일 갱신되는 추천 피드입니다." />
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {contests.map((contest) => (
                  <article key={contest.id} className="overflow-hidden border border-zinc-200 bg-white">
                    {contest.posterUrl ? (
                      <div
                        role="img"
                        aria-label={`${contest.title} 포스터`}
                        className="aspect-[16/9] w-full bg-cover bg-center"
                        style={{ backgroundImage: `url(${contest.posterUrl})` }}
                      />
                    ) : (
                      <div className="grid-field-dark flex aspect-[16/9] items-center justify-center p-5 text-center text-white">
                        <div>
                          <div className="brand-gradient mx-auto mb-4 h-1.5 w-16" />
                          <div className="text-xs font-black text-cyan-200">Contest Korea</div>
                          <div className="mt-2 text-2xl font-black">{contest.category}</div>
                        </div>
                      </div>
                    )}
                    <div className="p-5">
                      <div className="flex items-center gap-2">
                        <span className="bg-zinc-950 px-2.5 py-1 text-xs font-black text-white">{contest.category}</span>
                        <span className="border border-zinc-200 px-2.5 py-1 text-xs font-black text-zinc-500">{contest.source}</span>
                        <span className="ml-auto text-lg font-black text-rose-600">{dDay(contest.deadline)}</span>
                      </div>
                      <h3 className="mt-4 text-xl font-black">{contest.title}</h3>
                      <p className="mt-2 text-sm font-bold text-zinc-500">{contest.organizer} · {formatDate(contest.deadline)} 마감</p>
                      <div className="mt-4 border border-blue-100 bg-blue-50 p-3 text-sm font-bold leading-6 text-blue-900">
                        대상: {contest.audience}
                      </div>
                      <p className="mt-4 text-sm leading-6 text-zinc-600">{contest.summary}</p>
                      <p className="mt-3 text-xs leading-5 text-zinc-500">검증: {contest.verifiedBy}</p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        {contest.tags.map((tag) => (
                          <span key={tag} className="border border-zinc-200 bg-zinc-50 px-2 py-1 text-xs font-bold">#{tag}</span>
                        ))}
                      </div>
                      <a href={contest.url} target="_blank" rel="noreferrer" className="mt-5 inline-flex h-10 items-center gap-2 border border-zinc-300 px-3 text-xs font-black transition hover:border-zinc-950">
                        공고 확인
                        <ExternalLink size={14} />
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            </div>
            <Panel title="자동화 설정">
              <div className="space-y-3 text-sm leading-6 text-zinc-600">
                <p>매일 07:00 기준으로 /api/contests/refresh가 Contest Korea 중심의 기회 데이터를 정규화합니다.</p>
                <p>외부 참고 사이트는 수집 대상에서 제외했고, 필터 기준은 중·고등학생 가능 여부, 창업, 스타트업, AI/SW, 올림피아드입니다.</p>
                <div className="border border-emerald-200 bg-emerald-50 p-3 font-bold text-emerald-800">Vercel Cron 자동 추천 활성화</div>
              </div>
            </Panel>
          </section>
        ) : null}

        {activeView === "people" ? (
          <section className="mx-auto grid max-w-[1920px] gap-5 p-4 md:p-6 xl:grid-cols-[minmax(0,1fr)_380px_380px] 2xl:p-8">
            <Panel title="연락처">
              <div className="grid gap-3 md:grid-cols-2">
                {[
                  ["Academic Ops", "공지, 출결, 학사 일정 운영", "ops@ntranet.local"],
                  ["Project Lab", "프로젝트 제출, 팀별 검증계획 관리", "project@ntranet.local"],
                  ["Global Desk", "영어 과제, 글로벌 프로젝트 일정", "global@ntranet.local"],
                  ["Student Care", "상담 예약, 생활 지원, 건의 접수", "care@ntranet.local"],
                ].map(([name, role, email]) => (
                  <div key={name} className="border border-zinc-200 p-4">
                    <div className="font-black">{name}</div>
                    <div className="mt-2 text-sm text-zinc-500">{role}</div>
                    <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-zinc-600">
                      <Globe2 size={15} />
                      {email}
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
              >
                <textarea
                  aria-label="건의 내용"
                  value={feedback}
                  onChange={(event) => setFeedback(event.target.value)}
                  className="min-h-28 w-full resize-none border border-zinc-300 p-3 text-sm outline-none focus:border-zinc-950"
                  placeholder="개선 제안, 수업 피드백, 운영 건의를 남겨주세요."
                />
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {[
                    { label: "익명", value: true },
                    { label: "실명", value: false },
                  ].map((option) => (
                    <button
                      key={option.label}
                      type="button"
                      onClick={() => setFeedbackAnonymous(option.value)}
                      className={`h-10 border text-xs font-black ${feedbackAnonymous === option.value ? "border-zinc-950 bg-zinc-950 text-white" : "border-zinc-200"}`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <button className="mt-3 h-11 w-full bg-zinc-950 text-sm font-black text-white">등록</button>
              </form>
              <div className="mt-4 max-h-56 space-y-2 overflow-auto thin-scrollbar">
                {feedbackItems.length ? feedbackItems.map((item) => (
                  <div key={item.id} className="bg-zinc-50 p-3 text-sm">
                    <div className="flex items-start justify-between gap-3 text-xs text-zinc-500">
                      <div>{item.author} · {item.createdAt}</div>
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
                    <div className="mt-2 leading-6">{item.text}</div>
                  </div>
                )) : <div className="bg-zinc-50 p-4 text-sm text-zinc-500">아직 등록된 건의가 없습니다.</div>}
              </div>
            </Panel>
          </section>
        ) : null}

        {activeView === "profile" ? (
          <section className="mx-auto max-w-[1120px] p-4 md:p-6 2xl:p-8">
            <ViewHeader title="내 정보" description="프로필, 위치, 소속, 동아리 정보를 인트라넷 사용자 정보로 관리합니다." />
            <div className="mt-5 grid gap-5 lg:grid-cols-[320px_minmax(0,1fr)]">
              <div className="border border-zinc-200 bg-white p-5">
                <div className="brand-gradient flex h-20 w-20 items-center justify-center text-3xl font-black">{profile.name.slice(0, 1)}</div>
                <h2 className="mt-5 text-2xl font-black">{profile.name}</h2>
                <p className="mt-2 text-sm text-zinc-500">{profile.email}</p>
                <div className="mt-5 space-y-2 text-sm">
                  <div className="border border-zinc-200 p-3"><b>위치</b><br />{profile.position}</div>
                  <div className="border border-zinc-200 p-3"><b>소속</b><br />{profile.affiliation}</div>
                </div>
              </div>
              <form className="border border-zinc-200 bg-white p-5">
                {[
                  ["name", "이름"],
                  ["position", "위치"],
                  ["affiliation", "소속"],
                  ["club", "동아리/역할"],
                ].map(([key, label]) => (
                  <label key={key} className="mb-4 block">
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
                    className="min-h-32 w-full resize-none border border-zinc-300 p-3 text-sm outline-none focus:border-zinc-950"
                  />
                </label>
              </form>
            </div>
          </section>
        ) : null}

        {activeView === "manage" && teacher ? (
          <section className="mx-auto grid max-w-[1920px] gap-5 p-4 md:p-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(360px,0.75fr)] 2xl:p-8">
            <div className="min-w-0 space-y-5">
              <ViewHeader title="교사용 운영" description="공지, 과제, 일정, 자료를 작성하면 학생 홈과 과목 화면에 바로 반영됩니다." />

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
                  <p className="mt-2 text-sm text-zinc-500">PDF, 이미지, 문서, 압축파일 등 모든 자료를 과목 폴더에 연결합니다.</p>
                  <select name="resourceSubject" className="mt-4 h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950">
                      {subjectFolders.map((folder) => (
                        <option key={folder.id} value={folder.subject}>
                        {folder.subject} · {folder.teacher}
                      </option>
                    ))}
                  </select>
                  <input name="resourceTitle" placeholder="자료 제목" className="mt-3 h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950" />
                  <input name="resourceFile" type="file" className="mt-3 w-full border border-dashed border-zinc-300 bg-zinc-50 p-3 text-sm file:mr-3 file:border-0 file:bg-zinc-950 file:px-3 file:py-2 file:text-xs file:font-black file:text-white" />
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

        <footer className="fixed bottom-0 left-0 right-0 z-30 border-t border-zinc-200 bg-white/95 px-4 py-3 text-xs text-zinc-500 backdrop-blur md:px-8 xl:left-72">
          <div className="mx-auto flex max-w-[1920px] flex-col gap-1 md:flex-row md:items-center md:justify-between">
            <div className="font-semibold">@NC SCHOOL INTERNAL</div>
            <div>Next Challenge School operational intranet. Indexing disabled.</div>
          </div>
        </footer>
      </div>
    </main>
  );
}

function ViewHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="border border-zinc-200 bg-white p-5">
      <h1 className="text-2xl font-black">{title}</h1>
      <p className="mt-2 text-sm leading-6 text-zinc-500">{description}</p>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border border-zinc-200 bg-white p-5">
      <h2 className="text-xl font-black">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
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
    <article className="border border-zinc-200 bg-white p-4 transition hover:border-zinc-950">
      <div className="flex items-center gap-2">
        <span className="bg-zinc-950 px-2 py-1 text-[11px] font-black text-white">{item.type}</span>
        {item.required ? <span className="bg-rose-50 px-2 py-1 text-[11px] font-black text-rose-700">필독</span> : null}
        {item.submitted ? <CheckCircle2 size={16} className="ml-auto text-emerald-600" /> : null}
      </div>
      <button
        type="button"
        onClick={() => onOpen?.(item)}
        className="mt-3 block w-full text-left text-lg font-black leading-snug hover:underline"
      >
        <span className="line-clamp-2">{item.title}</span>
      </button>
      <div className="mt-2 text-xs font-bold text-zinc-500">{item.teacher} · {item.subject}</div>
      <p className={`mt-3 text-sm leading-6 text-zinc-600 ${compact ? "line-clamp-2" : ""}`}>{item.summary}</p>
      <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-zinc-500">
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
}: {
  item: BoardItem;
  items: BoardItem[];
  onOpen: (item: BoardItem) => void;
}) {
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
          {["게시판", "수업 과제", "사용자"].map((tab) => (
            <button
              key={tab}
              className={`h-14 border-b-4 ${tab === "게시판" ? "border-blue-600 text-blue-700" : "border-transparent text-zinc-500"}`}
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
              {item.due ? `${formatDate(item.due)}까지 제출` : "마감일이 지정되지 않았습니다."}
            </p>
            <button className="mt-4 h-10 w-full border border-zinc-300 text-xs font-black text-blue-700">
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
          <article className="border border-zinc-200 bg-white p-5">
            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
              <div>
                <div className="text-xs font-black text-blue-700">{item.type}</div>
                <h2 className="mt-2 text-2xl font-black">{item.title}</h2>
                <p className="mt-2 text-sm font-bold text-zinc-500">
                  {item.teacher} · {formatDate(item.date)}
                </p>
              </div>
              {item.due ? (
                <div className="shrink-0 border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-black text-rose-700">
                  마감 {formatDate(item.due)}
                </div>
              ) : null}
            </div>
            <p className="mt-5 text-sm leading-7 text-zinc-700">{item.summary}</p>
            {item.attachment ? (
              <div className="mt-5 border border-zinc-200 bg-zinc-50 p-3 text-sm font-bold text-zinc-600">
                첨부자료 · {item.attachment}
              </div>
            ) : null}
            <div className="mt-6 grid gap-3 md:grid-cols-3">
              {["내 제출물", "댓글", "자료"].map((label) => (
                <button key={label} className="h-11 border border-zinc-300 text-xs font-black hover:border-zinc-950">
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
                  <div className="truncate text-sm font-black">{entry.teacher}님이 새 과제 게시: {entry.title}</div>
                  <div className="mt-1 text-xs text-zinc-500">{formatDate(entry.date)}</div>
                </div>
                <span className="text-xl font-black text-zinc-400">⋮</span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

function ResourceFolderWorkspace({
  folder,
  boardItems,
  resources,
}: {
  folder?: ResourceFolder;
  boardItems: BoardItem[];
  resources: TeacherResourceUpload[];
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
    })),
    ...boardItems
      .filter((item) => item.attachment)
      .map((item) => ({
        id: item.id,
        title: item.title,
        meta: item.attachment ?? "첨부자료",
        note: item.summary,
      })),
  ];

  return (
    <section className="border border-zinc-200 bg-white">
      <div className="border-b border-zinc-100 p-5">
        <div className="brand-gradient mb-4 h-1.5 w-16" />
        <h2 className="text-2xl font-black">{folder.subject}</h2>
        <p className="mt-2 text-sm text-zinc-500">{folder.teacher} · {folder.room}</p>
        <p className="mt-4 text-sm leading-6 text-zinc-600">{folder.description}</p>
      </div>
      <div className="grid gap-4 p-5 xl:grid-cols-[minmax(0,1fr)_280px]">
        <div className="space-y-3">
          {(files.length ? files : [{ id: "empty", title: "등록된 자료가 없습니다", meta: "교사용 운영에서 업로드하면 여기에 표시됩니다.", note: "" }]).map((file) => (
            <article key={file.id} className="flex items-start gap-4 border border-zinc-200 bg-zinc-50 p-4">
              <FileText size={20} className="mt-1 shrink-0 text-zinc-700" />
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-sm font-black">{file.title}</h3>
                <p className="mt-1 truncate text-xs font-bold text-zinc-500">{file.meta}</p>
                {file.note ? <p className="mt-2 line-clamp-2 text-xs leading-5 text-zinc-600">{file.note}</p> : null}
              </div>
              <button className="shrink-0 border border-zinc-300 px-3 py-2 text-xs font-black hover:border-zinc-950">
                열기
              </button>
            </article>
          ))}
        </div>
        <aside className="space-y-3">
          <button className="h-11 w-full bg-zinc-950 text-sm font-black text-white">자료 업로드</button>
          <button className="h-11 w-full border border-zinc-300 text-sm font-black">폴더 권한</button>
          <div className="border border-zinc-200 bg-zinc-50 p-4 text-xs leading-5 text-zinc-500">
            PDF, 이미지, 문서, 압축파일 메타데이터를 과목 폴더에 연결합니다. 실제 파일 저장은 Blob/R2 연결 후 URL 필드로 확장됩니다.
          </div>
        </aside>
      </div>
    </section>
  );
}

function ExcelSchedule() {
  const [selectedCell, setSelectedCell] = useState("0-0");
  const [mergedCells, setMergedCells] = useState<Set<string>>(new Set());
  const [hiddenCells, setHiddenCells] = useState<Set<string>>(new Set());
  const [cellStyles, setCellStyles] = useState<Record<string, { fill?: string; color?: string; size?: string }>>({});

  function exec(command: string, value?: string) {
    document.execCommand(command, false, value);
  }

  function setSelectedStyle(style: { fill?: string; color?: string; size?: string }) {
    setCellStyles((current) => ({
      ...current,
      [selectedCell]: {
        ...current[selectedCell],
        ...style,
      },
    }));
  }

  function toggleMerge() {
    const [row, col] = selectedCell.split("-").map(Number);

    if (Number.isNaN(row) || Number.isNaN(col) || col >= classDays.length - 1) {
      return;
    }

    const nextKey = `${row}-${col + 1}`;
    setMergedCells((current) => {
      const next = new Set(current);
      if (next.has(selectedCell)) {
        next.delete(selectedCell);
      } else {
        next.add(selectedCell);
      }
      return next;
    });
    setHiddenCells((current) => {
      const next = new Set(current);
      if (next.has(nextKey)) {
        next.delete(nextKey);
      } else {
        next.add(nextKey);
      }
      return next;
    });
  }

  return (
    <div className="min-w-[1040px] text-[12px]">
      <div className="sticky left-0 top-0 z-10 mb-3 flex flex-wrap items-center gap-2 border border-zinc-300 bg-white p-2">
        <button type="button" onClick={() => exec("bold")} className="h-8 border border-zinc-300 px-3 font-black">B</button>
        <button type="button" onClick={() => exec("justifyLeft")} className="h-8 border border-zinc-300 px-3 font-black">좌</button>
        <button type="button" onClick={() => exec("justifyCenter")} className="h-8 border border-zinc-300 px-3 font-black">중</button>
        <button type="button" onClick={() => exec("justifyRight")} className="h-8 border border-zinc-300 px-3 font-black">우</button>
        <button type="button" onClick={toggleMerge} className="h-8 border border-zinc-300 px-3 font-black">병합</button>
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
            const cell = classSchedule[rowIndex][colIndex];
            const cellKey = `${rowIndex}-${colIndex}`;
            const style = cellStyles[cellKey];
            if (hiddenCells.has(cellKey)) {
              return null;
            }
            return (
              <div
                key={`${day}-${row.label}`}
                contentEditable
                suppressContentEditableWarning
                onFocus={() => setSelectedCell(cellKey)}
                onClick={() => setSelectedCell(cellKey)}
                style={{
                  backgroundColor: style?.fill,
                  color: style?.color,
                  fontSize: style?.size,
                }}
                className={`min-h-[42px] border-b border-r border-zinc-300 p-1.5 text-center font-bold leading-tight outline-none transition focus:bg-white focus:shadow-[inset_0_0_0_2px_#18181b] ${
                  style?.fill ? "" : cellTone[cell.category ?? "common"]
                } ${mergedCells.has(cellKey) ? "col-span-2" : ""}`}
              >
                <div>{cell.subject}</div>
                {cell.teacher ? <div className="mt-1 text-[11px] font-semibold">{cell.teacher}</div> : null}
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
  return (
    <div className="grid min-w-[900px] grid-cols-7 border-l border-t border-zinc-300 text-sm">
      {Array.from({ length: 35 }, (_, index) => (
        <div key={index} className="min-h-24 border-b border-r border-zinc-300 bg-white p-2">
          <div className="text-xs font-black text-zinc-400">{index + 1}</div>
          <div contentEditable suppressContentEditableWarning className="mt-2 min-h-12 text-xs outline-none focus:bg-zinc-50" />
        </div>
      ))}
    </div>
  );
}

function CalendarView({
  cursor,
  events,
  onMove,
  onToday,
}: {
  cursor: Date;
  events: CalendarEvent[];
  onMove: (offset: number) => void;
  onToday: () => void;
}) {
  const monthDays = buildMonth(cursor.getFullYear(), cursor.getMonth());
  const monthLabel = new Intl.DateTimeFormat("ko-KR", { year: "numeric", month: "long" }).format(cursor);

  return (
    <section className="mx-auto max-w-[1920px] p-4 md:p-6 2xl:p-8">
      <div className="border border-zinc-200 bg-white p-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-black">학사 달력</h1>
            <p className="mt-1 text-sm text-zinc-500">{monthLabel}</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => onMove(-1)} aria-label="이전 달" className="flex h-10 w-10 items-center justify-center border border-zinc-300"><ChevronLeft size={18} /></button>
            <button type="button" onClick={onToday} className="h-10 border border-zinc-300 px-4 text-sm font-black">오늘</button>
            <button type="button" onClick={() => onMove(1)} aria-label="다음 달" className="flex h-10 w-10 items-center justify-center border border-zinc-300"><ChevronRight size={18} /></button>
          </div>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          {Object.keys(eventTone).map((category) => (
            <span key={category} className={`border px-2 py-1 text-xs font-black ${eventTone[category as CalendarEvent["category"]]}`}>{category}</span>
          ))}
        </div>
      </div>
      <div className="mt-5 overflow-hidden border border-zinc-200 bg-white">
        <div className="grid grid-cols-7 border-b border-zinc-200 bg-zinc-50 text-center text-xs font-black text-zinc-500">
          {["일", "월", "화", "수", "목", "금", "토"].map((day) => <div key={day} className="p-3">{day}</div>)}
        </div>
        <div className="grid grid-cols-7">
          {monthDays.map((day) => {
            const date = isoDate(day);
            const dayEvents = events.filter((event) => event.date === date);
            const muted = day.getMonth() !== cursor.getMonth();
            return (
              <button key={date} type="button" className="min-h-28 border-b border-r border-zinc-100 p-2 text-left align-top hover:bg-zinc-50">
                <div className={`text-sm font-black ${muted ? "text-zinc-300" : "text-zinc-950"}`}>{day.getDate()}</div>
                <div className="mt-2 space-y-1">
                  {dayEvents.slice(0, 3).map((event) => (
                    <div key={event.id} className={`truncate border px-1.5 py-1 text-[11px] font-bold ${eventTone[event.category]}`}>
                      {event.time} {event.title}
                    </div>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
