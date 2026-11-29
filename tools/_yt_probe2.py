from __future__ import annotations

import json
import re
import urllib.request

URL = "https://music.youtube.com/search?q=daft+punk&hl=ru"
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
    "Accept-Language": "ru-RU,ru;q=0.9",
}
html = urllib.request.urlopen(urllib.request.Request(URL, headers=HEADERS), timeout=30).read().decode("utf-8", "replace")
index = html.find("initialData.push({path: '/search'")
chunk = html[index:index + 2000000]
raw = re.search(r"data: '((?:[^'\\]|\\.)*)'", chunk, re.S).group(1)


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
found = []


def walk(node):
    if isinstance(node, dict):
        if "musicResponsiveListItemRenderer" in node:
            found.append(node["musicResponsiveListItemRenderer"])
        for value in node.values():
            walk(value)
    elif isinstance(node, list):
        for value in node:
            walk(value)


walk(data)
print("total", len(found))
for renderer in found[:3]:
    print("=" * 60)
    print(json.dumps(renderer.get("flexColumns"), ensure_ascii=False, indent=1)[:4000])
    print("fixed", json.dumps(renderer.get("fixedColumns"), ensure_ascii=False)[:1000])
    print("itemRun", json.dumps(renderer.get("overlay"), ensure_ascii=False)[:300])
