import { execFile } from "node:child_process";
import { promisify } from "node:util";

import type { HttpOptions } from "./m3u.ts";

const execFileAsync = promisify(execFile);

const ALLOWED_PROTOCOLS = new Set(["http:", "https:", "rtmp:", "rtmps:", "rtsp:", "rtp:", "udp:"]);

function isAllowedUrl(url: string) {
  try {
    return ALLOWED_PROTOCOLS.has(new URL(url).protocol);
  } catch {
    return false;
  }
}

export async function isPlayable(
  url: string,
  { referrer, userAgent }: HttpOptions,
  timeoutMs = 30_000,
  retries = 4,
) {
  if (!isAllowedUrl(url)) {
    return false;
  }

  const args = [
    "-v",
    "error",
    "-rw_timeout",
    "15000000",
    "-show_entries",
    "stream=codec_type",
    "-of",
    "json",
  ];
  if (userAgent) {
    args.push("-user_agent", userAgent);
  }
  if (referrer) {
    args.push("-referer", referrer);
  }
  args.push(url);

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const { stdout } = await execFileAsync("ffprobe", args, { timeout: timeoutMs });
      const { streams = [] } = JSON.parse(stdout) as { streams?: unknown[] };

      if (streams.length > 0) {
        return true;
      }
    } catch {
      // retry
    }
  }

  return false;
}
