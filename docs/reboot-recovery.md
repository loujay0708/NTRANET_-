# NTRANET Reboot & Recovery Runbook

이 문서는 PC 재부팅, 로컬 개발 서버 종료, Ollama/ComfyUI 종료가 인트라넷 운영에 큰 영향을 주지 않도록 복구 기준을 정리합니다.

## 운영 원칙

- 운영 인트라넷은 Vercel 배포본과 영구 저장소를 기준으로 둡니다.
- 개인 PC는 개발, 관리자 점검, 카드뉴스 생성 보조 워크스테이션으로만 취급합니다.
- Ollama/LM Studio와 ComfyUI는 선택 기능입니다. 꺼져 있어도 기본 인트라넷, 로그인, 아카이브 gate, 자료실, 프로젝트, 대회/공모전은 계속 동작해야 합니다.
- `.env.local`, `.ntranet-vault`는 민감 자료입니다. Git, 공개 드라이브, 공유 채팅에 올리지 않습니다.

## 재부팅 전

```powershell
npm run ops:check
npm run ops:backup
```

`ops:backup`은 기본적으로 `%USERPROFILE%\NTRANET-ops-backups\`에 아래 항목을 복사합니다.

- `.env.local`
- `.ntranet-vault`
- `.vercel/project.json`

다른 위치를 쓰려면 `NTRANET_BACKUP_DIR` 환경변수를 지정합니다.

```powershell
$env:NTRANET_BACKUP_DIR="D:\secure-backups\NTRANET"
npm run ops:backup
```

백업 폴더에는 민감 정보가 포함될 수 있으므로 개인 암호화 저장소에 보관합니다.

## 재부팅 후 로컬 복구

```powershell
cd "C:\0.ASKIM ALL-VIN\20.Ntranet"
npm install
npm run ops:check
npm run dev -- -p 3456
```

로컬 AI 카드뉴스를 다시 생성해야 할 때만 아래 서비스를 켭니다.

```powershell
ollama serve
# 필요한 경우 별도 터미널에서 ComfyUI 실행
npm run ops:check
```

## 백업에서 복구

```powershell
npm run ops:restore -- "%USERPROFILE%\NTRANET-ops-backups\ntranet-local-YYYY-MM-DD..."
npm run ops:check
```

복구 후 `npm run dev -- -p 3456`으로 로컬 화면을 열고, production은 `npm run smoke:prod`로 확인합니다.

## 프로덕션 상태 확인

공개 health endpoint:

```powershell
Invoke-RestMethod "https://ntranet.vercel.app/api/system/health"
```

공개 응답은 secret 값을 숨기고 요약만 보여줍니다. 세부 상태는 `NTRANET_HEALTHCHECK_TOKEN`을 설정한 뒤 아래처럼 호출합니다.

```powershell
Invoke-RestMethod "https://ntranet.vercel.app/api/system/health" `
  -Headers @{ Authorization = "Bearer <token>" }
```

운영 smoke test:

```powershell
npm run smoke:prod
```

이 명령은 로그인, 아카이브 gate, admin redirect, Google OAuth 시작, cron 보호, health critical issue, 보안 헤더를 확인합니다.

## 반드시 Vercel env에 있어야 하는 값

- `NTRANET_SESSION_SECRET`
- `NTRANET_VAULT_KEY`
- `NTRANET_USERS_B64` 또는 실제 계정 저장소
- `NTRANET_ROOT_ADMIN_EMAIL`
- `NTRANET_ROOT_ADMIN_PASSWORD`
- `NTRANET_STORE_API_URL` + `NTRANET_STORE_TOKEN` 또는 `DATABASE_URL`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`
- `NTRANET_ARCHIVE_PASSPHRASE`
- `NTRANET_ARCHIVE_ENTRY_SEED`
- `CRON_SECRET`
- `NTRANET_HEALTHCHECK_TOKEN`

이 값들이 Vercel production env에 있으면 PC가 꺼져도 로그인, 자료 확인, 아카이브 gate, 감사 저장, 대회/공모전 갱신은 배포 환경에서 계속 유지됩니다.

## 선택 기능 env

- `LOCAL_LLM_URL`, `LOCAL_LLM_MODEL`: Masterclass 카드뉴스 문구 생성 또는 로컬 아카이브 AI fallback
- `COMFYUI_ENABLE`, `COMFYUI_API_URL`, `COMFYUI_WORKFLOW_PATH`: 카드뉴스 배경 생성
- `ANTHROPIC_API_KEY`: 아카이브 AI 편집 provider
- `RESEND_API_KEY`, `NTRANET_MAIL_FROM`: 이메일 인증/알림

선택 기능이 꺼져 있어도 운영 인트라넷의 핵심 기능은 막히지 않아야 합니다.
