export type ContestOpportunity = {
  id: string;
  title: string;
  organizer: string;
  source: "Wethus" | "Contest Korea" | "NTRANET";
  deadline: string;
  category: string;
  audience: string;
  tags: string[];
  summary: string;
  url: string;
  dDay: string;
  collectedAt: string;
};

type ContestCandidate = Omit<ContestOpportunity, "dDay" | "collectedAt">;

const fallbackCandidates: ContestCandidate[] = [
  {
    id: "startup-league",
    title: "청소년 스타트업 아이디어 챌린지",
    organizer: "NCS 자동 추천",
    source: "Wethus",
    deadline: "2026-06-21",
    category: "창업",
    audience: "중고등학생 / 예비창업팀",
    tags: ["스타트업", "팀빌딩", "프로토타입"],
    summary: "학생 창업팀이 아이디어 검증과 초기 MVP를 제출하는 형태에 적합합니다.",
    url: "https://www.wethus.co.kr/opportunities.html",
  },
  {
    id: "ai-olympiad",
    title: "AI·SW 융합 올림피아드 후보",
    organizer: "NCS 자동 추천",
    source: "Contest Korea",
    deadline: "2026-07-05",
    category: "AI/SW",
    audience: "학생 / 팀 참가",
    tags: ["AI", "SW", "알고리즘"],
    summary: "AI, 데이터, 알고리즘 계열 학생에게 맞는 대회 후보입니다.",
    url: "https://www.contestkorea.com/",
  },
  {
    id: "deeptech-plan",
    title: "기술창업 사업계획서 공모전",
    organizer: "NCS 자동 추천",
    source: "Contest Korea",
    deadline: "2026-06-30",
    category: "기술",
    audience: "청소년 / 대학생 / 일반",
    tags: ["Deep-Tech", "기획서", "시장검증"],
    summary: "프로젝트 수업 결과물을 포트폴리오로 확장하기 좋은 공모전입니다.",
    url: "https://www.contestkorea.com/",
  },
];

const keywordRules = [
  { keyword: "창업", category: "창업", tags: ["스타트업", "창업", "시장검증"] },
  { keyword: "스타트업", category: "창업", tags: ["스타트업", "팀빌딩", "MVP"] },
  { keyword: "AI", category: "AI/SW", tags: ["AI", "데이터", "알고리즘"] },
  { keyword: "SW", category: "AI/SW", tags: ["SW", "알고리즘", "개발"] },
  { keyword: "올림피아드", category: "AI/SW", tags: ["올림피아드", "문제해결", "학생"] },
  { keyword: "기술", category: "기술", tags: ["Deep-Tech", "기술", "기획서"] },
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

function inferCandidate(title: string, source: ContestCandidate["source"], index: number): ContestCandidate | null {
  const normalizedTitle = title.replace(/\s+/g, " ").trim();
  const rule = keywordRules.find((item) => normalizedTitle.includes(item.keyword));

  if (!rule || normalizedTitle.length < 8 || normalizedTitle.length > 80) {
    return null;
  }

  return {
    id: `${source.toLowerCase().replace(/\s+/g, "-")}-${index}`,
    title: normalizedTitle,
    organizer: "외부 자동 수집",
    source,
    deadline: "2026-07-31",
    category: rule.category,
    audience: "학생 또는 전체 대상",
    tags: rule.tags,
    summary: "자동 수집 후보입니다. 담당자가 마감일과 참가 조건을 확인한 뒤 확정 공지로 전환합니다.",
    url: source === "Wethus" ? "https://www.wethus.co.kr/opportunities.html" : "https://www.contestkorea.com/",
  };
}

function extractTitles(html: string) {
  const pattern = /<(?:h1|h2|h3|h4|strong|a)[^>]*>([\s\S]*?)<\/(?:h1|h2|h3|h4|strong|a)>/gi;
  const titles: string[] = [];
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(html))) {
    const title = match[1]
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .trim();

    if (title) {
      titles.push(title);
    }
  }

  return titles;
}

async function fetchCandidatesFrom(url: string, source: ContestCandidate["source"]) {
  const response = await fetch(url, {
    headers: {
      "User-Agent": "NTRANET contest recommender/1.0",
    },
    next: { revalidate: 3600 },
  });

  if (!response.ok) {
    throw new Error(`${source} responded ${response.status}`);
  }

  const html = await response.text();
  return extractTitles(html)
    .map((title, index) => inferCandidate(title, source, index))
    .filter((item): item is ContestCandidate => Boolean(item))
    .slice(0, 5);
}

export function fallbackContestOpportunities(now = new Date()) {
  const collectedAt = now.toISOString();
  return fallbackCandidates.map((item) => normalize(item, collectedAt));
}

export async function refreshContestOpportunities() {
  const collectedAt = new Date().toISOString();
  const candidates: ContestCandidate[] = [];

  try {
    const [wethus, contestKorea] = await Promise.allSettled([
      fetchCandidatesFrom("https://www.wethus.co.kr/opportunities.html", "Wethus"),
      fetchCandidatesFrom("https://www.contestkorea.com/", "Contest Korea"),
    ]);

    for (const result of [wethus, contestKorea]) {
      if (result.status === "fulfilled") {
        candidates.push(...result.value);
      }
    }
  } catch {
    // The caller falls back below.
  }

  const items = (candidates.length ? candidates : fallbackCandidates)
    .slice(0, 8)
    .map((item) => normalize(item, collectedAt));

  globalThis.__ntranetContestCache = {
    items,
    updatedAt: collectedAt,
  };

  return items;
}

export function getCachedContestOpportunities() {
  return globalThis.__ntranetContestCache?.items ?? fallbackContestOpportunities();
}
