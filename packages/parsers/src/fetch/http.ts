import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { promisify } from "node:util";

const DEFAULT_TIMEOUT_MS = Number(process.env.PARSER_TIMEOUT_MS ?? 12000);
const execFileAsync = promisify(execFile);

export class FetchError extends Error {
  constructor(message: string, readonly url: string) {
    super(message);
    this.name = "FetchError";
  }
}

interface FetchRequestOptions {
  headers?: Record<string, string>;
  timeoutMs?: number;
}

const resolveUserAgent = (headers?: Record<string, string>) => {
  return headers?.["user-agent"] ?? process.env.FETCH_USER_AGENT ?? "CircleMonitorBot/0.1";
};

const mergeHeaders = (headers?: Record<string, string>) => {
  const userAgent = resolveUserAgent(headers);
  return {
    "user-agent": userAgent,
    ...(headers ?? {}),
  };
};

const buildCurlArgs = (
  url: string,
  timeoutMs: number,
  headers: Record<string, string>,
  binary: boolean,
) => {
  const maxTimeSeconds = String(Math.max(3, Math.ceil(timeoutMs / 1000)));
  const args = [
    "-L",
    "--fail",
    "--silent",
    "--show-error",
    "--max-time",
    maxTimeSeconds,
  ];

  for (const [key, value] of Object.entries(headers)) {
    args.push("-H", `${key}: ${value}`);
  }

  if (binary) {
    args.push("--output", "-");
  }

  args.push(url);
  return args;
};

const fetchWithFallback = async (
  url: string,
  options: FetchRequestOptions | undefined,
  binary: boolean,
): Promise<string | Buffer> => {
  const timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const headers = mergeHeaders(options?.headers);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers,
      cache: "no-store",
    });
    if (!response.ok) {
      throw new FetchError(`Failed to fetch ${url} with status ${response.status}`, url);
    }

    if (binary) {
      const buffer = Buffer.from(await response.arrayBuffer());
      return buffer;
    }
    return await response.text();
  } catch (error) {
    try {
      const args = buildCurlArgs(url, timeoutMs, headers, binary);
      if (binary) {
        const { stdout } = await execFileAsync("curl", args, { encoding: "buffer", maxBuffer: 64 * 1024 * 1024 });
        return stdout as Buffer;
      }
      const { stdout } = await execFileAsync("curl", args);
      return stdout;
    } catch (curlError) {
      const fetchMessage = error instanceof Error ? error.message : "Unknown fetch error";
      const curlMessage = curlError instanceof Error ? curlError.message : "Unknown curl fallback error";
      throw new FetchError(`${fetchMessage}; curl fallback failed: ${curlMessage}`, url);
    }
  } finally {
    clearTimeout(timeout);
  }
};

export const fetchHtml = async (url: string, options?: FetchRequestOptions): Promise<string> => {
  if (url.startsWith("file://")) {
    const filePath = url.replace("file://", "");
    return readFile(filePath, "utf8");
  }
  const result = await fetchWithFallback(url, options, false);
  return String(result);
};

export const fetchJson = async <T>(url: string, options?: FetchRequestOptions): Promise<T> => {
  const raw = await fetchHtml(url, {
    ...options,
    headers: {
      accept: "application/json, text/plain;q=0.9, */*;q=0.8",
      ...(options?.headers ?? {}),
    },
  });

  try {
    return JSON.parse(raw) as T;
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown JSON parse error";
    throw new FetchError(`Failed to parse JSON response from ${url}: ${message}`, url);
  }
};

export const fetchBinary = async (url: string, options?: FetchRequestOptions): Promise<Buffer> => {
  if (url.startsWith("file://")) {
    const filePath = url.replace("file://", "");
    return readFile(filePath);
  }
  const result = await fetchWithFallback(url, options, true);
  if (Buffer.isBuffer(result)) return result;
  return Buffer.from(result);
};
