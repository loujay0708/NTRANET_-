# NTRANET Verification Matrix

이 문서는 초기 목표와 이후 운영 요구사항을 현재 코드, 테스트, 배포 증거에 연결한다.
완료 판정은 각 항목의 증거가 현재 상태에서 다시 확인될 때만 유효하다.

## Release Gate

릴리즈 전에는 다음 명령을 기준으로 검증한다.

```powershell
npm run verify:release
```

이 명령은 `lint`, `build`, `test:e2e`, `smoke:prod`, `readiness:prod`, `ops:check`를 순서대로 실행한다.
배포 후 공개 URL의 핵심 보안 상태만 빠르게 확인할 때는 `npm run smoke:prod`를 사용하고,
production env 기반 준비 상태까지 확인할 때는 `npm run readiness:prod`를 사용한다.

## Requirement Evidence

| 요구사항 | 현재 증거 | 검증 명령/파일 | 상태 |
| --- | --- | --- | --- |
| 공식 인트라넷 UI와 NCS CI 기반 화면 | 브랜드 로고, NCS gradient, 학생/교사/관리자 화면 | `src/components/intranet-dashboard.tsx`, `src/app/globals.css`, `npm run test:e2e` | 구현 및 e2e 확인 |
| 학생/교사/대표 역할 분리 | 학생은 운영 UI 숨김, 교사는 업로드 흐름, 대표는 admin console | `tests/e2e/ntranet.spec.ts`의 access/workspace 테스트 | 구현 및 e2e 확인 |
| 가입 가능 학생 명단과 교사 명단 | 학생 가나다순, 교사 access seed | `src/lib/student-roster.ts`, `src/lib/teacher-registry.ts`, `tests/e2e/student-roster.spec.ts` | 구현 및 e2e 확인 |
| Google 로그인 구조 | OAuth start/callback, 학생/교사 audience 분기, production env ready | `src/app/api/auth/google/*`, `npm run smoke:prod`, `npm run readiness:prod` | 구조/env 확인, 실제 Google 계정 QA 필요 |
| 아카이브 직접 URL 차단 | `/archive`, `/archive/*`가 로그인 gate로 redirect | `scripts/production-smoke.mjs`, `tests/e2e/ntranet.spec.ts` | production smoke 확인 |
| 이스터에그 + 암호 gate | 동적 entry target, 서버 passphrase, HttpOnly gate cookie | `src/lib/archive-entry-target.ts`, `src/app/api/archive/gate/route.ts`, e2e gate tests | 구현 및 e2e 확인 |
| 아카이브 접근등급 | A1-A7, scope, need-to-know, 승인 요청 | `src/lib/access-policy.ts`, `docs/archive-access-model.md` | 설계/구현 확인 |
| 권한 없는 문서 숨김 | 접근 불가 문서/폴더를 목록에서 제외 | `src/lib/archive-documents.ts`, e2e archive gate/self-exclusion tests | 구현 및 e2e 확인 |
| 본인 관련 가해 기록 차단 | subject-exclusion 서버 규칙 | `tests/e2e/archive-self-exclusion.spec.ts` | e2e 확인 |
| 문서 버전 기록/복원 | revision append, revert action | `src/lib/archive-store.ts`, `src/components/archive-workspace.tsx` | 구현 확인 |
| Google Docs 원문 fallback | 빨간 영역 전체 iframe edit fallback | `src/components/archive-workspace.tsx`, e2e iframe test | 구현 및 e2e 확인 |
| 아카이브 AI 편집 | HTML 기반 assistant provider, Markdown 토큰 금지 | `src/app/archive/assistant-actions.ts`, `src/lib/archive-assistant-provider.ts` | 구조 구현, provider env 또는 local LLM 필요 |
| admin audit/access/system 일관 상단바 | Console/Archive/Audit/Access/System | `src/components/admin-nav.tsx`, archive topbar render | 구현 확인 |
| IP/위치/활성 상태 감사 | activity heartbeat, MapLibre 위치 지도 | `src/lib/activity-store.ts`, `src/components/audit-location-map.tsx`, e2e representative activity test | 구현 및 e2e 일부 확인 |
| 자료실/과제/프로젝트/마스터클래스/대회 UI | 각 카테고리 렌더와 주요 상호작용 | `tests/e2e/ntranet.spec.ts` workspace tests | 구현 및 e2e 확인 |
| 대회/공모전 포스터와 D-day | curated contest data, poster assets, detail modal | `src/lib/contest-opportunities.ts`, `public/contests/*`, e2e calendar/contests test | 구현 및 e2e 확인 |
| 늑대 3D 모델과 텍스처 | GLB/PNG asset 배포, 텍스처 픽셀 e2e | `src/components/wolf-model-scene.tsx`, `scripts/production-smoke.mjs`, e2e wolf test | production smoke/e2e 확인 |
| 외부 검색 차단 | `robots.txt`, CSP frame-ancestors | `src/app/robots.ts`, `next.config.ts`, `npm run smoke:prod` | production smoke 확인 |
| PC 재부팅 복구 | backup/restore/ops check scripts | `scripts/backup-local-state.mjs`, `scripts/restore-local-state.mjs`, `docs/reboot-recovery.md` | 문서/스크립트 구현 |
| 운영 영구 저장소 | Cloudflare store 또는 DATABASE_URL ready | `src/lib/system-status.ts`, `npm run readiness:prod` | production readiness 확인 |
| GitHub/Vercel 배포 | branch push, Vercel alias | `git log`, `vercel --prod --yes`, `npm run smoke:prod` | 최근 배포 확인 |

## Items That Still Depend On Environment

아래 항목은 코드만으로 완료를 증명할 수 없고, 운영 env와 외부 계정 상태까지 확인해야 한다.

- Google Cloud OAuth Client의 authorized redirect URI가 `https://ntranet.vercel.app/api/auth/google/callback`와 일치하는지.
- Google Cloud OAuth Client의 redirect 등록은 `readiness:prod`가 env 존재를 확인하지만, 실제 계정 로그인 완료는 브라우저 QA가 필요하다.
- Vercel production env의 영구 저장소, archive gate, vault, cron, healthcheck는 `npm run readiness:prod`로 ready 상태를 확인한다.
- Google Docs API/service account 또는 HTML export URL이 실제 원문에 접근 가능한지. 현재 readiness는 원문 경로가 missing이 아닌지만 확인한다.
- `ANTHROPIC_API_KEY` 또는 `LOCAL_LLM_URL/LOCAL_LLM_MODEL`이 아카이브 AI 편집 provider로 작동하는지.
- Resend 메일 인증을 다시 사용할 경우 `RESEND_API_KEY`, `NTRANET_MAIL_FROM`이 실제 발송 도메인과 일치하는지.

이 항목들은 `npm run readiness:prod`, `npm run ops:check`, `/api/system/health`, 실제 계정 로그인 QA로 확인한다.
