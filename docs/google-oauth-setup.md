# Google OAuth setup

NTRANET uses a server-side OAuth flow and only requests `openid email`.

## Authorized redirect URIs

- Local: `http://localhost:3456/api/auth/google/callback`
- Production: `https://ntranet.vercel.app/api/auth/google/callback`

## Authorized JavaScript origins

- Local: `http://localhost:3456`
- Production: `https://ntranet.vercel.app`

## Required environment variables

Local `.env.local`:

```env
GOOGLE_CLIENT_ID=your-google-web-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-web-client-secret
GOOGLE_REDIRECT_URI=http://localhost:3456/api/auth/google/callback
```

Vercel sensitive variables are not a reliable way to recover the local secret.
If `vercel env pull .env.local --environment=production` writes
`GOOGLE_CLIENT_ID=""` or `GOOGLE_CLIENT_SECRET=""`, copy the Client ID and
Client Secret again from the Google Cloud Console OAuth client. Do not commit
`.env.local`.

If the full Client Secret is no longer visible in Google Cloud Console, create a
new secret for the same OAuth client, update local `.env.local`, replace the
Vercel `GOOGLE_CLIENT_SECRET` production env, and redeploy. Google only shows
new OAuth client secrets in full at creation time.

Vercel Production:

```powershell
vercel env add GOOGLE_CLIENT_ID production
vercel env add GOOGLE_CLIENT_SECRET production
vercel env add GOOGLE_REDIRECT_URI production
```

`GOOGLE_REDIRECT_URI` is already configured in production as:

```text
https://ntranet.vercel.app/api/auth/google/callback
```

After adding or rotating credentials, redeploy production so the runtime picks up
the new encrypted environment variables.

Google OAuth is only for user sign-in. Archive source import uses a separate
Google Docs service account; see `docs/archive-google-docs-sync.md`.

## Local verification

After editing `.env.local`, restart the dev server. Next.js only reads env files
when the server starts.

```powershell
npm run dev -- -p 3456
curl.exe -I -L --max-redirs 0 "http://localhost:3456/api/auth/google/start?audience=student"
```

Expected result after local credentials are present:

```text
HTTP/1.1 307 Temporary Redirect
location: https://accounts.google.com/o/oauth2/v2/auth...
```

## Verification

Before credentials are configured, `/api/auth/google/start` redirects to:

```text
/login?error=google-not-configured
```

After credentials are configured, the same route should redirect to:

```text
https://accounts.google.com/o/oauth2/v2/auth
```
