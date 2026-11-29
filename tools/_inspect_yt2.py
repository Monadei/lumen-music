from __future__ import annotations

import json
import re
import urllib.parse
import urllib.request

URL = "https://music.youtube.com/search?hl=ru&gl=RU&q=daft%20punk"
PROXY = "http://127.0.0.1:8899/proxy?url="

request = urllib.request.Request(PROXY + urllib.parse.quote(URL, safe=""), headers={"Accept": "*/*"})
html = urllib.request.urlopen(request, timeout=60).read().decode("utf-8", "replace")
idx = html.find("initialData.push({path: '\\/search'")
print("len", len(html), "idx", idx)
chunk = html[idx:idx + 2500000]
m = re.search(r"data: '((?:[^'\\]|\\.)*)'", chunk)
raw = m.group(1)
print("raw", len(raw))


def decode(value: str) -> str:
    out = []
    i = 0
    mapped = {"n": "\n", "r": "\r", "t": "\t", "b": "\b", "f": "\f", "v": "\v", "0": "\0"}
    while i < len(value):
        ch = value[i]
        if ch != "\\":
            out.append(ch)
            i += 1
            continue
        i += 1
        if i >= len(value):
            break
        esc = value[i]
        if esc == "x":
            out.append(chr(int(value[i + 1:i + 3], 16) or 0))
            i += 3
        elif esc == "u":
            out.append(chr(int(value[i + 1:i + 5], 16) or 0))
            i += 5
        else:
            out.append(mapped.get(esc, esc))
            i += 1
    return "".join(out)


text = decode(raw)
print("decoded", len(text), text[:80])
data = json.loads(text)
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
print("renderers", len(found))
print("keys", sorted(found[0].keys()))
print(json.dumps(found[0], ensure_ascii=False)[:4000])
