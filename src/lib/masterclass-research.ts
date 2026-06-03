export type MasterclassSpeakerResearch = {
  sessionId: string;
  updatedAt: string;
  status: "verified" | "source-limited";
  summary: string;
  verifiedFacts: string[];
  sourceLinks: {
    label: string;
    url: string;
    kind: "official" | "news" | "profile";
  }[];
  socialLinks: {
    label: string;
    url: string;
  }[];
  reliabilityNote: string;
};

export const masterclassSpeakerResearch: Record<string, MasterclassSpeakerResearch> = {
  "song-yuri-intel": {
    sessionId: "song-yuri-intel",
    updatedAt: "2026-06-03",
    status: "source-limited",
    summary:
      "공식 NCS 포스터와 공지 기준으로 인텔 코리아 부사장, 고려대학교 MBA, 반도체·센서 연구 공학사, 삼성전자 전략기획 및 주요 기업 AI·클라우드 5G 협업 경험이 확인됩니다.",
    verifiedFacts: [
      "NCS 공식 카드뉴스는 송유리 연사를 인텔 코리아 부사장으로 소개합니다.",
      "포스터에는 삼성전자 신사업그룹 전략기획팀 디렉터와 삼성디스플레이 기술기획팀 시니어 매니저 이력이 함께 기재되어 있습니다.",
      "외부 검색 결과가 제한적이므로 프로필 세부 내용은 공식 포스터와 NCS 공지를 1차 출처로 표시합니다.",
    ],
    sourceLinks: [
      {
        label: "NCS 공식 공지",
        url: "https://www.ncschool.ai/media/?q=YToyOntzOjQ6InBhZ2UiO2k6MTtzOjEyOiJrZXl3b3JkX3R5cGUiO3M6MzoiYWxsIjt9&bmode=view&idx=171569140&t=board",
        kind: "official",
      },
    ],
    socialLinks: [],
    reliabilityNote:
      "공식 포스터와 학교 공지를 기준으로 표시합니다. LinkedIn 등 개인 소셜 프로필은 동일 인물 검증 전까지 자동 노출하지 않습니다.",
  },
  "byeon-juyoung-igc": {
    sessionId: "byeon-juyoung-igc",
    updatedAt: "2026-06-03",
    status: "verified",
    summary:
      "변주영 연사는 인천글로벌캠퍼스운영재단 대표이사로, 글로벌 대학 진학과 국내 해외교육 시스템을 다룬 NCS Master Class 연사입니다.",
    verifiedFacts: [
      "NCS 공식 공지는 글로벌 대학 진학과 국내 해외교육 시스템을 주제로 등록되어 있습니다.",
      "언론 보도와 IGC 관련 공개 자료에서 인천글로벌캠퍼스운영재단 대표이사 직함이 반복 확인됩니다.",
    ],
    sourceLinks: [
      {
        label: "NCS 공식 공지",
        url: "https://www.ncschool.ai/media/?q=YToyOntzOjQ6InBhZ2UiO2k6MTtzOjEyOiJrZXl3b3JkX3R5cGUiO3M6MzoiYWxsIjt9&bmode=view&idx=170649664&t=board",
        kind: "official",
      },
      {
        label: "IGC 공식 사이트",
        url: "https://www.igc.or.kr/ko/index.do",
        kind: "official",
      },
    ],
    socialLinks: [],
    reliabilityNote:
      "학교 공식 공지와 IGC 공식 사이트를 우선 출처로 두고, 언론 기사는 보조 확인 자료로만 취급합니다.",
  },
  "yoo-hee-dong-climate": {
    sessionId: "yoo-hee-dong-climate",
    updatedAt: "2026-06-03",
    status: "source-limited",
    summary:
      "NCS 공식 공지 기준으로 기후위기와 과학·정책 관점을 다룬 Master Class입니다. 연사 직함은 포스터와 학교 공지 기준으로 표시합니다.",
    verifiedFacts: [
      "NCS 공식 공지에서 기후위기 시대에 알아야 할 사실들을 주제로 소개됩니다.",
      "외부 자료는 동일 인물 여부가 확인된 공식 기관 자료를 우선 연결해야 합니다.",
    ],
    sourceLinks: [
      {
        label: "NCS 공식 공지",
        url: "https://www.ncschool.ai/media/?q=YToyOntzOjQ6InBhZ2UiO2k6MTtzOjEyOiJrZXl3b3JkX3R5cGUiO3M6MzoiYWxsIjt9&bmode=view&idx=170281112&t=board",
        kind: "official",
      },
    ],
    socialLinks: [],
    reliabilityNote:
      "현재 연결된 1차 출처는 NCS 공식 공지입니다. 자동화가 외부 프로필을 찾으면 동일 인물 검증 후 추가합니다.",
  },
  "geneva-stein-thinking": {
    sessionId: "geneva-stein-thinking",
    updatedAt: "2026-06-03",
    status: "source-limited",
    summary:
      "NCS 공식 공지 기준으로 Minerva University 교수 Geneva Stein의 사고 구조화 Master Class입니다.",
    verifiedFacts: [
      "NCS 공식 공지가 주제와 연사 정보를 제공합니다.",
      "영문 프로필은 학교 또는 대학 공식 출처가 확인되면 별도 프로필 링크로 연결합니다.",
    ],
    sourceLinks: [
      {
        label: "NCS 공식 공지",
        url: "https://www.ncschool.ai/Media/?bmode=view&idx=168492508",
        kind: "official",
      },
    ],
    socialLinks: [],
    reliabilityNote:
      "공식 학교 공지 기반입니다. 자동화는 대학 공식 페이지와 공개 강연 자료를 우선 탐색하도록 설계합니다.",
  },
  "jonathan-powers-context": {
    sessionId: "jonathan-powers-context",
    updatedAt: "2026-06-03",
    status: "source-limited",
    summary:
      "NCS 공식 공지 기준으로 Minerva University 교수 Jonathan Powers의 맥락 기반 커뮤니케이션 Master Class입니다.",
    verifiedFacts: [
      "NCS 공식 공지에서 강연 제목과 일정을 확인할 수 있습니다.",
      "외부 프로필은 동일 인물 확인 전까지 자동 노출하지 않습니다.",
    ],
    sourceLinks: [
      {
        label: "NCS 공식 공지",
        url: "https://www.ncschool.ai/Media/?bmode=view&idx=167531140",
        kind: "official",
      },
    ],
    socialLinks: [],
    reliabilityNote:
      "학교 공식 공지 기반입니다. 동일 인물 검증이 끝난 공식 대학/개인 프로필만 추가하는 구조입니다.",
  },
};

export function getMasterclassSpeakerResearch(sessionId: string) {
  return masterclassSpeakerResearch[sessionId] ?? null;
}
