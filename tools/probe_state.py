from __future__ import annotations
import json, sys, time
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "tools"))
from ui_test import CDP

cdp = CDP()
cdp.call("Runtime.enable")
print(json.dumps(cdp.eval("""(() => {
  const s = document.querySelector('#catalog-state');
  const list = document.querySelector('#catalog-list');
  return {
    screen: document.querySelector('.screen.is-active')?.dataset.screen,
    source: document.querySelector('.catalog-source.is-active')?.dataset.catalogSource,
    status: s?.className,
    hidden: s?.hidden,
    html: s?.innerHTML.slice(0, 200),
    count: document.querySelector('#catalog-count')?.textContent,
    rows: list?.children.length,
    itemCount: window.__lumenState ? null : undefined,
    stateText: s?.textContent.slice(0, 200),
  };
})()"""), ensure_ascii=False, indent=2))
print(json.dumps(cdp.console(), ensure_ascii=False, indent=2))
