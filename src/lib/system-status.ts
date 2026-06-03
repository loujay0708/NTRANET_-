import "server-only";

type IntegrationState = "ready" | "partial" | "missing";

export type IntegrationStatus = {
  id: string;
  title: string;
  state: IntegrationState;
  summary: string;
  present: string[];
  missing: string[];
  nextAction: string;
};

function hasEnv(key: string) {
  return Boolean(process.env[key]?.trim());
}

function envList(keys: string[]) {
  return keys.filter(hasEnv);
}

function missingList(keys: string[]) {
  return keys.filter((key) => !hasEnv(key));
}

function stateFor(required: string[], optionalReady: string[] = []): IntegrationState {
  const requiredPresent = envList(required).length;

  if (requiredPresent === required.length) {
    return "ready";
  }

  if (requiredPresent > 0 || envList(optionalReady).length > 0) {
    return "partial";
  }

  return "missing";
}

function status(
  id: string,
  title: string,
  required: string[],
  summary: string,
  nextAction: string,
  alternatives: string[] = [],
): IntegrationStatus {
  return {
    id,
    title,
    state: stateFor(required, alternatives),
    summary,
    present: envList([...required, ...alternatives]),
    missing: missingList(required),
    nextAction,
  };
}

export function getSystemStatuses() {
  const docsApiRequired = [
    "NTRANET_GOOGLE_DOCS_DOCUMENT_ID",
    "GOOGLE_SERVICE_ACCOUNT_JSON_B64",
  ];
  const hasDocsApi = docsApiRequired.every(hasEnv);
  const hasDocsFallback = hasEnv("NTRANET_GOOGLE_DOCS_HTML_EXPORT_URL");
  const hasConfiguredUsers =
    hasEnv("NTRANET_USERS_B64") || hasEnv("NTRANET_USERS_JSON");
  const hasCoreAuth =
    hasEnv("NTRANET_SESSION_SECRET") &&
    hasEnv("NTRANET_ROOT_ADMIN_EMAIL") &&
    hasConfiguredUsers;
  const hasCloudflareStore =
    hasEnv("NTRANET_STORE_API_URL") && hasEnv("NTRANET_STORE_TOKEN");
  const hasDatabaseStore = hasEnv("DATABASE_URL");

  return [
    {
      id: "core-auth",
      title: "계정 및 세션",
      state: hasCoreAuth ? "ready" : hasConfiguredUsers ? "partial" : "missing",
      summary: "비밀번호 로그인, 대표 관리자 계정, 세션 서명에 필요한 기본 설정입니다.",
      present: envList([
        "NTRANET_SESSION_SECRET",
        "NTRANET_USERS_B64",
        "NTRANET_USERS_JSON",
        "NTRANET_ROOT_ADMIN_EMAIL",
      ]),
      missing: [
        ...missingList(["NTRANET_SESSION_SECRET", "NTRANET_ROOT_ADMIN_EMAIL"]),
        ...(hasConfiguredUsers ? [] : ["NTRANET_USERS_B64 or NTRANET_USERS_JSON"]),
      ],
      nextAction:
        "NTRANET_USERS_B64에는 대표 계정과 운영 계정을 넣고, 대표 이메일은 NTRANET_ROOT_ADMIN_EMAIL로 고정하세요.",
    } satisfies IntegrationStatus,
    status(
      "google-login",
      "Google 로그인",
      ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "GOOGLE_REDIRECT_URI"],
      "학생/교사 Google OAuth 로그인에 필요한 설정입니다.",
      "Google Cloud Console OAuth Client에 https://ntranet.vercel.app/api/auth/google/callback을 등록한 뒤 Client ID/Secret을 Vercel env에 추가하세요.",
    ),
    {
      id: "archive-source",
      title: "Google Docs 아카이브 원문",
      state: hasDocsApi ? "ready" : hasDocsFallback ? "partial" : "missing",
      summary:
        "대외비 원문을 repo에 평문 저장하지 않고 서버에서 불러오는 경로입니다.",
      present: envList([
        ...docsApiRequired,
        "NTRANET_GOOGLE_DOCS_HTML_EXPORT_URL",
        "NTRANET_VAULT_KEY",
      ]),
      missing: hasDocsApi ? [] : missingList(docsApiRequired),
      nextAction:
        "서식 보존을 위해 서비스 계정 JSON을 GOOGLE_SERVICE_ACCOUNT_JSON_B64로 넣고, 원본 Google Doc을 서비스 계정 이메일에 Viewer로 공유하세요.",
    } satisfies IntegrationStatus,
    status(
      "archive-vault",
      "아카이브 암호화",
      ["NTRANET_VAULT_KEY"],
      "Google Docs import가 실패할 때 encrypted vault를 복호화하기 위한 키입니다.",
      "32바이트 base64url 키를 NTRANET_VAULT_KEY에 유지하세요.",
    ),
    {
      id: "persistent-store",
      title: "운영 저장소",
      state: hasCloudflareStore || hasDatabaseStore ? "ready" : "missing",
      summary:
        "회원가입, 감사, 버전, 활성 사용자, 대표 이전 기록을 영구 저장하는 경로입니다.",
      present: envList([
        "NTRANET_STORE_API_URL",
        "NTRANET_STORE_TOKEN",
        "DATABASE_URL",
      ]),
      missing:
        hasCloudflareStore || hasDatabaseStore
          ? []
          : ["NTRANET_STORE_API_URL + NTRANET_STORE_TOKEN or DATABASE_URL"],
      nextAction:
        "Cloudflare Worker/D1 경로를 유지하거나 DATABASE_URL fallback을 설정하세요.",
    } satisfies IntegrationStatus,
    status(
      "mail",
      "인증 메일",
      ["RESEND_API_KEY", "NTRANET_MAIL_FROM"],
      "이메일 인증/알림 발송에 필요한 설정입니다.",
      "Resend API 키와 발신 주소를 설정하세요. Google 로그인만 사용할 경우 낮은 우선순위로 둘 수 있습니다.",
    ),
    status(
      "claude",
      "Claude 아카이브 편집",
      ["ANTHROPIC_API_KEY"],
      "아카이브 하단 챗봇이 문서 HTML을 수정하기 위한 서버 전용 키입니다.",
      "노출됐던 Anthropic 키는 폐기하고 새 키를 ANTHROPIC_API_KEY로만 넣으세요.",
      ["ANTHROPIC_MODEL", "ANTHROPIC_MAX_TOKENS"],
    ),
    status(
      "cron",
      "대회·공모전 자동화",
      ["CRON_SECRET"],
      "Vercel Cron이 대회/공모전 추천 갱신 API를 보호하기 위한 설정입니다.",
      "CRON_SECRET을 production에 유지하고 /api/contests/refresh 호출 헤더와 맞추세요.",
    ),
  ];
}

export function getRuntimeHints() {
  return {
    publicUrl: process.env.NTRANET_PUBLIC_URL ?? "missing",
    googleRedirectUri: process.env.GOOGLE_REDIRECT_URI ?? "missing",
    nodeEnv: process.env.NODE_ENV ?? "unknown",
    vercelEnv: process.env.VERCEL_ENV ?? "local",
  };
}
