import "server-only";

const storeApiUrl = process.env.NTRANET_STORE_API_URL;
const storeToken = process.env.NTRANET_STORE_TOKEN;

export function hasCloudflareStore() {
  return Boolean(storeApiUrl && storeToken);
}

function storeEndpoint(key: string) {
  if (!storeApiUrl) {
    throw new Error("NTRANET_STORE_API_URL is not configured.");
  }

  return `${storeApiUrl.replace(/\/$/, "")}/store/${encodeURIComponent(key)}`;
}

async function storeRequest<T>(
  key: string,
  init?: RequestInit,
  fallback?: T,
) {
  if (!storeToken) {
    throw new Error("NTRANET_STORE_TOKEN is not configured.");
  }

  const response = await fetch(storeEndpoint(key), {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${storeToken}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  if (response.status === 404 && fallback !== undefined) {
    return fallback;
  }

  if (!response.ok) {
    throw new Error(`Cloudflare store request failed: ${response.status}`);
  }

  return (await response.json()) as T;
}

export async function readCloudflareStore<T>(key: string, fallback: T) {
  return storeRequest<T>(key, { method: "GET" }, fallback);
}

export async function writeCloudflareStore<T>(key: string, value: T) {
  return storeRequest<{ ok: boolean }>(key, {
    method: "PUT",
    body: JSON.stringify(value),
  });
}
