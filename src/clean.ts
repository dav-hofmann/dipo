import { EPG_ATTRIBUTES, getEpgUrls, getMatchRatio } from "./epg.ts";
import {
  type Entry,
  type HttpOptions,
  type Playlist,
  getHttpOptions,
  getName,
  getTvgId,
  removeAttributes,
} from "./m3u.ts";

export const MIN_EPG_MATCH_RATIO = 0.05;

export type CleanOptions = {
  fetchChannelIds: (url: string) => Promise<Set<string>>;
  isPlayable: (url: string, httpOptions: HttpOptions) => Promise<boolean>;
  concurrency?: number;
  log?: (message: string) => void;
};

async function filterPlayable(
  entries: Entry[],
  { concurrency = 16, isPlayable, log = () => {} }: CleanOptions,
) {
  const results = Array.from<boolean>({ length: entries.length });
  let next = 0;
  let done = 0;

  const worker = async () => {
    while (next < entries.length) {
      const index = next++;
      const entry = entries[index]!;
      const name = getName(entry);
      results[index] =
        name.toLocaleLowerCase().includes("not 24/7") ||
        (await isPlayable(entry.url, getHttpOptions(entry)));
      log(`[${++done}/${entries.length}] ${results[index] ? "OK  " : "FAIL"} ${name}`);
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, entries.length) }, worker));

  return entries.filter((_, index) => results[index]);
}

async function getEpgChannelIds(urls: string[], { fetchChannelIds, log = () => {} }: CleanOptions) {
  const ids = new Set<string>();

  for (const url of urls) {
    try {
      const urlIds = await fetchChannelIds(url);
      log(`EPG ${url}: ${urlIds.size} channels`);
      urlIds.forEach((id) => ids.add(id));
    } catch (error) {
      log(`EPG ${url}: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  return ids;
}

export async function clean(
  { entries, header }: Playlist,
  options: CleanOptions,
): Promise<Playlist> {
  const { log = () => {} } = options;

  const playable = await filterPlayable(entries, options);
  log(`Kept ${playable.length} of ${entries.length} streams`);

  const epgUrls = getEpgUrls(header);
  if (epgUrls.length === 0) {
    return { entries: playable, header };
  }

  const channelIds = await getEpgChannelIds(epgUrls, options);
  const ratio = getMatchRatio(playable.map(getTvgId), channelIds);
  log(`EPG matches ${(ratio * 100).toFixed(1)}% of channels`);
  if (ratio >= MIN_EPG_MATCH_RATIO) {
    return { entries: playable, header };
  }

  log("Removing EPG");
  return { entries: playable, header: removeAttributes(header, EPG_ATTRIBUTES) };
}
