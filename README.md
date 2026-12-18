# dipo (deshittify [iptv-org](https://github.com/iptv-org/iptv))

Processes `m3u` lists (any really, not just from iptv-org) with public streams.

- Removes streams that can't be connected to.
- Removes a possible included EPG that matches less than 5% of channels.

## Requirements

- [ffprobe](https://ffmpeg.org/download.html) must be globally runnable OR next to the `dipo` executable.

## How to use

`dipo list.m3u`

Output is written to `list.clean.m3u`.

If an invalid EPG gets removed, I recommend trying https://iptv-epg.org/guides or https://www.open-epg.com/app/guides.php. Just copy paste the appropriate URL in the format that was in the original m3u file.

## Example

See `deu.m3u` and `deu.clean.m3u` at the project root.

| Before             | After                  |
| ------------------ | ---------------------- |
| 24% broken streams | 0 broken streams       |
| 💥️ EPG             | ✅️ Manual, working EPG |

## Why?

iptv-org publishes lists with wrong EPGs and broken streams. Since they are at least sometimes hostile towards contributors, I think it's best for everybody to deshittify their own lists.
