export type Entry = {
  lines: string[];
  url: string;
};

export type Playlist = {
  entries: Entry[];
  header: string;
};

export type HttpOptions = {
  referrer?: string;
  userAgent?: string;
};

export function parse(text: string): Playlist {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const header = lines[0]?.startsWith("#EXTM3U") ? lines.shift()! : "#EXTM3U";

  const entries: Entry[] = [];
  let pending: string[] = [];
  for (const line of lines) {
    if (line.startsWith("#")) {
      pending.push(line);
    } else {
      entries.push({ lines: pending, url: line });
      pending = [];
    }
  }

  return { entries, header };
}

export function serialize({ entries, header }: Playlist) {
  return [header, ...entries.flatMap(({ lines, url }) => [...lines, url])].join("\n") + "\n";
}

export function getAttribute(line: string, name: string) {
  return new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(line)?.[1];
}

export function removeAttributes(line: string, names: string[]) {
  return names.reduce(
    (result, name) => result.replace(new RegExp(`\\s+${name}="[^"]*"`, "g"), ""),
    line,
  );
}

function getExtinf({ lines }: Entry) {
  return lines.find((line) => line.startsWith("#EXTINF:"));
}

export function getTvgId(entry: Entry) {
  const extinf = getExtinf(entry);
  return extinf ? getAttribute(extinf, "tvg-id") || undefined : undefined;
}

export function getName(entry: Entry) {
  const extinf = getExtinf(entry);
  const name = extinf && /^#EXTINF:-?\d+(?:\s+[\w-]+="[^"]*")*\s*,(.*)$/.exec(extinf)?.[1];
  return name || entry.url;
}

export function getHttpOptions(entry: Entry): HttpOptions {
  const extinf = getExtinf(entry);
  const getOption = (name: string) =>
    entry.lines
      .find((line) => line.startsWith(`#EXTVLCOPT:${name}=`))
      ?.slice(`#EXTVLCOPT:${name}=`.length) ||
    (extinf && getAttribute(extinf, name)) ||
    undefined;

  return {
    referrer: getOption("http-referrer"),
    userAgent: getOption("http-user-agent"),
  };
}
