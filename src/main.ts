import { readFile, writeFile } from "node:fs/promises";
import { format, parse as parsePath } from "node:path";

import { clean } from "./clean.ts";
import { fetchChannelIds } from "./epg.ts";
import { parse, serialize } from "./m3u.ts";
import { isPlayable } from "./probe.ts";

async function main() {
  const [input] = process.argv.slice(2);
  if (!input) {
    console.error("Usage: dipo <list.m3u>");
    process.exitCode = 1;
    return;
  }

  const { dir, ext, name } = parsePath(input);
  const output = format({ dir, base: `${name}.clean${ext}` });

  const playlist = parse(await readFile(input, "utf8"));
  const cleaned = await clean(playlist, {
    fetchChannelIds,
    isPlayable,
    log: (message) => console.error(message),
  });
  await writeFile(output, serialize(cleaned));

  console.error(`Written to ${output}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
