import { describe, expect, it, vi } from "vitest";

import { clean } from "./clean.ts";
import { parse } from "./m3u.ts";

function createPlaylist(
  count: number,
  header = '#EXTM3U x-tvg-url="https://example.com/guide.xml"',
) {
  const lines = Array.from({ length: count }, (_, index) => [
    `#EXTINF:-1 tvg-id="C${index}.de@SD",Channel ${index}`,
    `https://example.com/${index}.m3u8`,
  ]);

  return parse([header, ...lines.flat()].join("\n"));
}

const allPlayable = async () => true;

describe("clean", () => {
  it("removes unplayable streams", async () => {
    const isPlayable = vi.fn(async (url: string) => !url.includes("/1."));

    const { entries } = await clean(createPlaylist(3, "#EXTM3U"), {
      fetchChannelIds: vi.fn(),
      isPlayable,
    });

    expect(entries.map(({ url }) => url)).toEqual([
      "https://example.com/0.m3u8",
      "https://example.com/2.m3u8",
    ]);
    expect(isPlayable).toHaveBeenCalledTimes(3);
  });

  it("keeps channels that are not 24/7 without probing", async () => {
    const isPlayable = vi.fn(async () => false);
    const playlist = parse(
      [
        "#EXTM3U",
        '#EXTINF:-1 tvg-id="C0.de@SD",Channel 0 [Not 24/7]',
        "https://example.com/0.m3u8",
        '#EXTINF:-1 tvg-id="C1.de@SD",Channel 1',
        "https://example.com/1.m3u8",
      ].join("\n"),
    );

    const { entries } = await clean(playlist, { fetchChannelIds: vi.fn(), isPlayable });

    expect(entries.map(({ url }) => url)).toEqual(["https://example.com/0.m3u8"]);
    expect(isPlayable).toHaveBeenCalledTimes(1);
  });

  it("keeps EPG matching at least 5% of channels", async () => {
    const playlist = createPlaylist(20);

    const { header } = await clean(playlist, {
      fetchChannelIds: async () => new Set(["C0.de"]),
      isPlayable: allPlayable,
    });

    expect(header).toBe(playlist.header);
  });

  it("removes EPG matching less than 5% of channels", async () => {
    const { header } = await clean(createPlaylist(21), {
      fetchChannelIds: async () => new Set(["C0.de"]),
      isPlayable: allPlayable,
    });

    expect(header).toBe("#EXTM3U");
  });

  it("removes EPG that can't be fetched", async () => {
    const { header } = await clean(createPlaylist(1), {
      fetchChannelIds: async () => {
        throw new Error("404");
      },
      isPlayable: allPlayable,
    });

    expect(header).toBe("#EXTM3U");
  });
});
