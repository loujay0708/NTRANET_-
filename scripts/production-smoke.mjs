const baseUrl = (
  process.env.NTRANET_PUBLIC_URL ||
  process.env.SMOKE_BASE_URL ||
  "https://ntranet.vercel.app"
).replace(/\/$/, "");

const checks = [];

function addCheck(name, run) {
  checks.push({ name, run });
}

function absolute(path) {
  return `${baseUrl}${path}`;
}

function locationHeader(response) {
  return response.headers.get("location") ?? "";
}

async function request(path, init = {}) {
  return fetch(absolute(path), {
    redirect: "manual",
    ...init,
  });
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function assertRedirect(response, expectedLocation) {
  assert(
    response.status >= 300 && response.status < 400,
    `expected redirect, got ${response.status}`,
  );
  assert(
    locationHeader(response) === expectedLocation,
    `expected location ${expectedLocation}, got ${locationHeader(response) || "(empty)"}`,
  );
}

addCheck("login responds", async () => {
  const response = await request("/login");
  const body = await response.text();

  assert(response.status === 200, `expected 200, got ${response.status}`);
  assert(body.includes("NTRANET"), "login page does not include NTRANET");
});

addCheck("archive direct access is gated", async () => {
  const response = await request("/archive");
  assertRedirect(response, "/login?error=archive-gate");
});

addCheck("archive nested access is gated", async () => {
  const response = await request("/archive/source-full");
  assertRedirect(response, "/login?error=archive-gate");
});

addCheck("admin console requires login", async () => {
  const response = await request("/admin/representative");
  assertRedirect(response, "/login?error=admin-required");
});

addCheck("google oauth starts", async () => {
  const response = await request("/api/auth/google/start?audience=student");
  const target = locationHeader(response);

  assert(
    response.status >= 300 && response.status < 400,
    `expected Google redirect, got ${response.status}`,
  );
  assert(target.startsWith("https://accounts.google.com/"), `unexpected location ${target}`);
});

addCheck("contest refresh is protected", async () => {
  const response = await request("/api/contests/refresh");

  assert(response.status === 401, `expected 401, got ${response.status}`);
});

addCheck("system health has no critical issues", async () => {
  const response = await request("/api/system/health");
  const health = await response.json();

  assert(response.status === 200, `expected 200, got ${response.status}`);
  assert(health.ok === true, "health ok flag is false");
  assert(
    health.summary?.criticalIssues === 0,
    `critical issues: ${health.summary?.criticalIssues}`,
  );
});

addCheck("security headers are present", async () => {
  const response = await request("/login");
  const csp = response.headers.get("content-security-policy") ?? "";
  const referrer = response.headers.get("referrer-policy") ?? "";

  assert(csp.includes("frame-ancestors 'none'"), "CSP frame-ancestors is missing");
  assert(csp.includes("form-action 'self'"), "CSP form-action is missing");
  assert(csp.includes("https://docs.google.com"), "CSP does not allow Google Docs frames");
  assert(csp.includes("https://accounts.google.com"), "CSP does not allow Google account frames");
  assert(referrer === "strict-origin-when-cross-origin", "unexpected referrer policy");
});

addCheck("robots blocks indexing", async () => {
  const response = await request("/robots.txt");
  const body = await response.text();

  assert(response.status === 200, `expected 200, got ${response.status}`);
  assert(body.includes("User-Agent: *"), "robots.txt does not target all crawlers");
  assert(body.includes("Disallow: /"), "robots.txt does not disallow indexing");
});

addCheck("wolf model texture assets are deployed", async () => {
  const model = await request("/models/gray_wolf_from_cotw_game.glb", {
    headers: {
      Range: "bytes=0-1023",
    },
  });
  const modelRange = model.headers.get("content-range") ?? "";
  const modelTotalBytes = Number(modelRange.split("/").at(1) ?? 0);
  const modelSampleBytes = (await model.arrayBuffer()).byteLength;

  assert(model.status === 206, `expected model range 206, got ${model.status}`);
  assert(modelSampleBytes === 1024, `unexpected wolf GLB range size: ${modelSampleBytes}`);
  assert(
    modelTotalBytes > 10_000_000,
    `wolf GLB total size is too small or missing: ${modelRange || "(empty)"}`,
  );

  const texture = await request("/models/gray_wolf_from_cotw_game_texture.png");
  const textureType = texture.headers.get("content-type") ?? "";
  const textureBytes = (await texture.arrayBuffer()).byteLength;

  assert(texture.status === 200, `expected texture 200, got ${texture.status}`);
  assert(textureType.includes("image/png"), `unexpected texture type: ${textureType}`);
  assert(textureBytes > 500_000, `wolf texture is too small: ${textureBytes}`);
});

console.log(`NTRANET production smoke: ${baseUrl}`);

let failed = 0;

for (const check of checks) {
  try {
    await check.run();
    console.log(`[OK] ${check.name}`);
  } catch (error) {
    failed += 1;
    console.error(`[FAIL] ${check.name}: ${error.message}`);
  }
}

if (failed) {
  console.error(`\nResult: ${failed}/${checks.length} checks failed.`);
  process.exitCode = 1;
} else {
  console.log(`\nResult: ${checks.length}/${checks.length} checks passed.`);
}
