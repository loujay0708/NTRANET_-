# Google OAuth setup

NTRANET uses a server-side OAuth flow and only requests `openid email`.

## Authorized redirect URIs

- Local: `http://localhost:3456/api/auth/google/callback`
- Production: `https://ntranet.vercel.app/api/auth/google/callback`

## Required environment variables

Local `.env.local`:

```env
GOOGLE_CLIENT_ID=your-google-web-client-id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your-google-web-client-secret
GOOGLE_REDIRECT_URI=http://localhost:3456/api/auth/google/callback
```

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

## Verification

Before credentials are configured, `/api/auth/google/start` redirects to:

```text
/login?error=google-not-configured
```

After credentials are configured, the same route should redirect to:

```text
https://accounts.google.com/o/oauth2/v2/auth
```
