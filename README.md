# NTRANET

Next Challenge School 스타일을 반영한 Next.js 인트라넷입니다. 일반 운영 화면과 대외비 아카이브는 별도 라우트, 별도 데이터 구조, 별도 권한 정책으로 분리되어 있습니다.

## Features

- 로그인 기반 인트라넷 대시보드
- 공지, 주간 일정, 프로젝트 보드, 리소스 검색, 익명 건의함
- 숨겨진 동기화 상태 인터랙션을 통한 아카이브 진입
- 레벨/스코프 기반 대외비 아카이브 권한 정책
- AES-256-GCM 암호화 원문 저장 및 서버 전용 복호화
- `robots.txt`, `X-Robots-Tag`, CSP, frame 차단 헤더

## Local Run

```bash
npm install
npm run dev
```

`.env.local`에는 로컬 테스트 계정과 `NTRANET_VAULT_KEY`가 들어 있습니다. 이 파일은 git에 커밋되지 않습니다.

## Reboot Recovery

PC 재부팅 전후에는 아래 명령으로 로컬 운영 상태를 점검하고 백업합니다.

```bash
npm run ops:check
npm run ops:backup
```

복구 절차는 `docs/reboot-recovery.md`에 정리되어 있습니다. 로컬 LLM/ComfyUI는 카드뉴스 생성용 선택 기능이며, 배포 운영은 Vercel과 영구 저장소를 기준으로 유지합니다.

## Deployment Notes

Vercel 배포 전 환경변수 3개를 등록해야 합니다.

- `NTRANET_SESSION_SECRET`
- `NTRANET_VAULT_KEY`
- `NTRANET_USERS_B64`

Vercel CLI가 설치되어 있지 않은 환경입니다. 에이전트형 배포/로그/환경변수 동기화를 편하게 쓰려면 `npm i -g vercel` 설치를 권장합니다.
