# NTRANET Development Status

작성일: 2026-06-04  
공유 범위: NTRANET 개발/운영 참여자 내부 공유용  
현재 버전: `1.0.1`  
운영 URL: https://ntranet.vercel.app  
Git branch: `codex/ntranet-initial-build`  
최근 확인 커밋: `1aebdc2 Fix wolf embedded texture rendering`

## 요약

NTRANET은 Next Challenge School 내부용 인트라넷/워크스페이스입니다. 현재는 공지, 과제, 일정, 자료실, 프로젝트, Masterclass, 대회/공모전, 구성원 기능을 한 화면 체계 안에서 사용할 수 있게 구성되어 있습니다.

일반 인트라넷과 대외비 아카이브는 UI와 접근 흐름을 분리했습니다. 아카이브는 직접 URL 접근을 차단하고, 로그인 세션, 아카이브 gate, 접근등급, 승인 흐름, 감사 로그를 기준으로 접근하도록 구현되어 있습니다.

이 문서에는 비밀번호, API 키, 대외비 원문, 실제 운영 secret은 포함하지 않습니다.

## 현재 완료된 주요 기능

### 인트라넷 기본 화면

- 학생/교사/관리자 역할 기반 화면 분리
- 공식 NCS CI 기반 로고, 그리드, cyan-magenta gradient 스타일 적용
- 홈 화면에서 공지, 과제, 마감, 시스템 상태 확인
- 반응형 UI 적용
- 모바일 전용 계층형 화면 구조 일부 적용
- 하단 `@NC SCHOOL INTERNAL` 고정 표기, 모바일에서는 비노출 처리

### 로그인 및 접근

- 등록 계정 기반 로그인
- Google OAuth 로그인 구조 구현
- 학생/교사 audience 분리
- admin 계정은 별도 관리자 콘솔로 진입
- `/archive`, `/archive/*` 직접 접근 시 gate 없는 사용자는 로그인으로 되돌림
- 회원가입 시 대표 이메일 확인 체크 흐름 포함

### 과제/플래너/달력

- 과제 탭에 과목/교사 기반 폴더 구조 적용
- 과제 카드에 마감일과 D-day 흐름 적용
- class/weekly/monthly 플래너 구조 구현
- class 플래너는 엑셀형 셀 편집, 병합, 선택 UX 방향으로 구현
- 달력은 월 이동, 오늘 날짜 표시, 내부행사/외부행사/Masterclass/마감/수업 색상 구분 기준 적용

### 프로젝트

- 프로젝트 화면은 6개 상위 카테고리 중심으로 재구성
- 스타트업 팀프로젝트, 스타트업 개인프로젝트, 학술연구는 프로젝트 카드/진행도/팀원/링크 중심 구조
- Masterclass 저장소, 현장체험학습 포트폴리오, 개인 성장 기록은 글쓰기/투고형 저장소 방향으로 구성
- 교사 계정에서는 공개 프로젝트를 확인할 수 있는 방향으로 설계

### 자료실

- 과목/교사별 자료 폴더 구조 적용
- 학생 화면에서는 업로드/권한 관리 버튼이 보이지 않도록 분리
- 교사 화면에서는 자료 등록과 공지/일정/과제 작성 흐름을 운영 콘솔처럼 사용할 수 있게 구성

### Masterclass

- 공식 포스터 기반 카드뉴스형 UI 적용
- 대표 포스터, 연사, 일시, 장소, 후기/정리 작성 UI 구현
- 불명확한 연사 정보/링크는 지정 권한자만 수정하도록 설계
- 안가범에게 Masterclass 정보 수정 권한을 부여하는 구조 반영

### 대회/공모전

- 중·고등학생 참여 가능성이 있는 창업, AI/SW, 올림피아드, 공모전 중심 데이터 구성
- 대학생 전용 대상은 제외하는 기준 적용
- 포스터 카드, D-day, 대상자, 태그, 공식 링크 표시
- 카드 클릭 시 전체 포스터와 세부 정보를 볼 수 있는 상세 구조 적용
- `/api/contests/refresh`와 Vercel Cron 구조 구현

### 구성원/프로필

- 학생/교사 명단 분리
- 학생 명단 가나다순 정렬 방향 반영
- 교사 명단은 추가/삭제가 쉬운 registry 구조로 관리
- 프로필 화면에서 기본 정보, 소속, 역할, 프로필 사진 업로드/드래그앤드롭 방향 구현

## 아카이브

### 접근 구조

- 일반 인트라넷과 아카이브 UI를 분리
- 아카이브 직접 URL 접근 차단
- 이스터에그 진입 후 암호 gate 통과 방식
- 아카이브 암호는 한글/영문 자판 입력 변형을 모두 처리하도록 구성
- 대표/admin은 별도 흐름으로 아카이브 접근 가능
- admin에서 archive로 들어간 경우 다시 admin console로 돌아갈 수 있음

### 문서/편집 구조

- Google Docs 원문 구조를 읽기 위한 API/export fallback 구현
- Google Docs iframe fallback 허용
- CSP에 Google Docs/Drive/Accounts frame 허용 반영
- TipTap 기반 리치 편집 구조 적용
- 볼드/이탤릭/밑줄/제목/정렬/리스트/표/색상 등 문서 편집 기능 지원
- 문서 버전 기록, 수정 기록, 복구 흐름 구현
- 삭제 버튼과 새 문서 흐름 포함

### 감사/보안

- 아카이브 접근/수정/승인 요청 감사 로그 저장
- IP, user-agent, 위치 정보, timestamp 기록
- MapLibre 기반 접속자 위치 지도 구현
- 활성 사용자 표시 및 사람별 중복 정리
- 좌표 없는 접속은 허위 marker를 만들지 않고 별도 처리

## 관리자 콘솔

admin 콘솔은 다음 탭이 일관되게 유지되도록 구성했습니다.

- `Console`
- `Archive`
- `Audit`
- `Access`
- `System`

주요 기능:

- 대표 운영 콘솔
- 사용자 접근권한 관리
- 학생/교사 접근 이메일 및 보안등급 분리
- 교사 기본 아카이브 등급 `L0`
- 감사 로그 확인
- 접속자 위치 지도
- 시스템 상태 확인
- admin 화면에서 일반 인트라넷으로 돌아가는 경로 제거

## 3D Wolf Assistant

홈 화면 시스템 상태 영역 아래에 3D 늑대 모델을 적용했습니다.

현재 반영 내용:

- GLB 내장 원본 텍스처 사용
- 외부 PNG 강제 덮어쓰기 제거
- 다른 PC에서도 같은 텍스처가 보이도록 캐시 키 갱신
- 조명/톤매핑 수정으로 털, 얼굴, 다리 명암이 구분되도록 개선
- walk animation loop 적용
- 클릭 시 Wolf Assistant 챗봇 UI 표시/숨김
- local LLM 기반 답변 provider 구조 구현
- 사이트 데이터 기반 답변 layer 설계 및 일부 적용

최근 검증:

- 로컬 브라우저 자동화로 늑대 렌더 확인
- 평균 밝기와 회색 털 픽셀 비율 확인
- 검은 실루엣 문제가 아니라 원본 털 텍스처가 보이는 상태 확인

## 운영/배포

현재 운영은 Vercel 기준입니다.

- 운영 URL: https://ntranet.vercel.app
- GitHub repository: `Cozystone/NTRANET`
- Production deploy 완료
- Git branch: `codex/ntranet-initial-build`

주요 명령:

```powershell
npm run dev -- -p 3456
npm run lint
npm run build
npm run test:e2e
npm run smoke:prod
npm run readiness:prod
npm run ops:check
```

최근 검증 결과:

- `npm run lint`: 통과
- `npm run build`: 통과
- `npm run smoke:prod`: 10/10 통과
- `npm run readiness:prod`: critical issue 0개

## 서버 이전 및 로컬 아카이브 분리

서버 PC 이전과 로컬 아카이브 분리 가능성은 별도 문서로 정리했습니다.

- 참고 문서: `docs/server-migration-and-local-archive.md`

결론:

- 서비스 전체를 다른 서버 PC로 이전 가능
- Vercel 운영을 유지하고 운영 PC만 교체하는 방식이 가장 안정적
- 아카이브만 대표 PC 로컬 서버에 두고 이스터에그/API로 연결하는 것도 가능
- 단, Vercel에서 로컬 PC의 `localhost`로 직접 접속할 수는 없으므로 Cloudflare Tunnel, Tailscale/WireGuard, 또는 broker 계층이 필요
- 이스터에그는 보안 경계가 아니라 진입 UX로만 취급해야 함

## 민감 정보 관리 원칙

다음 정보는 repository, 문서, 채팅에 직접 공유하지 않습니다.

- admin password
- Google OAuth secret
- Anthropic/OpenAI/local provider API key
- Vercel/Cloudflare token
- `NTRANET_SESSION_SECRET`
- `NTRANET_VAULT_KEY`
- `NTRANET_ARCHIVE_PASSPHRASE`
- 대외비 문서 원문
- 실제 사용자 접근키

환경값은 `.env.local`, Vercel env, Cloudflare secret, 별도 보안 채널에서만 관리합니다.

## 남은 확인 항목

아래 항목은 코드 구조가 준비되어 있지만 실제 운영 계정/환경에서 한 번 더 확인해야 합니다.

- Google OAuth 실제 계정 로그인 QA
- Google Docs iframe 편집 권한 확인
- Google Docs API/service account 권한 확인
- Vercel Cron 실제 실행 로그 확인
- Cloudflare Store/D1 장기 저장 안정성 확인
- 로컬 LLM/Ollama 연결 상태 확인
- 모바일 iPhone Safari 기준 전체 화면 QA
- 실제 학생/교사 계정별 메뉴 노출 최종 QA
- 아카이브 권한별 문서 노출/비노출 최종 QA

## 다음 개발 우선순위

1. 실제 운영 계정 기준 로그인/권한 QA
2. 아카이브 Google Docs iframe fallback 편집 흐름 확인
3. 모바일 UI 최종 정리
4. 프로젝트/자료실 실제 업로드 저장소 연결 강화
5. Wolf Assistant 답변 knowledge layer 보강
6. 대회/공모전 refresh 자동화 로그와 실패 fallback 정리
7. 로컬 아카이브 bridge PoC 설계
8. 운영 백업/복구 리허설

## 팀원에게 전달할 핵심 문장

NTRANET 1.0.1은 기본 인트라넷, 역할별 화면, 아카이브 gate, 관리자 콘솔, 감사 로그, 대회/공모전, Masterclass, 3D Wolf Assistant까지 동작하는 상태입니다. 현재는 운영 URL에 배포되어 있고, 민감 정보는 코드에 포함하지 않는 방식으로 관리합니다. 다음 단계는 실제 계정 기반 QA와 운영 안정화입니다.
