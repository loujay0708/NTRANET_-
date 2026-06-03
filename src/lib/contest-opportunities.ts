export type ContestOpportunity = {
  id: string;
  title: string;
  organizer: string;
  source: "Contest Korea" | "NTRANET";
  deadline: string;
  category: string;
  audience: string;
  tags: string[];
  summary: string;
  url: string;
  posterUrl?: string;
  dDay: string;
  collectedAt: string;
};

type ContestCandidate = Omit<ContestOpportunity, "dDay" | "collectedAt">;

const fallbackCandidates: ContestCandidate[] = [
  {
    id: "busan-startup-idea",
    title: "제12회 부산 창업 아이디어 경진대회 참가자 모집",
    organizer: "부산광역시 / 부산기술창업투자원",
    source: "Contest Korea",
    deadline: "2026-06-07",
    category: "창업",
    audience: "전국 17~39세 고등학생 및 대학(원)생, 2~6명 팀",
    tags: ["창업아이디어", "고등학생", "팀참가", "멘토링"],
    summary: "기술 기반 창업 아이디어를 팀 단위로 고도화하는 경진대회입니다.",
    url: "https://www.contestkorea.com/sub/view.php?Txt_bcode=031410001&Txt_gbn=1&str_no=202605130071",
    posterUrl: "/contests/busan-startup-idea.png",
  },
  {
    id: "incheon-publicdata-ai",
    title: "2026년 인천광역시 공공데이터·AI 활용 창업경진대회",
    organizer: "인천광역시 외 / 인천광역시",
    source: "Contest Korea",
    deadline: "2026-06-12",
    category: "공공데이터·AI",
    audience: "대한민국 국민 누구나, 개인 또는 팀",
    tags: ["공공데이터", "AI", "창업경진대회", "중고등학생 가능"],
    summary: "공공데이터와 AI를 활용한 아이디어 기획 또는 제품·서비스 개발 부문입니다.",
    url: "https://www.contestkorea.com/sub/view.php?Txt_bcode=031410001&Txt_gbn=1&str_no=202604230046",
    posterUrl: "/contests/incheon-publicdata-ai.png",
  },
  {
    id: "ai-creative-2026",
    title: "2026 전국민 인공지능(AI) 창작 경진대회",
    organizer: "국립광주과학관",
    source: "Contest Korea",
    deadline: "2026-06-30",
    category: "AI 창작",
    audience: "11세 이상 대한민국 국민 누구나, 음악분야 중고등부 14~19세",
    tags: ["AI", "창작", "중고등부", "포트폴리오"],
    summary: "인공지능 창작도구로 미술 또는 음악 작품을 제출하는 공모전입니다.",
    url: "https://www.contestkorea.com/sub/view.php?Txt_bcode=030310001&int_gbn=1&str_no=202603230018",
    posterUrl: "/contests/ai-creative-2026.png",
  },
  {
    id: "ai-xr-service-2026",
    title: "2026년 AI가상융합 서비스 개발자 경진대회",
    organizer: "과학기술정보통신부 / 정보통신산업진흥원, 한국전파진흥협회",
    source: "Contest Korea",
    deadline: "2026-06-26",
    category: "AI·XR",
    audience: "AI·가상융합 서비스 개발에 관심 있는 누구나, 19세 미만 학생 부문 포함",
    tags: ["AI", "XR", "서비스개발", "학생가능"],
    summary: "AI와 가상융합(XR)을 결합한 서비스·콘텐츠 개발 경진대회입니다.",
    url: "https://www.contestkorea.com/sub/view.php?Txt_bcode=031410001&Txt_gbn=1&str_no=202605130067",
    posterUrl: "/contests/ai-xr-service-2026.png",
  },
  {
    id: "koai-2026",
    title: "한국인공지능올림피아드(KOAI) 2026",
    organizer: "한국정보기술진흥원",
    source: "Contest Korea",
    deadline: "2026-06-07",
    category: "AI/SW",
    audience: "중학생, 고등학생",
    tags: ["AI", "올림피아드", "중학생", "고등학생"],
    summary: "AI/SW 관심 학생에게 맞는 기술 역량 대회입니다.",
    url: "https://www.contestkorea.com/sub/view.php?Txt_bcode=030310001&int_gbn=1&str_no=202605020002",
    posterUrl: "/contests/koai-2026.png",
  },
  {
    id: "weather-bigdata-ai-2026",
    title: "2026 날씨 빅데이터·AI 활용 창업경진대회",
    organizer: "기상청",
    source: "Contest Korea",
    deadline: "2026-05-31",
    category: "공공데이터·AI",
    audience: "고등학생, 대학생, 대학원생, 일반인",
    tags: ["날씨데이터", "AI", "창업경진대회", "고등학생 가능"],
    summary: "기상 데이터와 AI를 활용해 서비스 아이디어를 검증하는 대회입니다.",
    url: "https://contestkorea.com/sub/view.php?Txt_bcode=030310001&Txt_gbn=1&str_no=202604240042",
    posterUrl: "/contests/weather-bigdata-ai-2026.jpg",
  },
  {
    id: "engineering-2026",
    title: "2026 엔지니어링 경진대회",
    organizer: "한국엔지니어링협회 등",
    source: "Contest Korea",
    deadline: "2026-06-30",
    category: "공학·IT",
    audience: "중학생, 고등학생, 대학생, 대학원생",
    tags: ["엔지니어링", "기술기획", "중학생", "고등학생"],
    summary: "공학적 문제 해결과 기술 제안을 다루는 경진대회입니다.",
    url: "https://www.contestkorea.com/sub/view.php?Txt_bcode=030310001&Txt_gbn=1&str_no=202603030036",
    posterUrl: "/contests/engineering-2026.jpg",
  },
  {
    id: "highschool-ai-sw-2026",
    title: "2026년 고교 AI·SW 챌린지 대회",
    organizer: "AI·SW 교육 주관기관",
    source: "Contest Korea",
    deadline: "2026-06-30",
    category: "AI/SW",
    audience: "고등학생",
    tags: ["AI", "SW", "고등학생", "챌린지"],
    summary: "고등학생 대상 AI·SW 챌린지로, 알고리즘과 문제 해결 경험을 남기기 좋습니다.",
    url: "https://www.contestkorea.com/sub/view.php?Txt_aarea=&Txt_area=&Txt_code1=&Txt_key=all&Txt_sGn=21&Txt_sortkey=a.int_sort&Txt_sortword=desc&Txt_word=&Txt_year=2026&displayrow=20&int_gbn=1&str_no=202605140064",
    posterUrl: "/contests/highschool-ai-sw-2026.jpg",
  },
  {
    id: "tourism-souvenir-2026",
    title: "2026 대한민국 관광공모전 기념품 부문",
    organizer: "문화체육관광부 / 한국관광공사",
    source: "Contest Korea",
    deadline: "2026-05-28",
    category: "창업·상품",
    audience: "누구나, 중학생, 고등학생 포함",
    tags: ["상품기획", "창업", "디자인", "고등학생 가능"],
    summary: "관광 기념품 아이디어와 실물 상품성을 평가하는 공모전입니다.",
    url: "https://www.contestkorea.com/sub/view.php?Txt_bcode=031410001&Txt_gbn=1&str_no=202605070001",
    posterUrl: "/contests/tourism-souvenir-2026.jpeg",
  },
];

declare global {
  var __ntranetContestCache:
    | {
        items: ContestOpportunity[];
        updatedAt: string;
      }
    | undefined;
}

function computeDDay(deadline: string, now = new Date()) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${deadline}T00:00:00+09:00`);
  const diff = Math.ceil((target.getTime() - today.getTime()) / 86400000);

  if (diff === 0) return "D-DAY";
  return diff > 0 ? `D-${diff}` : `D+${Math.abs(diff)}`;
}

function normalize(candidate: ContestCandidate, collectedAt: string): ContestOpportunity {
  return {
    ...candidate,
    dDay: computeDDay(candidate.deadline),
    collectedAt,
  };
}

export function fallbackContestOpportunities(now = new Date()) {
  const collectedAt = now.toISOString();
  return fallbackCandidates.map((item) => normalize(item, collectedAt));
}

export async function refreshContestOpportunities() {
  const collectedAt = new Date().toISOString();
  const items = fallbackCandidates.map((item) => normalize(item, collectedAt));

  globalThis.__ntranetContestCache = {
    items,
    updatedAt: collectedAt,
  };

  return items;
}

export function getCachedContestOpportunities() {
  return globalThis.__ntranetContestCache?.items ?? fallbackContestOpportunities();
}
