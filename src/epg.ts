import { Readable, compose } from "node:stream";
import { createGunzip } from "node:zlib";

import { getAttribute } from "./m3u.ts";

export const EPG_ATTRIBUTES = ["x-tvg-url", "url-tvg", "tvg-url"];

const CHANNEL_PATTERN = /<channel\s[^>]*?\bid=(["'])(.*?)\1/g;

const XML_ENTITIES: Record<string, string> = {
  amp: "&",
  apos: "'",
  gt: ">",
  lt: "<",
  quot: '"',
};

export function getEpgUrls(header: string) {
  return EPG_ATTRIBUTES.flatMap((name) => getAttribute(header, name)?.split(",") ?? [])
    .map((url) => url.trim())
    .filter(Boolean);
}

function decodeXml(text: string) {
  return text.replace(/&(amp|apos|gt|lt|quot);/g, (_, entity: string) => XML_ENTITIES[entity]!);
}

export async function extractChannelIds(chunks: AsyncIterable<string>) {
  const ids = new Set<string>();
  let buffer = "";

  for await (const chunk of chunks) {
    buffer += chunk;
    for (const [, , id] of buffer.matchAll(CHANNEL_PATTERN)) {
      ids.add(decodeXml(id!));
    }

    // XMLTV lists all channels before programmes
    if (buffer.includes("<programme")) {
      break;
    }

    buffer = buffer.slice(buffer.lastIndexOf("<"));
  }

  return ids;
}

async function* readText(body: AsyncIterable<Uint8Array>) {
  const iterator = body[Symbol.asyncIterator]();
  const first = await iterator.next();
  if (first.done) {
    return;
  }

  const raw = Readable.from(
    (async function* () {
      yield first.value;
      // for-await calls iterator.return() on early exit, which cancels the response body
      for await (const chunk of { [Symbol.asyncIterator]: () => iterator }) {
        yield chunk;
      }
    })(),
  );
  const isGzip = first.value[0] === 0x1f && first.value[1] === 0x8b;
  const decoded = isGzip ? compose(raw, createGunzip()) : raw;
  decoded.setEncoding("utf8");

  yield* decoded as AsyncIterable<string>;
}

export async function fetchChannelIds(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (!response.ok || !response.body) {
    throw new Error(`Failed to fetch EPG ${url}: ${response.status}`);
  }

  return extractChannelIds(readText(response.body));
}

function stripFeed(id: string) {
  return id.split("@")[0]!.toLowerCase();
}

export function getMatchRatio(tvgIds: (string | undefined)[], channelIds: Set<string>) {
  if (tvgIds.length === 0) {
    return 0;
  }

  const normalizedChannelIds = new Set([...channelIds].map(stripFeed));
  const matches = tvgIds.filter((id) => id && normalizedChannelIds.has(stripFeed(id))).length;

  return matches / tvgIds.length;
}
