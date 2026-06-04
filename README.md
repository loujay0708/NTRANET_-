# NTRANET

Next Challenge School 운영 인트라넷입니다. 일반 사용자는 공지, 과제, 일정, 자료실, 프로젝트, Masterclass, 대회/공모전, 구성원 정보를 한 화면에서 사용하고, 대표/admin은 별도 콘솔에서 감사, 접근권한, 시스템 상태, 아카이브 경로를 관리합니다.

아카이브는 일반 인트라넷과 분리된 보안 작업공간입니다. 직접 URL 접근은 차단하고, 서버 검증 gate를 통과한 세션 또는 대표 root admin만 접근할 수 있습니다.

## 주요 기능

- 학생/교사/대표 역할별 인트라넷 UI
- Google OAuth 로그인 및 등록 이메일 기반 접근 제어
- 교사용 공지, 일정, 자료 업로드 흐름
- class/weekly/monthly 플래너와 엑셀형 class 편집
- 프로젝트 보드, 자료실, Masterclass 카드뉴스, 대회/공모전 추천
- 아카이브 접근 등급, 승인 요청, 버전 기록, 감사 로그
- MapLibre 기반 감사 위치 지도
- Vercel 배포, Cloudflare/D1 또는 DATABASE_URL 기반 영구 저장소 경로
- 재부팅 복구용 backup/restore/ops check 스크립트

## 릴리즈와 롤백

- `NTRANET-1.0`: 초기 1.0 백업 태그입니다.
- `NTRANET-1.0.1`: Google Docs iframe fallback, Wolf Assistant 응답 개선, 늑대 텍스처 고정까지 반영한 현재 운영 안정본입니다.

롤백이 필요하면 GitHub에서 해당 태그나 커밋을 기준으로 Vercel에 다시 배포합니다. `.env.local`, `.ntranet-vault`, Vercel env는 태그에 포함되지 않으므로 `npm run ops:backup` 백업과 Vercel 환경변수를 함께 보관해야 합니다.

## 로컬 실행

```powershell
npm install
npm run dev -- -p 3456
```

`.env.local`에는 로컬 테스트 계정, 세션 서명키, 아카이브 vault 키가 들어갑니다. 이 파일은 커밋하지 않습니다.

## 검증

```powershell
npm run lint
npm run build
npm run test:e2e
npm run ops:check
```

릴리즈 전 전체 묶음 검증은 아래 명령을 사용합니다.

```powershell
npm run verify:release
```

요구사항별 증거와 남은 env 의존 항목은 [docs/verification-matrix.md](docs/verification-matrix.md)에 정리되어 있습니다.

배포본 핵심 동작은 아래 명령으로 확인합니다.

```powershell
npm run smoke:prod
npm run readiness:prod
```

`smoke:prod`는 다음을 확인합니다.

- `/login` 200 응답
- `/archive` 직접 접근이 `/login?error=archive-gate`로 차단되는지
- admin 콘솔이 로그인 없이 열리지 않는지
- Google OAuth 시작 라우트가 Google로 redirect 되는지
- 대회/공모전 refresh API가 secret 없이 차단되는지
- `/api/system/health`에 critical issue가 없는지
- CSP와 referrer-policy가 적용되어 있는지
- `robots.txt`가 검색 색인을 막는지
- 늑대 GLB/PNG 텍스처가 production에서 실제 배포되는지

`readiness:prod`는 `NTRANET_HEALTHCHECK_TOKEN`으로 production health detail을 확인해
Google login, archive gate, archive vault, persistent store, cron, healthcheck가
ready 상태인지 검사합니다.

`ops:check`는 로컬 복구 상태와 함께 `https://ntranet.vercel.app/api/system/health`도 확인합니다. `NTRANET_HEALTHCHECK_TOKEN`이 `.env.local`에 있으면 Authorization Bearer 헤더로 자동 첨부합니다.

## 재부팅 복구

PC 재부팅 또는 로컬 개발 서버 종료 후에는 다음 순서로 확인합니다.

```powershell
cd "C:\0.ASKIM ALL-VIN\20.Ntranet"
npm install
npm run ops:check
npm run dev -- -p 3456
```

`ops:check`에서 production health가 `OK`이면 PC가 꺼져 있어도 Vercel 운영본의 핵심 경로는 살아 있는 상태입니다. 로컬 LLM/ComfyUI 경고는 카드뉴스 재생성용 선택 기능이라 운영 인트라넷 자체의 장애로 보지 않습니다.

로컬 상태를 백업하려면:

```powershell
npm run ops:backup
```

자세한 절차는 [docs/reboot-recovery.md](docs/reboot-recovery.md)에 있습니다.

## 배포

Vercel 프로젝트는 `ntranet`에 연결되어 있고 production alias는 다음입니다.

- https://ntranet.vercel.app

배포:

```powershell
vercel --prod --yes
npm run smoke:prod
```

운영에 필요한 주요 env:

- `NTRANET_SESSION_SECRET`
- `NTRANET_VAULT_KEY`
- `NTRANET_USERS_B64`
- `NTRANET_ROOT_ADMIN_EMAIL`
- `NTRANET_ROOT_ADMIN_PASSWORD`
- `NTRANET_STORE_API_URL` + `NTRANET_STORE_TOKEN` 또는 `DATABASE_URL`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`
- `NTRANET_ARCHIVE_PASSPHRASE`
- `NTRANET_ARCHIVE_ENTRY_SEED`
- `CRON_SECRET`
- `NTRANET_HEALTHCHECK_TOKEN`

Google OAuth 설정은 [docs/google-oauth-setup.md](docs/google-oauth-setup.md)를, Cloudflare 저장소 설정은 [docs/cloudflare-store.md](docs/cloudflare-store.md)를 참고합니다.
