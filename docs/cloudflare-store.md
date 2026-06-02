# Cloudflare Store Setup

Vercel 배포에서 영구 저장을 쓰려면 Cloudflare Worker + D1 store를 연결한다.
PC 로컬 DB는 외부 노출, 고정 IP, 방화벽, SSL, 상시 가동 문제가 있어 운영용으로
권장하지 않는다.

## 1. Cloudflare 로그인

```powershell
npx wrangler login
npx wrangler whoami
```

## 2. D1 생성

```powershell
npx wrangler d1 create ntranet-store
```

출력된 `database_id`를 `cloudflare-store/wrangler.example.jsonc`의
`REPLACE_WITH_D1_DATABASE_ID`에 넣고 파일명을 `wrangler.jsonc`로 복사한다.

## 3. Store 토큰 설정

```powershell
$token = node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
$token | npx wrangler secret put NTRANET_STORE_TOKEN --config cloudflare-store/wrangler.jsonc
```

## 4. Worker 배포

```powershell
npx wrangler deploy --config cloudflare-store/wrangler.jsonc --keep-vars
```

현재 배포 URL은 `https://ntranet-store.ntranet-store.workers.dev` 형태다.

## 5. Vercel 환경변수 연결

```powershell
vercel env add NTRANET_STORE_API_URL production --value "https://ntranet-store.ntranet-store.workers.dev" --yes --force
vercel env add NTRANET_STORE_TOKEN production --value "$token" --yes --force
vercel env rm NTRANET_EPHEMERAL_STORE production --yes
vercel --prod --yes
```

연결 후에는 `auth-store`, `archive-store`, `activity-store`,
`representative-store`가 Cloudflare D1-backed Worker API를 우선 사용한다.
