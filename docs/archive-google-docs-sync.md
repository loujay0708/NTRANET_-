# Archive Google Docs sync

The archive keeps sensitive source text out of the repository. At runtime the
server tries these sources in order:

1. Google Docs API with `includeTabsContent=true`
2. public Google Docs HTML export URL
3. encrypted local vault file

The API path preserves document tabs, headings, bold/italic/underline, font
size, font family, text color, tables, horizontal rules, and fixed-width tree
diagrams much better than plain export.

Current renderer coverage includes:

- tabs and nested child tabs
- headings 1-6, paragraph alignment, line spacing, margins, indents
- bold, italic, underline, strikethrough, links, text color, highlight color
- font family and font size
- tables with row/column span, cell background, padding, and vertical alignment
- inline images when Google Docs provides an image URI
- horizontal rules and fixed-width tree diagrams

## Current production state

As of 2026-06-03, production has:

- `NTRANET_GOOGLE_DOCS_HTML_EXPORT_URL`
- `NTRANET_VAULT_KEY`

Production is therefore expected to show `archive-source` as `partial` with
`HTML export fallback` as the active source mode. The encrypted vault remains
available as a final fallback. To make the archive source `ready`, add the
service account env values below and redeploy.

The representative-only `/admin/system` screen also runs an archive source
probe. That probe reads the source once on the server and displays only
metadata such as `ACTUAL_SOURCE`, byte size, and loaded time. It does not render
the confidential body on the system status page.

The same metadata is available to the representative account at:

```text
/api/archive/source-probe
```

Use this endpoint after env changes to verify whether production is actually
loading `google-docs-api`, `html-export-fallback`, or `encrypted-vault-fallback`.

## Required env

```env
NTRANET_GOOGLE_DOCS_DOCUMENT_ID=1PP57KtEJQCUatPNGnps-NtGWqwbOoGeL6oTCRzU6cvk
GOOGLE_SERVICE_ACCOUNT_JSON_B64=base64-encoded-google-service-account-json
```

Keep `NTRANET_GOOGLE_DOCS_HTML_EXPORT_URL` as a fallback if the document can be
exported publicly or through a controlled share link.

`GOOGLE_SERVICE_ACCOUNT_JSON` is also accepted by the server, but
`GOOGLE_SERVICE_ACCOUNT_JSON_B64` is preferred for Vercel env input because it
avoids newline and escaping mistakes.

## Service account setup

1. In Google Cloud Console, enable the Google Docs API.
2. Create a service account and download its JSON key.
3. Share the source Google Doc with the service account email as Viewer.
4. Base64-encode the whole JSON file:

```powershell
[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes((Get-Content .\service-account.json -Raw)))
```

5. Add the encoded value to local `.env.local` and Vercel:

```powershell
vercel env add NTRANET_GOOGLE_DOCS_DOCUMENT_ID production
vercel env add GOOGLE_SERVICE_ACCOUNT_JSON_B64 production
```

Redeploy after adding or rotating the service account key.

## Security note

Google login OAuth credentials and the Google Docs service account are separate.
The login OAuth client signs users into NTRANET. The service account only reads
the private archive source document on the server.

After service-account import is verified, remove public document export access
if it is no longer needed. Keep the encrypted vault and `NTRANET_VAULT_KEY`
configured so the archive can still render during temporary Google API outages.
