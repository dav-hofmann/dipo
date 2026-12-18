import { describe, expect, it } from "vitest";

import {
  getAttribute,
  getHttpOptions,
  getName,
  getTvgId,
  parse,
  removeAttributes,
  serialize,
} from "./m3u.ts";

const UA = "Mozilla/5.0 (X11; Linux x86_64)";

const TEXT = `#EXTM3U x-tvg-url="https://example.com/guide.xml.gz"
#EXTINF:-1 tvg-id="One.de@SD" tvg-logo="https://example.com/one.png" group-title="General",One, the channel (720p)
https://example.com/one.m3u8

#EXTINF:-1 tvg-id="" http-user-agent="${UA}" group-title="Movies",Two
#EXTVLCOPT:http-referrer=https://example.com/
https://example.com/two.m3u8
`;

describe("parse", () => {
  it("parses header and entries", () => {
    const { entries, header } = parse(TEXT);

    expect(header).toBe('#EXTM3U x-tvg-url="https://example.com/guide.xml.gz"');
    expect(entries).toHaveLength(2);
    expect(entries[1]!.lines).toHaveLength(2);
    expect(entries[1]!.url).toBe("https://example.com/two.m3u8");
  });

  it("adds missing header", () => {
    expect(parse("#EXTINF:-1,One\nhttps://example.com/one.m3u8").header).toBe("#EXTM3U");
  });

  it("handles CRLF", () => {
    expect(parse(TEXT.replaceAll("\n", "\r\n"))).toEqual(parse(TEXT));
  });
});

describe("serialize", () => {
  it("round-trips", () => {
    const playlist = parse(TEXT);

    expect(parse(serialize(playlist))).toEqual(playlist);
  });
});

describe("attributes", () => {
  it("reads attributes", () => {
    expect(getAttribute(TEXT, "x-tvg-url")).toBe("https://example.com/guide.xml.gz");
    expect(getAttribute(TEXT, "tvg-url")).toBeUndefined();
  });

  it("removes attributes", () => {
    expect(
      removeAttributes('#EXTM3U x-tvg-url="a" url-tvg="b" foo="c"', ["x-tvg-url", "url-tvg"]),
    ).toBe('#EXTM3U foo="c"');
  });
});

describe("entry helpers", () => {
  const [one, two] = parse(TEXT).entries;

  it("reads tvg-id", () => {
    expect(getTvgId(one!)).toBe("One.de@SD");
    expect(getTvgId(two!)).toBeUndefined();
  });

  it("reads name", () => {
    expect(getName(one!)).toBe("One, the channel (720p)");
    expect(getName({ lines: [], url: "https://example.com" })).toBe("https://example.com");
  });

  it("reads http options", () => {
    expect(getHttpOptions(one!)).toEqual({ referrer: undefined, userAgent: undefined });
    expect(getHttpOptions(two!)).toEqual({ referrer: "https://example.com/", userAgent: UA });
  });
});
