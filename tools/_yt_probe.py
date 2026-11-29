from __future__ import annotations

import json
import re
import urllib.request

URL = "https://music.youtube.com/search?q=daft+punk&hl=ru"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
    "Accept-Language": "ru-RU,ru;q=0.9",
}

request = urllib.request.Request(URL, headers=HEADERS)
html = urllib.request.urlopen(request, timeout=30).read().decode("utf-8", "replace")
index = html.find("initialData.push({path: '/search'")
if index < 0:
    index = html.find('initialData.push({path: "\\/search"')
if index < 0:
    index = html.find("initialData.push({path: '\\/search'")
print("index", index)
chunk = html[index:index + 2000000]
match = re.search(r"data: '((?:[^'\\]|\\.)*)'", chunk, re.S)
print("match", bool(match), "rawlen", len(match.group(1)) if match else 0)
raw = match.group(1)


def jsunescape(value: str) -> str:
    out = []
    index = 0
    while index < len(value):
        char = value[index]
        if char != "\\":
            out.append(char)
            index += 1
            continue
        index += 1
        if index >= len(value):
            break
        escape = value[index]
        if escape == "x":
            out.append(chr(int(value[index + 1:index + 3], 16)))
            index += 3
        elif escape == "u":
            out.append(chr(int(value[index + 1:index + 5], 16)))
            index += 5
        else:
            out.append({"n": "\n", "r": "\r", "t": "\t", "b": "\b", "f": "\f", "v": "\v", "0": "\0"}.get(escape, escape))
            index += 1
    return "".join(out)


data = json.loads(jsunescape(raw))
print("json head", json.dumps(data)[:80])
items = []


def walk(node):
    if isinstance(node, dict):
        renderer = node.get("musicResponsiveListItemRenderer")
        if renderer:
            title = ""
            subtitle = ""
            duration = 0
            thumbs = []
            for column in renderer.get("flexColumns", []):
                text = column.get("musicResponsiveListItemFlexColumnRenderer", {}).get("text", {})
                value = "".join(run.get("text", "") for run in text.get("runs", []))
                if not title:
                    title = value
                elif not subtitle:
                    subtitle = value
            for column in renderer.get("fixedColumns", []):
                text = column.get("musicResponsiveListItemFixedColumnRenderer", {}).get("text", {})
                value = "".join(run.get("text", "") for run in text.get("runs", []))
                if value and not duration:
                    parts = value.split(":")
                    try:
                        if len(parts) == 2:
                            duration = int(parts[0]) * 60 + int(parts[1])
                        elif len(parts) == 3:
                            duration = int(parts[0]) * 3600 + int(parts[1]) * 60 + int(parts[2])
                    except ValueError:
                        pass
            video_id = None

            def find_video(current):
                nonlocal video_id
                if isinstance(current, dict):
                    if "videoId" in current and not video_id:
                        video_id = current["videoId"]
                    for value in current.values():
                        find_video(value)
                elif isinstance(current, list):
                    for value in current:
                        find_video(value)

            find_video(renderer)

            def find_thumbs(current):
                if isinstance(current, dict):
                    if isinstance(current.get("thumbnails"), list):
                        thumbs.extend(current["thumbnails"])
                    for value in current.values():
                        find_thumbs(value)
                elif isinstance(current, list):
                    for value in current:
                        find_thumbs(value)

            find_thumbs(renderer)
            if video_id and title:
                items.append((title, subtitle, duration, video_id, thumbs[-1]["url"] if thumbs else ""))
        for value in node.values():
            walk(value)
    elif isinstance(node, list):
        for value in node:
            walk(value)


walk(data)
print("items", len(items))
for item in items[:10]:
    print(item[0][:70], "|", item[1][:50], "|", item[2], "|", item[3])
