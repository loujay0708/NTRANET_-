import "server-only";

type IntegrationState = "ready" | "partial" | "missing";
type IntegrationImpact = "critical" | "recommended" | "optional";
type ArchiveSourceMode =
  | "google-docs-api"
  | "html-export-fallback"
  | "encrypted-vault-fallback"
  | "unavailable";

export type IntegrationStatus = {
  id: string;
  title: string;
  state: IntegrationState;
  impact: IntegrationImpact;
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

function hasAnyEnv(keys: string[]) {
  return keys.some(hasEnv);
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
  impact: IntegrationImpact = "recommended",
): IntegrationStatus {
  return {
    id,
    title,
    state: stateFor(required, alternatives),
    impact,
    summary,
    present: envList([...required, ...alternatives]),
    missing: missingList(required),
    nextAction,
  };
}

function getArchiveSourceMode(): ArchiveSourceMode {
  const hasDocsDocumentRef = hasAnyEnv([
    "NTRANET_GOOGLE_DOCS_DOCUMENT_ID",
    "NTRANET_GOOGLE_DOCS_HTML_EXPORT_URL",
  ]);
  const hasDocsServiceAccount = hasAnyEnv([
    "GOOGLE_SERVICE_ACCOUNT_JSON_B64",
    "GOOGLE_SERVICE_ACCOUNT_JSON",
  ]);

  if (hasDocsDocumentRef && hasDocsServiceAccount) {
    return "google-docs-api";
  }

  if (hasEnv("NTRANET_GOOGLE_DOCS_HTML_EXPORT_URL")) {
    return "html-export-fallback";
  }

  if (hasEnv("NTRANET_VAULT_KEY")) {
    return "encrypted-vault-fallback";
  }

  return "unavailable";
}

function archiveSourceModeCopy(mode: ArchiveSourceMode) {
  switch (mode) {
    case "google-docs-api":
      return {
        label: "Google Docs API",
        summary:
          "서비스 계정으로 원본 Google Docs를 서버에서 직접 읽습니다. 탭과 서식 보존에 가장 적합한 모드입니다.",
      };
    case "html-export-fallback":
      return {
        label: "HTML export fallback",
        summary:
          "Google Docs HTML export URL로 원문을 읽습니다. 서비스 계정 API보다 제어와 서식 보존이 제한됩니다.",
      };
    case "encrypted-vault-fallback":
      return {
        label: "Encrypted vault fallback",
        summary:
          "repo 안의 암호화 vault를 서버 키로 복호화합니다. 네트워크 장애 시 최후 fallback입니다.",
      };
    case "unavailable":
      return {
        label: "Unavailable",
        summary: "원문 import 경로가 아직 구성되지 않았습니다.",
      };
  }
}

export function getSystemStatuses() {
  const archiveSourceMode = getArchiveSourceMode();
  const archiveSourceCopy = archiveSourceModeCopy(archiveSourceMode);
  const hasDocsApi = archiveSourceMode === "google-docs-api";
  const hasArchiveSource = archiveSourceMode !== "unavailable";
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
      impact: "critical",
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
      [],
      "critical",
    ),
    {
      id: "archive-source",
      title: "Google Docs 아카이브 원문",
      state: hasDocsApi ? "ready" : hasArchiveSource ? "partial" : "missing",
      impact: hasArchiveSource ? "recommended" : "critical",
      summary: `현재 원문 경로는 ${archiveSourceCopy.label}입니다. ${archiveSourceCopy.summary}`,
      present: envList([
        "NTRANET_GOOGLE_DOCS_DOCUMENT_ID",
        "GOOGLE_SERVICE_ACCOUNT_JSON_B64",
        "GOOGLE_SERVICE_ACCOUNT_JSON",
        "NTRANET_GOOGLE_DOCS_HTML_EXPORT_URL",
        "NTRANET_VAULT_KEY",
      ]),
      missing: hasDocsApi
        ? []
        : [
            ...(hasAnyEnv([
              "NTRANET_GOOGLE_DOCS_DOCUMENT_ID",
              "NTRANET_GOOGLE_DOCS_HTML_EXPORT_URL",
            ])
              ? []
              : ["NTRANET_GOOGLE_DOCS_DOCUMENT_ID or NTRANET_GOOGLE_DOCS_HTML_EXPORT_URL"]),
            ...(hasAnyEnv([
              "GOOGLE_SERVICE_ACCOUNT_JSON_B64",
              "GOOGLE_SERVICE_ACCOUNT_JSON",
            ])
              ? []
              : ["GOOGLE_SERVICE_ACCOUNT_JSON_B64 or GOOGLE_SERVICE_ACCOUNT_JSON"]),
          ],
      nextAction:
        "서식 보존을 위해 서비스 계정 JSON을 GOOGLE_SERVICE_ACCOUNT_JSON_B64로 넣고, 원본 Google Doc을 서비스 계정 이메일에 Viewer로 공유하세요.",
    } satisfies IntegrationStatus,
    status(
      "archive-gate",
      "아카이브 진입 게이트",
      ["NTRANET_ARCHIVE_PASSPHRASE"],
      "이스터에그 후 서버에서 암호를 검증하고 HttpOnly gate cookie를 발급하기 위한 설정입니다.",
      "운영에서는 기본 암호 대신 NTRANET_ARCHIVE_PASSPHRASE를 별도 값으로 설정하세요.",
      [],
      "critical",
    ),
    status(
      "archive-vault",
      "아카이브 암호화",
      ["NTRANET_VAULT_KEY"],
      "Google Docs import가 실패할 때 encrypted vault를 복호화하기 위한 키입니다.",
      "32바이트 base64url 키를 NTRANET_VAULT_KEY에 유지하세요.",
      [],
      "critical",
    ),
    {
      id: "persistent-store",
      title: "운영 저장소",
      state: hasCloudflareStore || hasDatabaseStore ? "ready" : "missing",
      impact: "critical",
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
      [],
      "optional",
    ),
    status(
      "archive-ai",
      "아카이브 AI 편집",
      ["ANTHROPIC_API_KEY"],
      "아카이브 하단 챗봇이 문서 HTML을 수정하기 위한 AI provider입니다. 운영에서는 Anthropic 키를 권장하고, 로컬에서는 LOCAL_LLM_URL/LOCAL_LLM_MODEL fallback도 사용할 수 있습니다.",
      "노출됐던 Anthropic 키는 폐기하고 새 키를 ANTHROPIC_API_KEY로만 넣으세요. 개발 PC에서는 LOCAL_LLM_URL/LOCAL_LLM_MODEL로 fallback을 켤 수 있습니다.",
      [
        "ANTHROPIC_MODEL",
        "ANTHROPIC_MAX_TOKENS",
        "LOCAL_LLM_URL",
        "LOCAL_LLM_MODEL",
      ],
      "recommended",
    ),
    status(
      "cron",
      "대회·공모전 자동화",
      ["CRON_SECRET"],
      "Vercel Cron이 대회/공모전 추천 갱신 API를 보호하기 위한 설정입니다.",
      "CRON_SECRET을 production에 유지하고 /api/contests/refresh 호출 헤더와 맞추세요.",
      [],
      "critical",
    ),
    status(
      "healthcheck",
      "외부 상태 점검",
      ["NTRANET_HEALTHCHECK_TOKEN"],
      "재부팅/배포 이후 /api/system/health를 외부 모니터가 안전하게 확인하기 위한 토큰입니다.",
      "외부 모니터링을 붙일 경우 NTRANET_HEALTHCHECK_TOKEN을 설정하고 Authorization Bearer로 호출하세요.",
      [],
      "critical",
    ),
    status(
      "local-cardnews-ai",
      "로컬 카드뉴스 AI",
      ["LOCAL_LLM_URL", "LOCAL_LLM_MODEL"],
      "Masterclass 카드뉴스 문구 생성을 위한 PC 로컬 LLM 설정입니다. 운영 인트라넷의 필수 의존성은 아닙니다.",
      "재부팅 후 카드뉴스를 다시 생성해야 할 때만 Ollama/LM Studio를 켜고 npm run ops:check로 확인하세요.",
      ["LOCAL_LLM_PROVIDER", "LOCAL_LLM_TIMEOUT_MS"],
      "optional",
    ),
    status(
      "comfyui",
      "ComfyUI 배경 생성",
      ["COMFYUI_API_URL"],
      "카드뉴스 배경 이미지를 로컬에서 생성하기 위한 선택 기능입니다. 꺼져 있어도 텍스트 카드뉴스는 동작합니다.",
      "배경 생성이 필요할 때 COMFYUI_ENABLE=1, COMFYUI_WORKFLOW_PATH를 설정하고 ComfyUI를 켜세요.",
      ["COMFYUI_ENABLE", "COMFYUI_WORKFLOW_PATH"],
      "optional",
    ),
  ];
}

export function getRuntimeHints() {
  const archiveSourceMode = getArchiveSourceMode();
  const archiveSourceCopy = archiveSourceModeCopy(archiveSourceMode);

  return {
    publicUrl: process.env.NTRANET_PUBLIC_URL ?? "missing",
    googleRedirectUri: process.env.GOOGLE_REDIRECT_URI ?? "missing",
    archiveSourceMode: archiveSourceCopy.label,
    archiveSourceSummary: archiveSourceCopy.summary,
    nodeEnv: process.env.NODE_ENV ?? "unknown",
    vercelEnv: process.env.VERCEL_ENV ?? "local",
    localLlmUrl: process.env.LOCAL_LLM_URL ?? "http://127.0.0.1:11434",
    comfyUrl: process.env.COMFYUI_API_URL ?? "http://127.0.0.1:8188",
  };
}
