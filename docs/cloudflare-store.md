# Cloudflare Store Setup

Vercel 배포에서 권한, 감사, 버전 기록, 활성 사용자 기록을 영구 저장하려면 Cloudflare Worker + D1 store를 연결합니다.

PC 로컬 DB를 운영 저장소로 쓰는 방식은 권장하지 않습니다. 고정 IP, 방화벽, SSL, PC 전원, 백업 문제가 생기기 쉽기 때문입니다.

## 1. Cloudflare 로그인

```powershell
npx wrangler login
npx wrangler whoami
```

## 2. D1 생성

```powershell
npx wrangler d1 create ntranet-store
```

출력된 `database_id`를 `cloudflare-store/wrangler.example.jsonc`의 `REPLACE_WITH_D1_DATABASE_ID` 자리에 넣고, 파일명을 `wrangler.jsonc`로 복사합니다.

```powershell
Copy-Item cloudflare-store\wrangler.example.jsonc cloudflare-store\wrangler.jsonc
```

## 3. Store token 설정

```powershell
$token = node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
$token | npx wrangler secret put NTRANET_STORE_TOKEN --config cloudflare-store/wrangler.jsonc
```

이 token은 Vercel env에도 같은 값으로 넣어야 합니다.

## 4. Worker 배포

```powershell
npx wrangler deploy --config cloudflare-store/wrangler.jsonc --keep-vars
```

배포 URL 예시는 다음 형태입니다.

```text
https://ntranet-store.<account>.workers.dev
```

## 5. Vercel env 연결

```powershell
vercel env add NTRANET_STORE_API_URL production
vercel env add NTRANET_STORE_TOKEN production
vercel env rm NTRANET_EPHEMERAL_STORE production --yes
vercel --prod --yes
npm run smoke:prod
```

`NTRANET_STORE_API_URL`에는 Worker 배포 URL을 넣고, `NTRANET_STORE_TOKEN`에는 3단계에서 만든 token을 넣습니다.

연결 후에는 아래 store가 Cloudflare D1-backed Worker API를 우선 사용합니다.

- `auth-store`
- `archive-store`
- `activity-store`
- `representative-store`
- `intranet-content-store`

## 확인

```powershell
npm run ops:check
npm run smoke:prod
```

프로덕션 health 세부 상태에서 `persistent-store`가 `ready`이면 연결이 완료된 것입니다.
