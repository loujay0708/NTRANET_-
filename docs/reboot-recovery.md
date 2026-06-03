# NTRANET Reboot & Recovery Runbook

이 문서는 PC 재부팅, 로컬 개발 서버 종료, Ollama/ComfyUI 종료가 인트라넷 운영에 치명적인 영향을 주지 않도록 유지하는 기준입니다.

## 운영 원칙

- 운영 인트라넷은 Vercel 배포본과 Cloudflare/API 또는 DATABASE 저장소를 기준으로 둡니다.
- 이 PC는 개발, 관리자 점검, 카드뉴스 생성 워크스테이션으로만 취급합니다.
- Ollama/LM Studio와 ComfyUI는 선택 기능입니다. 꺼져 있어도 Masterclass 화면은 기본 카드뉴스 오버레이로 동작합니다.
- 로컬 `.env.local`, `.ntranet-vault`는 민감 자료입니다. git, Vercel, 공개 드라이브에 올리지 않습니다.

## 재부팅 전

```powershell
npm run ops:check
npm run ops:backup
```

`ops:backup`은 기본적으로 `%USERPROFILE%\NTRANET-ops-backups\`에 `.env.local`, `.ntranet-vault`, `.vercel/project.json`을 복사합니다.
다른 위치를 쓰려면 `NTRANET_BACKUP_DIR` 환경변수를 지정합니다.
해당 폴더는 민감 정보를 포함할 수 있으므로 별도 암호화 드라이브나 개인 백업 위치에 보관합니다.

## 재부팅 후

```powershell
cd "C:\0.ASKIM ALL-VIN\20.Ntranet"
npm install
npm run ops:check
npm run dev -- -p 3456
```

카드뉴스를 다시 생성해야 할 때만 로컬 AI를 켭니다.

```powershell
ollama serve
# 필요 시 ComfyUI도 별도 실행
npm run ops:check
```

## 복구

백업에서 로컬 상태를 되돌릴 때:

```powershell
npm run ops:restore -- "%USERPROFILE%\NTRANET-ops-backups\ntranet-local-YYYY-MM-DD..."
npm run ops:check
```

## 외부 상태 점검

운영 배포에는 `/api/system/health`가 있습니다.

- 토큰 없이 호출하면 최소 상태만 반환합니다.
- `NTRANET_HEALTHCHECK_TOKEN`이 있으면 `Authorization: Bearer <token>` 또는 `x-ntranet-health-token` 헤더로 자세한 상태를 볼 수 있습니다.

```powershell
Invoke-RestMethod "https://your-domain.example/api/system/health"
```

## 반드시 클라우드에 있어야 하는 것

- `NTRANET_SESSION_SECRET`
- `NTRANET_VAULT_KEY`
- `NTRANET_USERS_B64` 또는 실제 계정 저장소
- `NTRANET_ROOT_ADMIN_EMAIL`
- `NTRANET_ROOT_ADMIN_PASSWORD`
- `NTRANET_STORE_API_URL` + `NTRANET_STORE_TOKEN` 또는 `DATABASE_URL`
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`
- `CRON_SECRET`

이 값들이 Vercel env에 있으면 PC가 꺼져도 로그인, 자료 확인, 아카이브 접근, 크론 갱신은 배포 환경에서 계속 유지됩니다.

## 선택 기능

- `LOCAL_LLM_URL`, `LOCAL_LLM_MODEL`: Masterclass 카드뉴스 문구 생성 및
  Anthropic 키가 없을 때 로컬 아카이브 AI 편집 fallback
- `COMFYUI_ENABLE`, `COMFYUI_API_URL`, `COMFYUI_WORKFLOW_PATH`: 카드뉴스 배경 생성

선택 기능은 꺼져 있어도 운영 인트라넷을 막지 않습니다.
