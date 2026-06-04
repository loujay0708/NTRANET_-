# NTRANET Server Migration & Local Archive Bridge

이 문서는 나중에 NTRANET 서비스를 다른 서버 PC로 옮기거나, 공개 인트라넷과 아카이브를 분리 운영할 때 기준으로 삼는 구조 메모입니다.

## 현재 구조 요약

- 공개 인트라넷: Next.js 앱, Vercel 배포, `https://ntranet.vercel.app`
- 영속 저장소: Cloudflare Store Worker/D1 또는 `DATABASE_URL`
- 로컬 개발/복구 자료: `.env.local`, `.ntranet-vault`, `.vercel/project.json`
- 아카이브 문서 소스: Google Docs API, Google Docs HTML export, 암호화 vault fallback
- 아카이브 기록: `archive-store` 계층에서 revision, audit, access request 저장
- 감사 위치: request header, Vercel geo header, IP geo fallback 기반

현재 구조는 “인트라넷 앱”과 “아카이브 데이터 소스”가 코드상 어느 정도 분리되어 있으므로, 나중에 아카이브 소스만 별도 서버로 빼는 것이 가능합니다.

## 서버 PC 이전 가능 여부

가능합니다. 이전 방식은 두 가지입니다.

### 1. Vercel 유지 + 운영 PC만 교체

가장 안전한 방식입니다. 새 PC는 개발, 배포, 로컬 백업, 로컬 LLM/ComfyUI 실행용 워크스테이션이 됩니다.

필요한 이전 대상:

- Git repository
- `.env.local`
- `.vercel/project.json`
- `.ntranet-vault`
- `%USERPROFILE%\NTRANET-ops-backups` 또는 별도 백업 폴더
- 로컬 LLM/Ollama/ComfyUI 모델과 workflow
- Vercel/Cloudflare/GitHub 계정 권한

이 방식에서는 PC가 꺼져도 공개 인트라넷은 계속 동작합니다. 단, 로컬 LLM, ComfyUI, 로컬 vault refresh 같은 보조 기능은 PC가 켜져 있을 때만 안정적으로 동작합니다.

### 2. Next.js 앱 자체를 서버 PC로 self-host

가능하지만 권장 기본값은 아닙니다. 다음 조건이 필요합니다.

- 고정 IP 또는 안정적인 도메인
- HTTPS 인증서 자동 갱신
- 방화벽, reverse proxy, process manager
- DB/Cloudflare Store 연결
- 백업/복구 자동화
- OS 업데이트와 보안 패치 운영

실행 기준:

```powershell
cd "C:\0.ASKIM ALL-VIN\20.Ntranet"
npm ci
npm run build
npm run start -- -p 3456
```

운영용으로는 `pm2`, Windows Service, NSSM, Docker, 또는 별도 reverse proxy 뒤에서 실행하는 구성이 필요합니다.

## 로컬 아카이브 서버 분리 가능 여부

가능합니다. 다만 공개 Vercel 서버가 사용자의 `localhost`나 사설망 `192.168.x.x`에 직접 접속할 수는 없습니다. 따라서 로컬 아카이브를 외부 인트라넷과 연결하려면 반드시 중계 경로가 필요합니다.

가능한 연결 방식:

- Cloudflare Tunnel: 로컬 archive-service를 private hostname으로 노출
- Tailscale/WireGuard: 서버와 로컬 PC를 사설 VPN으로 연결
- Vercel 앱 -> Cloudflare Worker broker -> 로컬 tunnel archive-service
- 같은 PC 브라우저 전용: 브라우저가 `http://127.0.0.1:PORT`를 직접 호출

권장 순서:

1. Cloudflare Tunnel + Cloudflare Access
2. Tailscale/WireGuard
3. Worker broker
4. 같은 PC 브라우저 전용 연결

같은 PC 브라우저 전용 연결은 다른 학생/교사 기기에서는 작동하지 않으므로 운영용으로 적합하지 않습니다.

## 권장 목표 구조

```mermaid
flowchart LR
  User["사용자 브라우저"] --> PublicApp["Vercel NTRANET"]
  PublicApp --> Store["Cloudflare Store / DB"]
  PublicApp --> Gate["Archive Gate API"]
  Gate --> Broker["Archive Bridge Broker"]
  Broker --> Tunnel["Cloudflare Tunnel or VPN"]
  Tunnel --> LocalArchive["Local Archive Service on 대표 PC"]
  LocalArchive --> LocalVault["Encrypted local vault / Google Docs sync"]
  LocalArchive --> LocalAudit["Local archive audit mirror"]
```

이 구조에서 이스터에그는 `Archive Gate API`로 들어가는 UI 트리거일 뿐입니다. 실제 보안은 아래 계층이 담당해야 합니다.

- 로그인 세션
- 아카이브 암호 gate
- 사용자 보안등급
- 문서별 access policy
- 대표 승인
- short-lived bridge token
- request signature
- audit log
- kill switch

## 로컬 아카이브 브리지 보안 기준

아카이브를 로컬 PC에 두려면 최소한 아래 조건을 만족해야 합니다.

- Vercel에서 로컬 archive-service로 보내는 요청은 HMAC 서명 또는 short-lived JWT를 사용합니다.
- 토큰 TTL은 30초에서 2분 사이로 짧게 둡니다.
- archive-service는 `Origin`, `audience`, `timestamp`, `nonce`, `signature`를 검증합니다.
- nonce 재사용을 막기 위해 최근 nonce cache를 둡니다.
- archive-service는 직접 브라우저 공개 URL로 접근해도 문서를 반환하지 않습니다.
- Cloudflare Access 또는 VPN 계층으로 공개 인터넷 접근을 한 번 더 막습니다.
- 대표 emergency kill switch로 bridge를 즉시 끊을 수 있어야 합니다.
- archive-service가 꺼져도 공개 인트라넷은 정상 동작해야 합니다.

## 이스터에그와 보안 경계

이스터에그는 “찾기 어려운 진입 UI”로는 쓸 수 있지만 보안 경계로 취급하면 안 됩니다. URL을 직접 치거나 API를 재현해도 서버 검증에서 막혀야 합니다.

따라서 최종 규칙은 다음과 같습니다.

- 이스터에그 성공: archive gate modal을 열 수 있음
- gate 통과: 서버 세션에 짧은 archive gate 권한 부여
- `/archive` 직접 접근: 세션, gate, 등급, 승인 없으면 `/login?error=archive-gate`
- 로컬 archive bridge 직접 접근: signed broker request 없으면 403
- 대표/admin 접근: admin 전용 세션과 별도 audit 기록 유지

## 향후 구현할 bridge API 초안

공개 앱 env:

```text
NTRANET_ARCHIVE_SOURCE_MODE=local-bridge
NTRANET_ARCHIVE_BRIDGE_URL=https://archive-bridge.example
NTRANET_ARCHIVE_BRIDGE_AUDIENCE=ntranet-archive
NTRANET_ARCHIVE_BRIDGE_SECRET=base64url-32-byte-secret
NTRANET_ARCHIVE_BRIDGE_TIMEOUT_MS=2500
NTRANET_ARCHIVE_BRIDGE_KILL_SWITCH=0
```

로컬 archive-service env:

```text
LOCAL_ARCHIVE_BIND=127.0.0.1
LOCAL_ARCHIVE_PORT=4567
LOCAL_ARCHIVE_BRIDGE_SECRET=same-secret-as-public-app
LOCAL_ARCHIVE_VAULT_DIR=C:\secure\ntranet-archive-vault
LOCAL_ARCHIVE_ALLOW_EDIT=1
LOCAL_ARCHIVE_AUDIT_MIRROR=1
```

예상 endpoint:

- `GET /health`: tunnel/service 생존 확인
- `POST /archive/read`: 문서 bundle 반환
- `POST /archive/save-revision`: 수정 저장
- `POST /archive/revert`: 버전 복구
- `POST /archive/audit`: 감사 이벤트 mirror
- `POST /admin/kill-switch`: 대표만 bridge 차단

## 서버 이전 체크리스트

새 서버 PC에서 확인할 것:

- Node.js LTS 설치
- Git clone 완료
- `npm ci`
- `.env.local` 복구
- `.vercel/project.json` 복구 또는 `vercel link`
- `npm run ops:check`
- `npm run build`
- `npm run dev -- -p 3456`
- `npm run smoke:prod`
- `npm run readiness:prod`

운영 계정/외부 서비스 확인:

- GitHub push 권한
- Vercel project 권한
- Vercel env
- Google OAuth redirect URI
- Google Docs service account 권한
- Cloudflare Store Worker/D1
- Cloudflare Tunnel/VPN, 나중에 local archive bridge를 쓰는 경우

백업 확인:

- `.env.local`
- `.ntranet-vault`
- `.vercel/project.json`
- 로컬 archive vault
- Cloudflare D1 export 또는 DB backup
- Google Docs 원본 접근 권한

## 결론

- 서비스 전체 서버 PC 이전은 가능합니다.
- 지금처럼 Vercel을 유지하고 운영 PC만 교체하는 방식이 가장 안정적입니다.
- 아카이브만 대표 PC 로컬 서버에 두고 이스터에그/API로 연결하는 것도 가능합니다.
- 단, 공개 Vercel에서 로컬 PC로 직접 붙을 수는 없으므로 Cloudflare Tunnel, VPN, 또는 broker가 필요합니다.
- 이스터에그는 숨겨진 입구일 뿐이고, 실제 보안은 gate, 등급, 승인, signed bridge, audit, kill switch로 보장해야 합니다.
