function jsonResponse(body, init = {}) {
  return new Response(JSON.stringify(body), {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
}

function unauthorized() {
  return jsonResponse({ error: "Unauthorized" }, { status: 401 });
}

function storeKeyFromUrl(url) {
  const match = new URL(url).pathname.match(/^\/store\/([^/]+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

async function ensureSchema(env) {
  await env.DB.prepare(
    `CREATE TABLE IF NOT EXISTS json_store (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`,
  ).run();
}

async function readStore(env, key) {
  await ensureSchema(env);
  const row = await env.DB.prepare(
    "SELECT value FROM json_store WHERE key = ? LIMIT 1",
  )
    .bind(key)
    .first();

  if (!row) {
    return jsonResponse({ error: "Not found" }, { status: 404 });
  }

  return jsonResponse(JSON.parse(row.value));
}

async function writeStore(request, env, key) {
  await ensureSchema(env);
  const body = await request.json();
  await env.DB.prepare(
    `INSERT INTO json_store (key, value, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET
       value = excluded.value,
       updated_at = excluded.updated_at`,
  )
    .bind(key, JSON.stringify(body), new Date().toISOString())
    .run();

  return jsonResponse({ ok: true });
}

const worker = {
  async fetch(request, env) {
    if (!env.NTRANET_STORE_TOKEN) {
      return jsonResponse(
        { error: "NTRANET_STORE_TOKEN is not configured" },
        { status: 500 },
      );
    }

    const auth = request.headers.get("authorization");

    if (auth !== `Bearer ${env.NTRANET_STORE_TOKEN}`) {
      return unauthorized();
    }

    const key = storeKeyFromUrl(request.url);

    if (!key) {
      return jsonResponse({ ok: true, service: "ntranet-cloudflare-store" });
    }

    if (request.method === "GET") {
      return readStore(env, key);
    }

    if (request.method === "PUT") {
      return writeStore(request, env, key);
    }

    return jsonResponse({ error: "Method not allowed" }, { status: 405 });
  },
};

export default worker;
