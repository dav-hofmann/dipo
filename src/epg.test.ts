import { describe, expect, it } from "vitest";

import { extractChannelIds, getEpgUrls, getMatchRatio } from "./epg.ts";

async function* chunked(text: string, size: number) {
  for (let index = 0; index < text.length; index += size) {
    yield text.slice(index, index + size);
  }
}

const XML = `<?xml version="1.0" encoding="UTF-8"?>
<tv>
  <channel id="One.de"><display-name>One</display-name></channel>
  <channel id='Two&amp;Three.de@HD'><display-name>Two</display-name></channel>
  <programme channel="One.de" start="20260101000000 +0000"><title>Show</title></programme>
  <channel id="Four.de"><display-name>Four</display-name></channel>
  <programme channel="Four.de" start="20260101000000 +0000"><title>Show</title></programme>
</tv>`;

describe("getEpgUrls", () => {
  it("collects urls from all attributes", () => {
    expect(getEpgUrls('#EXTM3U x-tvg-url="a, b" url-tvg="c"')).toEqual(["a", "b", "c"]);
    expect(getEpgUrls("#EXTM3U")).toEqual([]);
  });
});

describe("extractChannelIds", () => {
  it.each([1, 7, 1000])("extracts ids with chunk size %i", async (size) => {
    expect(await extractChannelIds(chunked(XML, size))).toEqual(
      new Set(["One.de", "Two&Three.de@HD", "Four.de"]),
    );
  });
});

describe("getMatchRatio", () => {
  const channelIds = new Set(["One.de", "Two.de@HD"]);

  it("matches ignoring feed and case", () => {
    expect(getMatchRatio(["one.de@SD", "Two.de", "Other.de", undefined], channelIds)).toBe(0.5);
  });

  it("returns 0 without channels", () => {
    expect(getMatchRatio([], channelIds)).toBe(0);
  });
});
