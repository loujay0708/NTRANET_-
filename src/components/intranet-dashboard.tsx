"use client";

import { useEffect, useMemo, useState } from "react";
import type { ChangeEvent, Dispatch, FormEvent, SetStateAction } from "react";
import Image from "next/image";
import {
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ClipboardList,
  Download,
  Eye,
  FileArchive,
  FileAudio,
  FileCode,
  FileImage,
  FileSpreadsheet,
  FileText,
  FileVideo,
  FolderOpen,
  Globe2,
  HardDrive,
  Heart,
  LayoutDashboard,
  LockKeyhole,
  Megaphone,
  MessageSquarePlus,
  Paperclip,
  Plus,
  Search,
  Send,
  Share2,
  Star,
  Trophy,
  UserCheck,
  Upload,
  Users,
  X,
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

type DashboardViewId =
  | "today"
  | "planner"
  | "calendar"
  | "assignments"
  | "learning"
  | "resources"
  | "masterclass"
  | "contests"
  | "people"
  | "manage";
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

type TeacherPostDraft = {
  type: BoardType;
  title: string;
  summary: string;
  details: string;
  targetDate: string;
  targetTime: string;
  mandatory: boolean;
  attachmentName: string;
};

type TeacherEventDraft = {
  title: string;
  date: string;
  time: string;
  source: string;
  type: CalendarEvent["type"];
};

type PlannerMode = "class" | "weekly" | "monthly";

type ClassScheduleCell = {
  id: string;
  row: number;
  col: number;
  value: string;
  tone: string;
};

type LearningCourse = {
  id: string;
  subject: string;
  teacher: string;
  room: string;
  description: string;
  sessions: {
    id: string;
    title: string;
    date: string;
    task: string;
    status: "새 과제" | "진행중" | "완료";
    attachment?: string;
  }[];
};

type ContestOpportunity = {
  id: string;
  title: string;
  organizer: string;
  deadline: string;
  audience: string;
  category: string;
  tags: string[];
  source: "Wethus" | "Contest Korea" | "NCS 추천";
  summary: string;
};

type ProfileDraft = {
  name: string;
  email: string;
  position: string;
  affiliation: string;
  club: string;
  bio: string;
};

type ResourceKind =
  | "문서"
  | "PDF"
  | "발표자료"
  | "스프레드시트"
  | "이미지"
  | "영상"
  | "오디오"
  | "압축"
  | "코드"
  | "기타";

type ResourceTypeFilter = "전체 파일" | ResourceKind;

type ResourceFolder = {
  id: string;
  subject: string;
  teacher: string;
  room: string;
  description: string;
  accent: string;
};

type LearningResource = {
  id: string;
  folderId: string;
  title: string;
  fileName: string;
  kind: ResourceKind;
  extension: string;
  mimeType: string;
  sizeLabel: string;
  uploadedAt: string;
  uploader: string;
  description: string;
  source: "하이클래스 동기화" | "교사 업로드" | "직접 업로드";
  blobId?: string;
  downloadUrl?: string;
};

const navItems = [
  { id: "today", label: "오늘", icon: LayoutDashboard },
  { id: "planner", label: "플래너", icon: Clock },
  { id: "calendar", label: "달력", icon: CalendarDays },
  { id: "assignments", label: "과제", icon: ClipboardList },
  { id: "learning", label: "학습과제", icon: BookOpen },
  { id: "resources", label: "자료실", icon: FileText },
  { id: "masterclass", label: "Masterclass", icon: Award },
  { id: "contests", label: "대회·공모전", icon: Trophy },
  { id: "people", label: "구성원", icon: Users },
  { id: "manage", label: "운영", icon: Megaphone },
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

const classDayLabels = ["월", "화", "수", "목", "금"];

const classTimeRows = [
  "Go getter\n(9:40~9:55)",
  "1교시\n(10:00~10:50)",
  "2교시\n(11:00~11:50)",
  "점심\n(11:50~1:10)",
  "3교시\n(1:10~2:00)",
  "4교시\n(2:10~3:00)",
  "5교시\n(3:10~4:00)",
  "6교시\n(4:10~5:00)",
  "멘토링/상담\n(5:00~5:30)",
];

const classCellTones = [
  "bg-[#cfe7e7]",
  "bg-[#9bc586]",
  "bg-[#f4c8cb]",
  "bg-[#ffdc65]",
  "bg-[#9fbbe9]",
  "bg-[#f5b461]",
  "bg-[#d7cde9]",
  "bg-[#f2f2f2]",
];

const defaultClassSchedule: ClassScheduleCell[] = classTimeRows.flatMap(
  (_row, row) =>
    classDayLabels.map((_, col) => {
      const values = [
        ["Go Getter", "Go Getter", "Go Getter", "Go Getter", "Go Getter"],
        [
          "(공통)\n중국어 기초\n남지수",
          "(공통)\nEnergy Resilience\n최진교",
          "공통\nDeep-Tech Project",
          "English\nJannat",
          "(공통)\nEnglish\n임소연",
        ],
        [
          "(공통)\n중국어 기초\n남지수",
          "독서토론\n정호진",
          "공통\nDeep-Tech Project",
          "English\nJannat",
          "(공통)\nEnglish\n임소연",
        ],
        ["LUNCH", "LUNCH", "LUNCH", "LUNCH", "LUNCH"],
        [
          "(공통)\nTECH BIO\nKhazi",
          "스타트업\n생태계의 이해 I\n최진교",
          "AI 기술 산업 생태계 I\n최정인",
          "English\nJannat",
          "(EN) 공통\nGlobal Venture EcoSystem",
        ],
        [
          "(공통)\nTECH BIO\nKhazi",
          "스타트업\n생태계의 이해 I\n최진교",
          "AI 기술 산업 생태계 I\n최정인",
          "English\nJannat",
          "멘토링/오피스아워",
        ],
        [
          "(공통)\nSDGs\n김민지",
          "(공통)\n글로벌 TECH 트렌드",
          "스타트업 포트폴리오 I\n이정우",
          "(공통)\nCEO-Master Class\n현장체험학습",
          "(공통)\n골프 클래스 외부",
        ],
        [
          "(공통)\nSDGs\n김민지",
          "(공통)\n글로벌 TECH 트렌드",
          "스타트업 포트폴리오 I\n이정우",
          "(공통)\nCEO-Master Class\n현장체험학습",
          "(공통)\n골프 클래스 외부",
        ],
        ["멘토링/상담", "멘토링/상담", "멘토링/상담", "멘토링/상담", "멘토링/상담"],
      ];

      return {
        id: `class-${row}-${col}`,
        row,
        col,
        value: values[row]?.[col] ?? "",
        tone: classCellTones[(row + col) % classCellTones.length],
      } satisfies ClassScheduleCell;
    }),
);

const defaultWeeklyPlans = [
  "이번 주 주요 공지 확인",
  "중국어 워크시트 제출",
  "프로젝트 팀 미팅",
  "영어 Quiz 준비",
  "포트폴리오 정리",
  "개인 학습 보충",
  "다음 주 목표 설정",
];

const learningCourses: LearningCourse[] = [
  {
    id: "learn-chinese",
    subject: "중국어 기초",
    teacher: "남지수 선생님",
    room: "언어 Lab",
    description: "단어시험, 워크시트, 회화 복습 과제를 차시별로 확인합니다.",
    sessions: [
      {
        id: "cn-session-10",
        title: "10차시 단어시험 및 워크시트",
        date: "2026-06-02",
        task: "단어 10문항 복습 후 워크시트 제출",
        status: "새 과제",
        attachment: "중국어 기초_10차시.pdf",
      },
    ],
  },
  {
    id: "learn-global",
    subject: "English / Global",
    teacher: "Jannat 선생님",
    room: "Global Desk",
    description: "영어 문장 작성, 퀴즈, 글로벌 벤처 사례 과제가 올라옵니다.",
    sessions: [
      {
        id: "global-week13",
        title: "Week 13 Assignment",
        date: "2026-06-03",
        task: "Korean/English 문장 작성과 Quiz 6 준비",
        status: "진행중",
        attachment: "Lecture-9.pptx",
      },
    ],
  },
  {
    id: "learn-project",
    subject: "프로젝트 랩",
    teacher: "이성우 선생님",
    room: "Project Lab",
    description: "팀별 검증계획, 프로젝트 산출물, 발표자료를 관리합니다.",
    sessions: [
      {
        id: "project-validation",
        title: "팀별 검증계획 제출",
        date: "2026-05-27",
        task: "가설, 실험 방식, 검증 지표를 표 양식에 정리",
        status: "완료",
        attachment: "검증계획_양식.xlsx",
      },
    ],
  },
];

const masterclassCards = [
  {
    id: "masterclass-placeholder-1",
    title: "Founder Talk",
    speaker: "초청 연사 미정",
    date: "Coming soon",
    theme: "스타트업 실행과 초기 고객 검증",
    status: "카드뉴스 준비중",
  },
  {
    id: "masterclass-placeholder-2",
    title: "Deep Tech Session",
    speaker: "초청 연사 미정",
    date: "Coming soon",
    theme: "AI, 바이오, 로보틱스 분야 진로 탐색",
    status: "디자인 업로드 예정",
  },
  {
    id: "masterclass-placeholder-3",
    title: "Global Venture",
    speaker: "초청 연사 미정",
    date: "Coming soon",
    theme: "글로벌 창업 생태계와 팀빌딩",
    status: "기획안 작성중",
  },
];

const contestOpportunities: ContestOpportunity[] = [
  {
    id: "contest-startup-scout",
    title: "학생 창업 아이디어 팀빌딩",
    organizer: "NCS 추천 큐레이션",
    deadline: "매일 갱신",
    audience: "중고등학생 / 예비창업팀",
    category: "창업",
    tags: ["스타트업", "팀빌딩", "프로토타입"],
    source: "Wethus",
    summary: "실행 의지가 있는 학생 창업 프로젝트를 모집형 카드로 관리합니다.",
  },
  {
    id: "contest-ai-olympiad",
    title: "AI·SW 관련 올림피아드 탐색",
    organizer: "NCS 자동 추천",
    deadline: "상시 모니터링",
    audience: "학생 / 팀 참가",
    category: "올림피아드",
    tags: ["AI", "SW", "알고리즘"],
    source: "NCS 추천",
    summary: "AI, 데이터, 알고리즘 계열 학생 대회를 매일 후보로 정리합니다.",
  },
  {
    id: "contest-korea-startup",
    title: "창업·기술 공모전 모니터링",
    organizer: "Contest Korea 구조 참고",
    deadline: "D-상시",
    audience: "청소년 / 대학생 / 일반",
    category: "공모전",
    tags: ["창업", "기술", "기획서"],
    source: "Contest Korea",
    summary: "대상, 분야, 마감일 기준으로 NCS 학생에게 맞는 공모전을 분류합니다.",
  },
];

const resourceFolders: ResourceFolder[] = [
  {
    id: "chinese-basic",
    subject: "중국어 기초",
    teacher: "남지수 선생님",
    room: "언어 Lab",
    description: "단어시험, 워크시트, 차시별 강의안 자료",
    accent: "bg-cyan-300",
  },
  {
    id: "english-global",
    subject: "영어·Global",
    teacher: "Jannat 선생님",
    room: "Global Desk",
    description: "영어 과제, 퀴즈, 토론 자료, 발표 슬라이드",
    accent: "bg-violet-300",
  },
  {
    id: "ncs-common",
    subject: "NCS 공통반",
    teacher: "임소연 선생님",
    room: "Common Studio",
    description: "공통 독서, 리포트 가이드, 반별 공지 자료",
    accent: "bg-amber-300",
  },
  {
    id: "ai-humanities",
    subject: "AI·인문사회",
    teacher: "최정인 선생님",
    room: "Seminar Room",
    description: "AI 윤리, 의사결정권, 토론·레포트 자료",
    accent: "bg-emerald-300",
  },
  {
    id: "project-lab",
    subject: "프로젝트 랩",
    teacher: "이성우 선생님",
    room: "Project Lab",
    description: "팀별 검증계획, 프로젝트 산출물, 실습 파일",
    accent: "bg-rose-300",
  },
  {
    id: "academic-ops",
    subject: "학사운영",
    teacher: "김민지 선생님",
    room: "Academic Ops",
    description: "수업시간표, 월간 일정, 운영 공지 자료",
    accent: "bg-zinc-300",
  },
];

const resourceTypeFilters: ResourceTypeFilter[] = [
  "전체 파일",
  "문서",
  "PDF",
  "발표자료",
  "스프레드시트",
  "이미지",
  "영상",
  "오디오",
  "압축",
  "코드",
  "기타",
];

const defaultResources: LearningResource[] = [
  {
    id: "cn-lecture-10-pdf",
    folderId: "chinese-basic",
    title: "중국어 기초 10차시 강의안",
    fileName: "중국어 기초_10차시.pdf",
    kind: "PDF",
    extension: "PDF",
    mimeType: "application/pdf",
    sizeLabel: "1.8 MB",
    uploadedAt: "2026. 6. 1.",
    uploader: "남지수 선생님",
    description: "10차시 단어시험 범위와 워크시트 풀이 기준이 포함된 강의안입니다.",
    source: "하이클래스 동기화",
  },
  {
    id: "global-week13-pptx",
    folderId: "english-global",
    title: "Lecture 9 Money Laundering",
    fileName: "Lecture-9.pptx",
    kind: "발표자료",
    extension: "PPTX",
    mimeType:
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    sizeLabel: "4.2 MB",
    uploadedAt: "2026. 5. 28.",
    uploader: "Jannat 선생님",
    description: "Week 13 과제와 Quiz 6 준비에 필요한 강의 슬라이드입니다.",
    source: "하이클래스 동기화",
  },
  {
    id: "ncs-common-outliers-doc",
    folderId: "ncs-common",
    title: "Outliers Chapter 5 질문지",
    fileName: "NCS 공통반_Outliers_Chapter5.docx",
    kind: "문서",
    extension: "DOCX",
    mimeType:
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    sizeLabel: "620 KB",
    uploadedAt: "2026. 5. 30.",
    uploader: "임소연 선생님",
    description: "공통반 읽기 과제의 질문지와 영어 답변 작성 기준입니다.",
    source: "교사 업로드",
  },
  {
    id: "ai-report-guide",
    folderId: "ai-humanities",
    title: "AI 의사결정권 레포트 가이드",
    fileName: "AI_의사결정권_레포트_가이드.pdf",
    kind: "PDF",
    extension: "PDF",
    mimeType: "application/pdf",
    sizeLabel: "980 KB",
    uploadedAt: "2026. 5. 29.",
    uploader: "최정인 선생님",
    description: "1학기 12주차 레포트 작성 방향과 평가 기준입니다.",
    source: "하이클래스 동기화",
  },
  {
    id: "project-validation-xlsx",
    folderId: "project-lab",
    title: "팀별 검증계획 제출 양식",
    fileName: "20260527_팀별_검증계획_양식.xlsx",
    kind: "스프레드시트",
    extension: "XLSX",
    mimeType:
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    sizeLabel: "420 KB",
    uploadedAt: "2026. 5. 27.",
    uploader: "이성우 선생님",
    description: "팀별 가설, 검증 방식, 제출 상태를 정리하는 표 양식입니다.",
    source: "교사 업로드",
  },
  {
    id: "june-timetable",
    folderId: "academic-ops",
    title: "6월 수업시간표 및 주요일정",
    fileName: "2026년_6월_수업시간표.pdf",
    kind: "PDF",
    extension: "PDF",
    mimeType: "application/pdf",
    sizeLabel: "1.1 MB",
    uploadedAt: "2026. 5. 29.",
    uploader: "김민지 선생님",
    description: "6월 전체 시간표와 주간 운영 일정을 확인할 수 있습니다.",
    source: "하이클래스 동기화",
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

const resourceDbName = "ntranet-resources";
const resourceBlobStoreName = "resource-blobs";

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

function getFileExtension(fileName: string) {
  const extension = fileName.split(".").pop();

  if (!extension || extension === fileName) {
    return "FILE";
  }

  return extension.toUpperCase();
}

function classifyResource(fileName: string, mimeType: string): ResourceKind {
  const extension = getFileExtension(fileName).toLowerCase();

  if (mimeType.includes("pdf") || extension === "pdf") {
    return "PDF";
  }

  if (
    mimeType.includes("presentation") ||
    ["ppt", "pptx", "key"].includes(extension)
  ) {
    return "발표자료";
  }

  if (
    mimeType.includes("spreadsheet") ||
    ["xls", "xlsx", "csv", "numbers"].includes(extension)
  ) {
    return "스프레드시트";
  }

  if (mimeType.startsWith("image/")) {
    return "이미지";
  }

  if (mimeType.startsWith("video/")) {
    return "영상";
  }

  if (mimeType.startsWith("audio/")) {
    return "오디오";
  }

  if (["zip", "rar", "7z", "tar", "gz"].includes(extension)) {
    return "압축";
  }

  if (
    [
      "js",
      "jsx",
      "ts",
      "tsx",
      "py",
      "java",
      "cpp",
      "c",
      "html",
      "css",
      "json",
      "md",
    ].includes(extension)
  ) {
    return "코드";
  }

  if (
    mimeType.includes("text") ||
    ["doc", "docx", "hwp", "hwpx", "txt"].includes(extension)
  ) {
    return "문서";
  }

  return "기타";
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

function openResourceDb() {
  return new Promise<IDBDatabase | null>((resolve, reject) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      resolve(null);
      return;
    }

    const request = window.indexedDB.open(resourceDbName, 1);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(resourceBlobStoreName)) {
        db.createObjectStore(resourceBlobStoreName, { keyPath: "blobId" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveResourceBlob(blobId: string, file: File) {
  const db = await openResourceDb();

  if (!db) {
    return false;
  }

  return new Promise<boolean>((resolve, reject) => {
    const transaction = db.transaction(resourceBlobStoreName, "readwrite");
    transaction.objectStore(resourceBlobStoreName).put({
      blobId,
      blob: file,
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
      updatedAt: new Date().toISOString(),
    });
    transaction.oncomplete = () => {
      db.close();
      resolve(true);
    };
    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

async function readResourceBlob(blobId: string) {
  const db = await openResourceDb();

  if (!db) {
    return null;
  }

  return new Promise<{ blob: Blob; fileName: string; mimeType: string } | null>(
    (resolve, reject) => {
      const transaction = db.transaction(resourceBlobStoreName, "readonly");
      const request = transaction.objectStore(resourceBlobStoreName).get(blobId);
      request.onsuccess = () => {
        db.close();
        resolve(request.result ?? null);
      };
      request.onerror = () => {
        db.close();
        reject(request.error);
      };
    },
  );
}

function ProfileModal({
  draft,
  onChange,
  onClose,
}: {
  draft: ProfileDraft;
  onChange: Dispatch<SetStateAction<ProfileDraft>>;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 p-4 backdrop-blur-sm">
      <section className="w-full max-w-2xl border border-zinc-200 bg-white shadow-[0_30px_90px_rgba(12,18,30,0.22)]">
        <div className="grid-field-dark p-5 text-white">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="brand-gradient flex h-12 w-12 items-center justify-center text-lg font-black text-zinc-950">
                {draft.name.slice(0, 1)}
              </div>
              <div>
                <div className="brand-display text-[11px] font-black uppercase tracking-[0.22em] text-cyan-200">
                  My Page
                </div>
                <h2 className="mt-1 text-2xl font-black">내 프로필</h2>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center border border-white/20 text-white/70 transition hover:bg-white hover:text-zinc-950"
              aria-label="프로필 닫기"
            >
              <X size={18} />
            </button>
          </div>
        </div>
        <div className="grid gap-4 p-5 md:grid-cols-2">
          {[
            ["이름", "name", "김안석"],
            ["이메일", "email", "name@ntranet.local"],
            ["위치/역할", "position", "학생회장, 동아리 부장 등"],
            ["소속", "affiliation", "혁신기술개발부, 학생회 등"],
            ["동아리/부서", "club", "NCS 프로젝트 팀"],
          ].map(([label, key, placeholder]) => (
            <label key={key} className="block">
              <span className="mb-2 block text-xs font-black text-zinc-500">
                {label}
              </span>
              <input
                value={String(draft[key as keyof ProfileDraft] ?? "")}
                onChange={(event) =>
                  onChange((current) => ({
                    ...current,
                    [key]: event.target.value,
                  }))
                }
                placeholder={placeholder}
                className="h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
              />
            </label>
          ))}
          <label className="block md:col-span-2">
            <span className="mb-2 block text-xs font-black text-zinc-500">
              소개
            </span>
            <textarea
              value={draft.bio}
              onChange={(event) =>
                onChange((current) => ({
                  ...current,
                  bio: event.target.value,
                }))
              }
              placeholder="프로젝트 관심사, 현재 맡은 역할, 연락 가능 시간 등을 적어두세요."
              className="min-h-28 w-full resize-none border border-zinc-300 p-3 text-sm leading-6 outline-none focus:border-zinc-950"
            />
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-zinc-100 p-5">
          <button
            type="button"
            onClick={onClose}
            className="h-11 bg-zinc-950 px-5 text-sm font-black text-white transition hover:bg-zinc-800"
          >
            저장하고 닫기
          </button>
        </div>
      </section>
    </div>
  );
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

function formatPostedAt(date = new Date()) {
  return new Intl.DateTimeFormat("ko-KR", {
    month: "long",
    day: "numeric",
    weekday: "long",
  }).format(date);
}

function normalizeTeacherName(name: string) {
  return /선생님$|교사$/.test(name) ? name : `${name} 선생님`;
}

function calendarDateFromItem(item: BoardItem) {
  if (item.dueAt) {
    return item.dueAt.slice(0, 10);
  }

  return item.calendarDate;
}

function resourceIcon(kind: ResourceKind) {
  if (kind === "이미지") {
    return <FileImage size={18} />;
  }

  if (kind === "영상") {
    return <FileVideo size={18} />;
  }

  if (kind === "오디오") {
    return <FileAudio size={18} />;
  }

  if (kind === "압축") {
    return <FileArchive size={18} />;
  }

  if (kind === "스프레드시트") {
    return <FileSpreadsheet size={18} />;
  }

  if (kind === "코드") {
    return <FileCode size={18} />;
  }

  return <FileText size={18} />;
}

export function IntranetDashboard({ user }: IntranetDashboardProps) {
  const [activeView, setActiveView] = useState<DashboardViewId>("today");
  const [activeFilter, setActiveFilter] = useState<FilterType>("전체");
  const [now, setNow] = useState(() => new Date());
  const [monthCursor, setMonthCursor] = useState(() => new Date());
  const [plannerMode, setPlannerMode] = useState<PlannerMode>("class");
  const [classSchedule, setClassSchedule] =
    useState<ClassScheduleCell[]>(defaultClassSchedule);
  const [weeklyPlans, setWeeklyPlans] = useState<string[]>(defaultWeeklyPlans);
  const [monthlyPlans, setMonthlyPlans] = useState<Record<string, string>>({});
  const [selectedDateKey, setSelectedDateKey] = useState(() =>
    dateKey(new Date()),
  );
  const [noticeOpen, setNoticeOpen] = useState(false);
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
  const [selectedResourceFolderId, setSelectedResourceFolderId] = useState(
    resourceFolders[0].id,
  );
  const [resourceTypeFilter, setResourceTypeFilter] =
    useState<ResourceTypeFilter>("전체 파일");
  const [uploadedResources, setUploadedResources] = useState<
    LearningResource[]
  >([]);
  const [resourceUploadMemo, setResourceUploadMemo] = useState("");
  const [resourceStatus, setResourceStatus] = useState("");
  const [teacherBoardItems, setTeacherBoardItems] = useState<BoardItem[]>([]);
  const [teacherEvents, setTeacherEvents] = useState<CalendarEvent[]>([]);
  const [teacherStatus, setTeacherStatus] = useState("");
  const [teacherPostDraft, setTeacherPostDraft] = useState<TeacherPostDraft>(() => {
    const today = dateKey(new Date());

    return {
      type: "공지사항",
      title: "",
      summary: "",
      details: "",
      targetDate: today,
      targetTime: "23:59",
      mandatory: false,
      attachmentName: "",
    };
  });
  const [teacherEventDraft, setTeacherEventDraft] = useState<TeacherEventDraft>(() => {
    const today = dateKey(new Date());

    return {
      title: "",
      date: today,
      time: "16:00",
      source: normalizeTeacherName(user.name),
      type: "일정",
    };
  });
  const [feedback, setFeedback] = useState("");
  const [feedbackAnonymous, setFeedbackAnonymous] = useState(true);
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileDraft, setProfileDraft] = useState<ProfileDraft>(() => ({
    name: user.name,
    email: user.email,
    position:
      user.role === "Representative root admin"
        ? "학생 대표"
        : user.level >= 2
          ? "교사"
          : "학생",
    affiliation: "NCS",
    club: "",
    bio: "",
  }));
  const [feedbackItems, setFeedbackItems] = useState<
    { text: string; createdAt: string; author: string; anonymous: boolean }[]
  >([]);
  const isRepresentative = user.role === "Representative root admin";
  const isTeacherAccount =
    isRepresentative ||
    user.level >= 2 ||
    /teacher|faculty|admin|ops|교사|선생/i.test(user.role);
  const visibleNavItems = navItems.filter(
    (item) => item.id !== "manage" || isTeacherAccount,
  );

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
      setClassSchedule(readStored("ntranet-class-schedule", defaultClassSchedule));
      setWeeklyPlans(readStored("ntranet-weekly-plans", defaultWeeklyPlans));
      setMonthlyPlans(readStored("ntranet-monthly-plans", {}));
      setUploadedResources(readStored("ntranet-uploaded-resources", []));
      setTeacherBoardItems(readStored("ntranet-teacher-posts", []));
      setTeacherEvents(readStored("ntranet-teacher-events", []));
      setProfileDraft(
        readStored("ntranet-profile", {
          name: user.name,
          email: user.email,
          position:
            user.role === "Representative root admin"
              ? "학생 대표"
              : user.level >= 2
                ? "교사"
                : "학생",
          affiliation: "NCS",
          club: "",
          bio: "",
        }),
      );
      setFeedbackItems(readStored("ntranet-feedback", []));
    });

    return () => window.cancelAnimationFrame(frame);
  }, [user.email, user.level, user.name, user.role]);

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
    window.localStorage.setItem(
      "ntranet-class-schedule",
      JSON.stringify(classSchedule),
    );
  }, [classSchedule]);

  useEffect(() => {
    window.localStorage.setItem("ntranet-weekly-plans", JSON.stringify(weeklyPlans));
  }, [weeklyPlans]);

  useEffect(() => {
    window.localStorage.setItem(
      "ntranet-monthly-plans",
      JSON.stringify(monthlyPlans),
    );
  }, [monthlyPlans]);

  useEffect(() => {
    window.localStorage.setItem(
      "ntranet-uploaded-resources",
      JSON.stringify(uploadedResources),
    );
  }, [uploadedResources]);

  useEffect(() => {
    window.localStorage.setItem(
      "ntranet-teacher-posts",
      JSON.stringify(teacherBoardItems),
    );
  }, [teacherBoardItems]);

  useEffect(() => {
    window.localStorage.setItem(
      "ntranet-teacher-events",
      JSON.stringify(teacherEvents),
    );
  }, [teacherEvents]);

  useEffect(() => {
    window.localStorage.setItem("ntranet-feedback", JSON.stringify(feedbackItems));
  }, [feedbackItems]);

  useEffect(() => {
    window.localStorage.setItem("ntranet-profile", JSON.stringify(profileDraft));
  }, [profileDraft]);

  const allBoardItems = useMemo(
    () => [...teacherBoardItems, ...boardItems],
    [teacherBoardItems],
  );

  const filteredBoardItems = useMemo(() => {
    return allBoardItems.filter((item) => {
      const matchesFilter = activeFilter === "전체" || item.type === activeFilter;
      const normalizedQuery = query.trim().toLowerCase();
      const matchesQuery = normalizedQuery
        ? `${item.type} ${item.title} ${item.author} ${item.summary}`
            .toLowerCase()
            .includes(normalizedQuery)
        : true;

      return matchesFilter && matchesQuery;
    });
  }, [activeFilter, allBoardItems, query]);

  const assignmentItems = useMemo(
    () => allBoardItems.filter((item) => item.type === "과제"),
    [allBoardItems],
  );

  const dueSoonItems = useMemo(
    () => assignmentItems.filter((item) => item.dueAt).slice(0, 4),
    [assignmentItems],
  );

  const allResources = useMemo(
    () => [...uploadedResources, ...defaultResources],
    [uploadedResources],
  );

  const selectedResourceFolder =
    resourceFolders.find((folder) => folder.id === selectedResourceFolderId) ??
    resourceFolders[0];

  const selectedFolderResources = useMemo(
    () =>
      allResources.filter(
        (resource) => resource.folderId === selectedResourceFolderId,
      ),
    [allResources, selectedResourceFolderId],
  );

  const filteredResources = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return selectedFolderResources.filter((resource) => {
      const matchesType =
        resourceTypeFilter === "전체 파일" || resource.kind === resourceTypeFilter;
      const matchesQuery = normalizedQuery
        ? `${resource.title} ${resource.fileName} ${resource.kind} ${resource.uploader} ${resource.description}`
            .toLowerCase()
            .includes(normalizedQuery)
        : true;

      return matchesType && matchesQuery;
    });
  }, [query, resourceTypeFilter, selectedFolderResources]);

  const totalResourceCount = allResources.length;
  const uploadedResourceCount = uploadedResources.length;

  const calendarEvents = useMemo<CalendarEvent[]>(() => {
    const boardEvents = allBoardItems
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

    return [...boardEvents, ...schoolEvents, ...teacherEvents].sort((a, b) =>
      `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`),
    );
  }, [allBoardItems, teacherEvents]);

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
  const noticeItems = useMemo(() => {
    const boardNotices = allBoardItems.slice(0, 5).map((item) => ({
      id: `notice-${item.id}`,
      label: item.type,
      title: item.title,
      meta: item.author,
    }));
    const eventNotices = calendarEvents.slice(0, 3).map((event) => ({
      id: `notice-${event.id}`,
      label: event.type,
      title: event.title,
      meta: `${event.date} ${event.time}`,
    }));
    const contestNotices = contestOpportunities.slice(0, 2).map((contest) => ({
      id: `notice-${contest.id}`,
      label: contest.category,
      title: contest.title,
      meta: contest.deadline,
    }));

    return [...boardNotices, ...eventNotices, ...contestNotices].slice(0, 8);
  }, [allBoardItems, calendarEvents]);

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

  function updateClassCell(cellId: string, value: string) {
    setClassSchedule((items) =>
      items.map((cell) => (cell.id === cellId ? { ...cell, value } : cell)),
    );
  }

  function updateWeeklyPlan(index: number, value: string) {
    setWeeklyPlans((items) =>
      items.map((item, itemIndex) => (itemIndex === index ? value : item)),
    );
  }

  function updateMonthlyPlan(dayKey: string, value: string) {
    setMonthlyPlans((items) => ({
      ...items,
      [dayKey]: value,
    }));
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

  async function handleResourceFilesChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const files = Array.from(event.target.files ?? []);

    if (!files.length) {
      return;
    }

    const folder = selectedResourceFolder;
    const uploadedAt = new Date().toLocaleString("ko-KR");
    const memo = resourceUploadMemo.trim();
    const nextResources = await Promise.all(
      files.map(async (file, index) => {
        const blobId = `resource-${Date.now()}-${index}-${
          window.crypto?.randomUUID?.() ?? file.name
        }`;
        const stored = await saveResourceBlob(blobId, file);

        return {
          id: `local-${Date.now()}-${index}-${file.name}`,
          folderId: folder.id,
          title: file.name.replace(/\.[^/.]+$/, ""),
          fileName: file.name,
          kind: classifyResource(file.name, file.type),
          extension: getFileExtension(file.name),
          mimeType: file.type || "application/octet-stream",
          sizeLabel: formatFileSize(file.size),
          uploadedAt,
          uploader: user.name,
          description:
            memo ||
            `${folder.subject} 폴더에 등록된 ${getFileExtension(file.name)} 자료입니다.`,
          source: "직접 업로드",
          blobId: stored ? blobId : undefined,
        } satisfies LearningResource;
      }),
    );
    const storedCount = nextResources.filter((resource) => resource.blobId).length;

    setUploadedResources((items) => [...nextResources, ...items]);
    setResourceStatus(
      `${folder.subject} 폴더에 ${nextResources.length}개 파일을 등록했습니다. 원본 저장 ${storedCount}개`,
    );
    setResourceUploadMemo("");
    event.target.value = "";
  }

  async function resolveResourceHref(resource: LearningResource) {
    if (resource.blobId) {
      const record = await readResourceBlob(resource.blobId);

      if (record?.blob) {
        return {
          href: URL.createObjectURL(record.blob),
          temporary: true,
        };
      }
    }

    if (resource.downloadUrl) {
      return {
        href: resource.downloadUrl,
        temporary: false,
      };
    }

    return null;
  }

  async function downloadResource(resource: LearningResource) {
    const resolved = await resolveResourceHref(resource);
    const href =
      resolved?.href ??
      `data:text/plain;charset=utf-8,${encodeURIComponent(
        [
          `[NTRANET 자료] ${resource.title}`,
          `파일명: ${resource.fileName}`,
          `담당자: ${resource.uploader}`,
          `폴더: ${selectedResourceFolder.subject}`,
          `설명: ${resource.description}`,
          "",
          "원본 파일은 운영 저장소 연결 후 내려받을 수 있습니다.",
        ].join("\n"),
      )}`;
    const link = document.createElement("a");
    link.href = href;
    link.download = resource.fileName;
    document.body.append(link);
    link.click();
    link.remove();

    if (resolved?.temporary) {
      window.setTimeout(() => URL.revokeObjectURL(href), 1000);
    }
  }

  async function previewResource(resource: LearningResource) {
    const resolved = await resolveResourceHref(resource);

    if (!resolved) {
      setResourceStatus(
        "이 자료는 원본 파일이 연결되지 않은 동기화 항목이라 미리보기 대신 다운로드 메타데이터를 제공합니다.",
      );
      return;
    }

    window.open(resolved.href, "_blank", "noopener,noreferrer");

    if (resolved.temporary) {
      window.setTimeout(() => URL.revokeObjectURL(resolved.href), 30_000);
    }
  }

  function resetTeacherPostDraft(type: BoardType = teacherPostDraft.type) {
    const today = dateKey(new Date());

    setTeacherPostDraft({
      type,
      title: "",
      summary: "",
      details: "",
      targetDate: today,
      targetTime: type === "과제" ? "23:59" : "09:00",
      mandatory: false,
      attachmentName: "",
    });
  }

  function publishTeacherPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!isTeacherAccount) {
      return;
    }

    const title = teacherPostDraft.title.trim();
    const summary = teacherPostDraft.summary.trim();

    if (!title || !summary) {
      setTeacherStatus("제목과 본문 요약을 입력해주세요.");
      return;
    }

    const now = new Date();
    const isAssignment = teacherPostDraft.type === "과제";
    const detailLines = teacherPostDraft.details
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    const newItem = {
      id: `teacher-post-${Date.now()}`,
      type: teacherPostDraft.type,
      title,
      author: normalizeTeacherName(user.name),
      postedAt: formatPostedAt(now),
      postedDate: dateKey(now),
      dueAt: isAssignment
        ? `${teacherPostDraft.targetDate}T${teacherPostDraft.targetTime || "23:59"}:00`
        : undefined,
      calendarDate: isAssignment ? undefined : teacherPostDraft.targetDate,
      mandatory: teacherPostDraft.mandatory,
      summary,
      details: detailLines.length ? detailLines : undefined,
      attachments: teacherPostDraft.attachmentName.trim()
        ? [teacherPostDraft.attachmentName.trim()]
        : undefined,
    } satisfies BoardItem;

    setTeacherBoardItems((items) => [newItem, ...items]);
    setTeacherStatus(`${newItem.type} "${newItem.title}"을 등록했습니다.`);
    setActiveFilter(newItem.type);
    resetTeacherPostDraft(newItem.type);
  }

  function publishTeacherEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!isTeacherAccount) {
      return;
    }

    const title = teacherEventDraft.title.trim();

    if (!title) {
      setTeacherStatus("일정 제목을 입력해주세요.");
      return;
    }

    const newEvent = {
      id: `teacher-event-${Date.now()}`,
      date: teacherEventDraft.date,
      time: teacherEventDraft.time || "종일",
      title,
      source: teacherEventDraft.source.trim() || normalizeTeacherName(user.name),
      type: teacherEventDraft.type,
    } satisfies CalendarEvent;

    setTeacherEvents((items) => [newEvent, ...items]);
    setTeacherStatus(`달력에 "${newEvent.title}" 일정을 추가했습니다.`);
    setSelectedDateKey(newEvent.date);
    setMonthCursor(new Date(`${newEvent.date}T00:00:00`));
    setTeacherEventDraft((draft) => ({
      ...draft,
      title: "",
      date: newEvent.date,
      source: normalizeTeacherName(user.name),
    }));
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
    <main className="grid-field-light min-h-screen bg-[#f4f6fa] pb-14 text-zinc-950">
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
            {visibleNavItems.map((item) => {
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
            <button
              type="button"
              onClick={() => setProfileOpen(true)}
              className="flex w-full items-center gap-3 text-left transition hover:bg-zinc-50"
            >
              <div className="brand-gradient flex h-10 w-10 items-center justify-center text-sm font-black text-zinc-950">
                {profileDraft.name.slice(0, 1)}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-bold">{profileDraft.name}</div>
                <div className="truncate text-xs text-zinc-500">
                  {profileDraft.position || "인증된 NTRANET 사용자"}
                </div>
              </div>
            </button>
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
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNoticeOpen((value) => !value)}
                  className="hidden items-center gap-2 border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-600 transition hover:border-zinc-950 hover:text-zinc-950 md:flex"
                >
                  <Bell size={15} />
                  Notice {noticeItems.length}건
                </button>
                {noticeOpen ? (
                  <div className="absolute right-0 top-12 z-40 w-[360px] border border-zinc-200 bg-white p-4 shadow-[0_24px_70px_rgba(18,22,33,0.14)]">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-black">Notice</h3>
                      <button
                        type="button"
                        onClick={() => setNoticeOpen(false)}
                        className="flex h-7 w-7 items-center justify-center border border-zinc-200"
                        aria-label="Notice 닫기"
                      >
                        <X size={14} />
                      </button>
                    </div>
                    <div className="mt-3 max-h-80 space-y-2 overflow-auto thin-scrollbar">
                      {noticeItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setNoticeOpen(false);
                            setActiveView(
                              item.label === "마감" || item.label === "일정"
                                ? "calendar"
                                : item.label === "창업" || item.label === "공모전"
                                  ? "contests"
                                  : "today",
                            );
                          }}
                          className="w-full border border-zinc-100 bg-zinc-50 p-3 text-left transition hover:border-zinc-950 hover:bg-white"
                        >
                          <div className="flex items-center gap-2">
                            <span className="bg-zinc-950 px-2 py-1 text-[10px] font-black text-white">
                              {item.label}
                            </span>
                            <span className="truncate text-xs text-zinc-500">
                              {item.meta}
                            </span>
                          </div>
                          <div className="mt-2 line-clamp-2 text-sm font-bold">
                            {item.title}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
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
            {visibleNavItems.map((item) => {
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
                        ["새 소식", `${allBoardItems.length}건`],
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
                      allBoardItems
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

        {activeView === "planner" ? (
          <section className="mx-auto w-full max-w-[1920px] px-4 py-4 md:px-8 md:py-6 2xl:px-10">
            <div className="border border-zinc-200 bg-white p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <Clock size={22} />
                    <h2 className="text-2xl font-black">플래너</h2>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-zinc-500">
                    학교 수업시간표, 1x7 주간 계획, 월간 계획을 한 곳에서
                    수정합니다.
                  </p>
                </div>
                <div className="flex gap-2 overflow-x-auto">
                  {(["class", "weekly", "monthly"] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPlannerMode(mode)}
                      className={`h-10 shrink-0 border px-4 text-xs font-black uppercase tracking-[0.12em] transition ${
                        plannerMode === mode
                          ? "border-zinc-950 bg-zinc-950 text-white"
                          : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-950"
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {plannerMode === "class" ? (
              <div className="mt-5 overflow-x-auto border border-zinc-200 bg-white p-4 thin-scrollbar">
                <div className="min-w-[980px]">
                  <div className="grid grid-cols-[120px_repeat(5,minmax(160px,1fr))] border-l border-t border-zinc-950">
                    <div className="border-b border-r border-zinc-950 bg-white p-3 text-center text-sm font-black">
                      Go getter
                      <div className="text-xs text-rose-600">(9:40~9:55)</div>
                    </div>
                    <div className="col-span-5 border-b border-r border-zinc-950 bg-white p-3 text-center text-lg font-black">
                      Go Getter
                    </div>
                    {classTimeRows.slice(1).map((timeLabel, rowIndex) => {
                      const actualRow = rowIndex + 1;
                      const cells = classSchedule.filter(
                        (cell) => cell.row === actualRow,
                      );

                      return (
                        <div
                          key={timeLabel}
                          className="contents"
                        >
                          <div className="whitespace-pre-line border-b border-r border-zinc-950 bg-[#dbe9ed] p-2 text-center text-sm font-black leading-6">
                            {timeLabel}
                          </div>
                          {cells.map((cell) => (
                            <textarea
                              key={cell.id}
                              value={cell.value}
                              onChange={(event) =>
                                updateClassCell(cell.id, event.target.value)
                              }
                              className={`min-h-[86px] resize-none border-b border-r border-zinc-950 p-3 text-center text-sm font-black leading-6 outline-none ${cell.tone}`}
                              spellCheck={false}
                            />
                          ))}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : null}

            {plannerMode === "weekly" ? (
              <div className="mt-5 grid gap-3 md:grid-cols-7">
                {weekdayLabels.map((day, index) => (
                  <div key={day} className="border border-zinc-200 bg-white p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-black">{day}</h3>
                      <span className="bg-zinc-950 px-2 py-1 text-[10px] font-black text-white">
                        WEEK
                      </span>
                    </div>
                    <textarea
                      value={weeklyPlans[index] ?? ""}
                      onChange={(event) =>
                        updateWeeklyPlan(index, event.target.value)
                      }
                      className="mt-4 min-h-40 w-full resize-none border border-zinc-200 bg-zinc-50 p-3 text-sm leading-6 outline-none focus:border-zinc-950"
                    />
                  </div>
                ))}
              </div>
            ) : null}

            {plannerMode === "monthly" ? (
              <div className="mt-5 border border-zinc-200 bg-white p-5">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="text-xl font-black">{monthLabel} 월간계획표</h3>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => moveMonth(-1)}
                      className="h-9 border border-zinc-300 px-3 text-xs font-black"
                    >
                      이전
                    </button>
                    <button
                      type="button"
                      onClick={() => moveMonth(1)}
                      className="h-9 border border-zinc-300 px-3 text-xs font-black"
                    >
                      다음
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-7 border-l border-t border-zinc-200">
                  {weekdayLabels.map((day) => (
                    <div
                      key={day}
                      className="border-b border-r border-zinc-200 bg-zinc-50 px-2 py-2 text-center text-[11px] font-black text-zinc-500"
                    >
                      {day}
                    </div>
                  ))}
                  {monthCells.map((cell) => (
                    <div
                      key={cell.key}
                      className={`min-h-32 border-b border-r border-zinc-200 p-2 ${
                        cell.inMonth ? "bg-white" : "bg-zinc-50 text-zinc-300"
                      }`}
                    >
                      <div className="text-sm font-black">{cell.day}</div>
                      <textarea
                        value={monthlyPlans[cell.key] ?? ""}
                        onChange={(event) =>
                          updateMonthlyPlan(cell.key, event.target.value)
                        }
                        className="mt-2 h-20 w-full resize-none bg-transparent text-xs leading-5 outline-none placeholder:text-zinc-300"
                        placeholder="계획"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </section>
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
                  {isTeacherAccount ? (
                    <button
                      type="button"
                      onClick={() => setActiveView("manage")}
                      className="hidden h-10 items-center gap-2 bg-zinc-950 px-3 text-xs font-black text-white transition hover:bg-zinc-800 lg:flex"
                    >
                      <Plus size={15} />
                      일정 추가
                    </button>
                  ) : null}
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

        {activeView === "learning" ? (
          <section className="mx-auto grid w-full max-w-[1920px] gap-5 px-4 py-4 md:px-8 md:py-6 lg:grid-cols-[minmax(0,1fr)_360px] 2xl:px-10">
            <div className="space-y-4">
              <div className="border border-zinc-200 bg-white p-5">
                <div className="flex items-center gap-3">
                  <BookOpen size={22} />
                  <div>
                    <h2 className="text-2xl font-black">학습과제</h2>
                    <p className="mt-1 text-sm text-zinc-500">
                      과목별 선생님이 차시별 과제와 자료를 올리는 클래스룸형
                      공간입니다.
                    </p>
                  </div>
                </div>
              </div>
              {learningCourses.map((course) => (
                <article
                  key={course.id}
                  className="overflow-hidden border border-zinc-200 bg-white"
                >
                  <div className="grid-field-dark p-5 text-white">
                    <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
                      <div>
                        <div className="brand-display text-[11px] font-black uppercase tracking-[0.22em] text-cyan-200">
                          Course Stream
                        </div>
                        <h3 className="mt-2 text-2xl font-black">
                          {course.subject}
                        </h3>
                        <p className="mt-2 text-sm leading-6 text-white/66">
                          {course.description}
                        </p>
                      </div>
                      <div className="text-sm font-bold text-white/75">
                        {course.teacher} · {course.room}
                      </div>
                    </div>
                  </div>
                  <div className="p-5">
                    <div className="space-y-3">
                      {course.sessions.map((session) => (
                        <div
                          key={session.id}
                          className="grid gap-3 border border-zinc-200 p-4 md:grid-cols-[88px_1fr]"
                        >
                          <div className="font-mono text-xs font-black text-zinc-500">
                            {session.date}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-lg font-black">
                                {session.title}
                              </h4>
                              <span
                                className={`px-2 py-1 text-[11px] font-black ${
                                  session.status === "완료"
                                    ? "bg-emerald-100 text-emerald-700"
                                    : session.status === "진행중"
                                      ? "bg-amber-100 text-amber-700"
                                      : "bg-zinc-950 text-white"
                                }`}
                              >
                                {session.status}
                              </span>
                            </div>
                            <p className="mt-2 text-sm leading-6 text-zinc-600">
                              {session.task}
                            </p>
                            {session.attachment ? (
                              <button
                                type="button"
                                className="mt-3 flex h-9 items-center gap-2 border border-zinc-300 px-3 text-xs font-black transition hover:border-zinc-950 hover:bg-zinc-950 hover:text-white"
                              >
                                <Paperclip size={14} />
                                {session.attachment}
                              </button>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <aside className="space-y-4">
              <div className="border border-zinc-200 bg-white p-5">
                <h3 className="text-xl font-black">이번 주 학습 상태</h3>
                <div className="mt-4 space-y-3">
                  {learningCourses.map((course) => (
                    <div key={course.id} className="border-b border-zinc-100 pb-3">
                      <div className="text-sm font-black">{course.subject}</div>
                      <div className="mt-1 text-xs text-zinc-500">
                        {course.teacher}
                      </div>
                      <div className="mt-2 h-2 bg-zinc-100">
                        <div
                          className="h-full bg-zinc-950"
                          style={{
                            width: `${
                              (course.sessions.filter(
                                (session) => session.status === "완료",
                              ).length /
                                Math.max(course.sessions.length, 1)) *
                              100
                            }%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          </section>
        ) : null}

        {activeView === "manage" && isTeacherAccount ? (
          <section className="mx-auto grid w-full max-w-[1920px] gap-5 px-4 py-4 md:px-8 md:py-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(380px,0.85fr)] 2xl:px-10">
            <div className="space-y-5">
              <div className="border border-zinc-200 bg-white p-5">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <Megaphone size={22} />
                      <h2 className="text-2xl font-black">교사용 운영</h2>
                    </div>
                    <p className="mt-2 text-sm leading-6 text-zinc-500">
                      공지, 과제, 실습 안내를 작성하면 학생 화면의 내 소식과
                      달력에 바로 반영됩니다.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm font-bold text-zinc-600">
                    <UserCheck size={17} />
                    {normalizeTeacherName(user.name)}
                  </div>
                </div>
                {teacherStatus ? (
                  <div className="mt-4 border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">
                    {teacherStatus}
                  </div>
                ) : null}
              </div>

              <form
                onSubmit={publishTeacherPost}
                className="border border-zinc-200 bg-white p-5"
              >
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div>
                    <h3 className="text-xl font-black">게시글 작성</h3>
                    <p className="mt-1 text-sm text-zinc-500">
                      하이클래스처럼 유형을 고르고 제목, 요약, 세부 안내를
                      순서대로 입력합니다.
                    </p>
                  </div>
                  <select
                    value={teacherPostDraft.type}
                    onChange={(event) => {
                      const type = event.target.value as BoardType;
                      setTeacherPostDraft((draft) => ({
                        ...draft,
                        type,
                        targetTime: type === "과제" ? "23:59" : draft.targetTime,
                      }));
                    }}
                    className="h-11 border border-zinc-300 bg-white px-3 text-sm font-bold outline-none focus:border-zinc-950"
                  >
                    {filterTabs
                      .filter((type): type is BoardType => type !== "전체")
                      .map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="mt-5 grid gap-3 md:grid-cols-2">
                  <label className="block md:col-span-2">
                    <span className="mb-2 block text-xs font-black text-zinc-500">
                      제목
                    </span>
                    <input
                      value={teacherPostDraft.title}
                      onChange={(event) =>
                        setTeacherPostDraft((draft) => ({
                          ...draft,
                          title: event.target.value,
                        }))
                      }
                      placeholder="예: 6월 프로젝트 발표 준비 안내"
                      className="h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-xs font-black text-zinc-500">
                      날짜
                    </span>
                    <input
                      type="date"
                      value={teacherPostDraft.targetDate}
                      onChange={(event) =>
                        setTeacherPostDraft((draft) => ({
                          ...draft,
                          targetDate: event.target.value,
                        }))
                      }
                      className="h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-xs font-black text-zinc-500">
                      {teacherPostDraft.type === "과제" ? "마감 시간" : "표시 시간"}
                    </span>
                    <input
                      type="time"
                      value={teacherPostDraft.targetTime}
                      onChange={(event) =>
                        setTeacherPostDraft((draft) => ({
                          ...draft,
                          targetTime: event.target.value,
                        }))
                      }
                      className="h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
                    />
                  </label>
                  <label className="block md:col-span-2">
                    <span className="mb-2 block text-xs font-black text-zinc-500">
                      요약
                    </span>
                    <textarea
                      value={teacherPostDraft.summary}
                      onChange={(event) =>
                        setTeacherPostDraft((draft) => ({
                          ...draft,
                          summary: event.target.value,
                        }))
                      }
                      placeholder="학생들이 목록에서 바로 이해할 수 있게 핵심 내용을 입력하세요."
                      className="min-h-24 w-full resize-none border border-zinc-300 p-3 text-sm leading-6 outline-none focus:border-zinc-950"
                    />
                  </label>
                  <label className="block md:col-span-2">
                    <span className="mb-2 block text-xs font-black text-zinc-500">
                      세부 안내
                    </span>
                    <textarea
                      value={teacherPostDraft.details}
                      onChange={(event) =>
                        setTeacherPostDraft((draft) => ({
                          ...draft,
                          details: event.target.value,
                        }))
                      }
                      placeholder="줄마다 안내 항목을 입력하면 게시글 안에 리스트로 표시됩니다."
                      className="min-h-24 w-full resize-none border border-zinc-300 p-3 text-sm leading-6 outline-none focus:border-zinc-950"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-xs font-black text-zinc-500">
                      첨부파일명
                    </span>
                    <input
                      value={teacherPostDraft.attachmentName}
                      onChange={(event) =>
                        setTeacherPostDraft((draft) => ({
                          ...draft,
                          attachmentName: event.target.value,
                        }))
                      }
                      placeholder="예: 발표_체크리스트.pdf"
                      className="h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
                    />
                  </label>
                  <label className="flex h-11 items-center gap-3 border border-zinc-200 bg-zinc-50 px-3 text-sm font-bold">
                    <input
                      type="checkbox"
                      checked={teacherPostDraft.mandatory}
                      onChange={(event) =>
                        setTeacherPostDraft((draft) => ({
                          ...draft,
                          mandatory: event.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-zinc-950"
                    />
                    필독 표시
                  </label>
                </div>

                <div className="mt-5 flex flex-col gap-2 sm:flex-row sm:justify-end">
                  <button
                    type="button"
                    onClick={() => resetTeacherPostDraft()}
                    className="h-11 border border-zinc-300 px-4 text-sm font-black transition hover:border-zinc-950"
                  >
                    초기화
                  </button>
                  <button
                    type="submit"
                    className="flex h-11 items-center justify-center gap-2 bg-zinc-950 px-5 text-sm font-black text-white transition hover:bg-zinc-800"
                  >
                    <Send size={16} />
                    게시
                  </button>
                </div>
              </form>
            </div>

            <aside className="space-y-5">
              <form
                onSubmit={publishTeacherEvent}
                className="border border-zinc-200 bg-white p-5"
              >
                <div className="flex items-center gap-2">
                  <CalendarDays size={22} />
                  <h3 className="text-xl font-black">달력 일정 추가</h3>
                </div>
                <div className="mt-5 space-y-3">
                  <label className="block">
                    <span className="mb-2 block text-xs font-black text-zinc-500">
                      일정 제목
                    </span>
                    <input
                      value={teacherEventDraft.title}
                      onChange={(event) =>
                        setTeacherEventDraft((draft) => ({
                          ...draft,
                          title: event.target.value,
                        }))
                      }
                      placeholder="예: 포트폴리오 중간 점검"
                      className="h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="mb-2 block text-xs font-black text-zinc-500">
                        날짜
                      </span>
                      <input
                        type="date"
                        value={teacherEventDraft.date}
                        onChange={(event) =>
                          setTeacherEventDraft((draft) => ({
                            ...draft,
                            date: event.target.value,
                          }))
                        }
                        className="h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
                      />
                    </label>
                    <label className="block">
                      <span className="mb-2 block text-xs font-black text-zinc-500">
                        시간
                      </span>
                      <input
                        type="time"
                        value={teacherEventDraft.time}
                        onChange={(event) =>
                          setTeacherEventDraft((draft) => ({
                            ...draft,
                            time: event.target.value,
                          }))
                        }
                        className="h-11 w-full border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={teacherEventDraft.type}
                      onChange={(event) =>
                        setTeacherEventDraft((draft) => ({
                          ...draft,
                          type: event.target.value as CalendarEvent["type"],
                        }))
                      }
                      className="h-11 border border-zinc-300 bg-white px-3 text-sm font-bold outline-none focus:border-zinc-950"
                    >
                      {(["일정", "공지", "마감"] as const).map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                    <input
                      value={teacherEventDraft.source}
                      onChange={(event) =>
                        setTeacherEventDraft((draft) => ({
                          ...draft,
                          source: event.target.value,
                        }))
                      }
                      placeholder="담당자"
                      className="h-11 border border-zinc-300 px-3 text-sm outline-none focus:border-zinc-950"
                    />
                  </div>
                  <button
                    type="submit"
                    className="flex h-11 w-full items-center justify-center gap-2 bg-zinc-950 px-4 text-sm font-black text-white transition hover:bg-zinc-800"
                  >
                    <Plus size={17} />
                    일정 추가
                  </button>
                </div>
              </form>

              <div className="border border-zinc-200 bg-white p-5">
                <h3 className="text-xl font-black">최근 교사 등록</h3>
                <div className="mt-4 space-y-3">
                  {[...teacherBoardItems.slice(0, 4), ...teacherEvents.slice(0, 4)]
                    .slice(0, 6)
                    .map((item) => {
                      const isPost = "summary" in item;

                      return (
                        <div
                          key={item.id}
                          className="border border-zinc-100 bg-zinc-50 p-3"
                        >
                          <div className="flex items-center gap-2">
                            <span className="bg-zinc-950 px-2 py-1 text-[10px] font-black text-white">
                              {isPost ? item.type : item.type}
                            </span>
                            <span className="text-xs font-semibold text-zinc-500">
                              {isPost ? item.postedAt : `${item.date} ${item.time}`}
                            </span>
                          </div>
                          <div className="mt-2 text-sm font-black">
                            {item.title}
                          </div>
                          <div className="mt-1 text-xs text-zinc-500">
                            {isPost ? item.author : item.source}
                          </div>
                        </div>
                      );
                    })}
                  {!teacherBoardItems.length && !teacherEvents.length ? (
                    <div className="border border-dashed border-zinc-200 p-4 text-sm leading-6 text-zinc-500">
                      아직 교사가 직접 등록한 공지나 일정이 없습니다.
                    </div>
                  ) : null}
                </div>
              </div>
            </aside>
          </section>
        ) : null}

        {activeView === "resources" ? (
          <section className="mx-auto grid w-full max-w-[1920px] gap-5 px-4 py-4 md:px-8 md:py-6 xl:grid-cols-[minmax(320px,0.62fr)_minmax(0,1.38fr)] 2xl:px-10">
            <aside className="space-y-4">
              <div className="border border-zinc-200 bg-white p-5">
                <div className="flex items-center gap-3">
                  <HardDrive size={22} />
                  <div>
                    <h2 className="text-2xl font-black">자료실</h2>
                    <p className="mt-1 text-sm text-zinc-500">
                      과목별 담당 선생님 폴더에 모든 형식의 파일을 보관합니다.
                    </p>
                  </div>
                </div>
                <label className="mt-5 flex h-12 items-center gap-3 border border-zinc-300 bg-white px-4">
                  <Search size={18} className="text-zinc-500" />
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="자료명, 파일명, 선생님 검색"
                    className="w-full bg-transparent text-sm outline-none"
                  />
                </label>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <div className="border border-zinc-200 bg-zinc-50 p-3">
                    <div className="text-[11px] font-black text-zinc-500">
                      전체 자료
                    </div>
                    <div className="mt-1 text-xl font-black">
                      {totalResourceCount}개
                    </div>
                  </div>
                  <div className="border border-zinc-200 bg-zinc-50 p-3">
                    <div className="text-[11px] font-black text-zinc-500">
                      직접 업로드
                    </div>
                    <div className="mt-1 text-xl font-black">
                      {uploadedResourceCount}개
                    </div>
                  </div>
                </div>
              </div>

              <div className="border border-zinc-200 bg-white">
                <div className="border-b border-zinc-200 p-4">
                  <div className="flex items-center gap-2 text-sm font-black">
                    <FolderOpen size={18} />
                    과목 폴더
                  </div>
                </div>
                <div className="divide-y divide-zinc-100">
                  {resourceFolders.map((folder) => {
                    const count = allResources.filter(
                      (resource) => resource.folderId === folder.id,
                    ).length;
                    const selected = selectedResourceFolderId === folder.id;

                    return (
                      <button
                        key={folder.id}
                        type="button"
                        onClick={() => {
                          setSelectedResourceFolderId(folder.id);
                          setResourceTypeFilter("전체 파일");
                        }}
                        className={`w-full p-4 text-left transition ${
                          selected
                            ? "bg-zinc-950 text-white"
                            : "bg-white hover:bg-zinc-50"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <span
                            className={`mt-1 h-3 w-3 shrink-0 ${folder.accent}`}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <div className="truncate text-sm font-black">
                                {folder.subject}
                              </div>
                              <span
                                className={`ml-auto shrink-0 px-2 py-0.5 text-[11px] font-black ${
                                  selected
                                    ? "bg-white text-zinc-950"
                                    : "bg-zinc-100 text-zinc-600"
                                }`}
                              >
                                {count}
                              </span>
                            </div>
                            <div
                              className={`mt-1 truncate text-xs font-semibold ${
                                selected ? "text-white/70" : "text-zinc-500"
                              }`}
                            >
                              {folder.teacher} · {folder.room}
                            </div>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </aside>

            <div className="space-y-4">
              <div className="border border-zinc-200 bg-white p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`h-3 w-3 ${selectedResourceFolder.accent}`} />
                      <span className="brand-display text-[11px] font-black uppercase tracking-[0.2em] text-zinc-500">
                        Teacher Folder
                      </span>
                    </div>
                    <h2 className="mt-2 text-2xl font-black">
                      {selectedResourceFolder.subject}
                    </h2>
                    <p className="mt-2 text-sm leading-6 text-zinc-600">
                      {selectedResourceFolder.description}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold text-zinc-600">
                      <span className="border border-zinc-200 bg-zinc-50 px-2.5 py-1">
                        담당 {selectedResourceFolder.teacher}
                      </span>
                      <span className="border border-zinc-200 bg-zinc-50 px-2.5 py-1">
                        위치 {selectedResourceFolder.room}
                      </span>
                      <span className="border border-zinc-200 bg-zinc-50 px-2.5 py-1">
                        자료 {selectedFolderResources.length}개
                      </span>
                    </div>
                  </div>

                  <div className="w-full border border-zinc-200 bg-[#fbfcfe] p-4 lg:max-w-md">
                    <div className="flex items-center gap-2 text-sm font-black">
                      <Upload size={17} />
                      이 폴더에 자료 올리기
                    </div>
                    <input
                      value={resourceUploadMemo}
                      onChange={(event) => setResourceUploadMemo(event.target.value)}
                      placeholder="업로드 메모 또는 수업 차시를 입력하세요."
                      className="mt-3 h-10 w-full border border-zinc-300 bg-white px-3 text-sm outline-none focus:border-zinc-950"
                    />
                    <label className="mt-3 flex h-11 cursor-pointer items-center justify-center gap-2 bg-zinc-950 px-4 text-sm font-black text-white transition hover:bg-zinc-800">
                      <Plus size={17} />
                      파일 선택
                      <input
                        type="file"
                        multiple
                        className="hidden"
                        onChange={handleResourceFilesChange}
                      />
                    </label>
                    <p className="mt-3 text-xs leading-5 text-zinc-500">
                      PDF, 문서, 이미지, 영상, 오디오, 압축, 코드 파일 등 모든
                      파일 형식을 받을 수 있습니다.
                    </p>
                  </div>
                </div>

                {resourceStatus ? (
                  <div className="mt-4 border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800">
                    {resourceStatus}
                  </div>
                ) : null}
              </div>

              <div className="border border-zinc-200 bg-white p-4">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex items-center gap-2 text-sm font-black">
                    <BookOpen size={17} />
                    {selectedResourceFolder.subject} 자료 목록
                  </div>
                  <div className="flex gap-2 overflow-x-auto">
                    {resourceTypeFilters.map((filter) => (
                      <button
                        key={filter}
                        type="button"
                        onClick={() => setResourceTypeFilter(filter)}
                        className={`h-9 shrink-0 border px-3 text-xs font-black transition ${
                          resourceTypeFilter === filter
                            ? "border-zinc-950 bg-zinc-950 text-white"
                            : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-950"
                        }`}
                      >
                        {filter}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="border border-zinc-200 bg-white">
                {filteredResources.length ? (
                  filteredResources.map((resource) => (
                    <article
                      key={resource.id}
                      className="grid gap-4 border-b border-zinc-100 p-5 last:border-0 xl:grid-cols-[1fr_210px]"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="flex h-9 w-9 items-center justify-center border border-zinc-200 bg-zinc-50 text-zinc-700">
                            {resourceIcon(resource.kind)}
                          </span>
                          <span className="bg-zinc-950 px-2.5 py-1 text-[11px] font-black text-white">
                            {resource.kind}
                          </span>
                          <span className="border border-zinc-200 px-2.5 py-1 text-[11px] font-black text-zinc-500">
                            {resource.extension}
                          </span>
                          <span className="text-xs font-semibold text-zinc-500">
                            {resource.sizeLabel}
                          </span>
                        </div>
                        <h3 className="mt-3 truncate text-lg font-black">
                          {resource.title}
                        </h3>
                        <p className="mt-2 text-sm leading-6 text-zinc-600">
                          {resource.description}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2 text-xs text-zinc-500">
                          <span className="font-bold">{resource.uploader}</span>
                          <span>·</span>
                          <span>{resource.uploadedAt}</span>
                          <span>·</span>
                          <span>{resource.source}</span>
                        </div>
                      </div>

                      <div className="flex flex-col justify-between gap-3 border border-zinc-200 bg-zinc-50 p-3">
                        <div className="min-w-0">
                          <div className="text-[11px] font-black text-zinc-500">
                            파일명
                          </div>
                          <div className="mt-1 truncate text-sm font-bold">
                            {resource.fileName}
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => void previewResource(resource)}
                            className="flex h-10 items-center justify-center gap-2 border border-zinc-300 bg-white text-xs font-black transition hover:border-zinc-950"
                          >
                            <Eye size={15} />
                            보기
                          </button>
                          <button
                            type="button"
                            onClick={() => void downloadResource(resource)}
                            className="flex h-10 items-center justify-center gap-2 bg-zinc-950 text-xs font-black text-white transition hover:bg-zinc-800"
                          >
                            <Download size={15} />
                            받기
                          </button>
                        </div>
                      </div>
                    </article>
                  ))
                ) : (
                  <div className="p-10 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center border border-zinc-200 bg-zinc-50 text-zinc-500">
                      <FolderOpen size={22} />
                    </div>
                    <h3 className="mt-4 text-lg font-black">
                      표시할 자료가 없습니다
                    </h3>
                    <p className="mt-2 text-sm text-zinc-500">
                      검색어나 파일 형식 필터를 바꾸거나, 이 폴더에 새 자료를
                      올려보세요.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </section>
        ) : null}

        {activeView === "masterclass" ? (
          <section className="mx-auto w-full max-w-[1920px] px-4 py-4 md:px-8 md:py-6 2xl:px-10">
            <div className="border border-zinc-200 bg-white p-5">
              <div className="flex items-center gap-3">
                <Award size={22} />
                <div>
                  <h2 className="text-2xl font-black">Masterclass</h2>
                  <p className="mt-1 text-sm leading-6 text-zinc-500">
                    앞으로 오실 연사님 카드뉴스와 세션 정보를 올릴 공간입니다.
                    디자인 파일이 들어오면 같은 카드 슬롯에 바로 배치할 수
                    있습니다.
                  </p>
                </div>
              </div>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-3">
              {masterclassCards.map((card) => (
                <article
                  key={card.id}
                  className="overflow-hidden border border-zinc-200 bg-white"
                >
                  <div className="grid-field-dark flex aspect-[4/5] items-center justify-center p-6 text-center text-white">
                    <div>
                      <div className="brand-gradient mx-auto mb-5 h-1.5 w-16" />
                      <div className="brand-display text-[11px] font-black uppercase tracking-[0.24em] text-cyan-200">
                        Card News Slot
                      </div>
                      <h3 className="mt-4 text-3xl font-black">{card.title}</h3>
                      <p className="mt-4 text-sm leading-6 text-white/62">
                        카드뉴스 이미지 업로드 예정
                      </p>
                    </div>
                  </div>
                  <div className="p-5">
                    <div className="text-xl font-black">{card.speaker}</div>
                    <div className="mt-2 text-sm font-semibold text-zinc-500">
                      {card.date}
                    </div>
                    <p className="mt-4 text-sm leading-6 text-zinc-600">
                      {card.theme}
                    </p>
                    <div className="mt-4 inline-flex bg-zinc-950 px-2.5 py-1 text-xs font-black text-white">
                      {card.status}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {activeView === "contests" ? (
          <section className="mx-auto grid w-full max-w-[1920px] gap-5 px-4 py-4 md:px-8 md:py-6 lg:grid-cols-[minmax(0,1.25fr)_360px] 2xl:px-10">
            <div className="space-y-4">
              <div className="border border-zinc-200 bg-white p-5">
                <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                  <div className="flex items-center gap-3">
                    <Trophy size={22} />
                    <div>
                      <h2 className="text-2xl font-black">대회·공모전</h2>
                      <p className="mt-1 text-sm leading-6 text-zinc-500">
                        창업, 스타트업, AI/SW, 올림피아드 중심으로 NCS 학생에게
                        맞는 기회를 매일 추천하는 피드입니다.
                      </p>
                    </div>
                  </div>
                  <div className="border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs font-black text-zinc-600">
                    오늘 자동 추천 · {new Intl.DateTimeFormat("ko-KR").format(now)}
                  </div>
                </div>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {contestOpportunities.map((contest) => (
                  <article
                    key={contest.id}
                    className="border border-zinc-200 bg-white p-5 transition hover:border-zinc-950"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="bg-zinc-950 px-2.5 py-1 text-[11px] font-black text-white">
                        {contest.category}
                      </span>
                      <span className="border border-zinc-200 px-2.5 py-1 text-[11px] font-black text-zinc-500">
                        {contest.source}
                      </span>
                      <span className="ml-auto text-xs font-bold text-zinc-500">
                        {contest.deadline}
                      </span>
                    </div>
                    <h3 className="mt-4 text-xl font-black leading-snug">
                      {contest.title}
                    </h3>
                    <div className="mt-2 text-sm font-semibold text-zinc-500">
                      {contest.organizer}
                    </div>
                    <p className="mt-4 text-sm leading-6 text-zinc-600">
                      {contest.summary}
                    </p>
                    <div className="mt-4 text-xs font-bold text-zinc-500">
                      대상 · {contest.audience}
                    </div>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {contest.tags.map((tag) => (
                        <span
                          key={tag}
                          className="border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-bold text-zinc-600"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </article>
                ))}
              </div>
            </div>
            <aside className="space-y-4">
              <div className="border border-zinc-200 bg-white p-5">
                <h3 className="text-xl font-black">추천 기준</h3>
                <div className="mt-4 space-y-3 text-sm leading-6 text-zinc-600">
                  <div className="border-l-2 border-zinc-950 pl-3">
                    학생 또는 전체 대상
                  </div>
                  <div className="border-l-2 border-zinc-950 pl-3">
                    창업, 스타트업, Deep-Tech, AI/SW, 올림피아드
                  </div>
                  <div className="border-l-2 border-zinc-950 pl-3">
                    팀 참가 가능성과 포트폴리오 활용도 우선
                  </div>
                </div>
              </div>
              <div className="border border-zinc-200 bg-white p-5">
                <h3 className="text-xl font-black">자동화 구조</h3>
                <p className="mt-3 text-sm leading-6 text-zinc-500">
                  매일 서버 작업에서 외부 기회를 수집하고, 키워드와 대상 조건으로
                  필터링한 뒤 이 카드 피드에 반영하는 구조로 확장합니다.
                </p>
              </div>
            </aside>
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
                      author: feedbackAnonymous ? "익명" : profileDraft.name,
                      anonymous: feedbackAnonymous,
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
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {[
                    { label: "익명", value: true },
                    { label: "실명", value: false },
                  ].map((option) => (
                    <button
                      key={option.label}
                      type="button"
                      onClick={() => setFeedbackAnonymous(option.value)}
                      className={`h-10 border text-xs font-black transition ${
                        feedbackAnonymous === option.value
                          ? "border-zinc-950 bg-zinc-950 text-white"
                          : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-950"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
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
                        {(item.author ?? "익명")} · {item.createdAt}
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

        {profileOpen ? (
          <ProfileModal
            draft={profileDraft}
            onChange={setProfileDraft}
            onClose={() => setProfileOpen(false)}
          />
        ) : null}

        <footer className="fixed bottom-0 left-0 right-0 z-30 border-t border-zinc-200 bg-white/95 px-4 py-3 text-xs text-zinc-500 backdrop-blur md:px-8 xl:left-72">
          <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
            <div className="font-semibold">@NC SCHOOL INTERNAL</div>
            <div>Next Challenge School operational intranet. Indexing disabled.</div>
          </div>
        </footer>
      </div>
    </main>
  );
}
