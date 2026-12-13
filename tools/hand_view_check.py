#!/usr/bin/env python3
"""Check of the ring-on-hand view in a real browser (Playwright): the intro move plays once, the hint appears after it,
dragging left and right scrubs the angle and stops at both ends.

  /usr/bin/python3 tools/hand_view_check.py [URL] [OUT_DIR] [--mobile]
Serve the repo first (python3 -m http.server 8494). Writes numbered JPEG shots of the scene and prints what it saw.
"""
import json, os, sys, time
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith("--")]
URL = args[0] if args else "http://127.0.0.1:8494/ring/#v=1"
OUT = args[1] if len(args) > 1 else "/tmp/hand-view-check"
MOBILE = "--mobile" in sys.argv
os.makedirs(OUT, exist_ok=True)
log = {"url": URL, "steps": [], "console": []}

with sync_playwright() as p:
    b = p.chromium.launch(headless=True)
    ctx = b.new_context(**(p.devices["iPhone 13"] if MOBILE else {"viewport": {"width": 1440, "height": 900}}))
    page = ctx.new_page()
    page.on("console", lambda m: m.type in ("error", "warning") and log["console"].append(m.text))
    page.on("pageerror", lambda e: log["console"].append("pageerror: " + str(e)))
    t0 = time.time()
    page.goto(URL)
    scene = page.locator(".scene")
    hint = lambda: page.evaluate("(() => { const h = document.getElementById('hint'); return h.classList.contains('gone') ? '' : h.textContent; })()")

    def shot(name):
        path = os.path.join(OUT, name + ".jpg")
        scene.screenshot(path=path, type="jpeg", quality=88)
        log["steps"].append({"shot": name, "t": round(time.time() - t0, 2), "hint": hint()})

    page.wait_for_timeout(900); shot("01-start")
    page.wait_for_timeout(900); shot("02-intro")
    page.wait_for_timeout(900); shot("03-intro")
    # the hint appears when the intro has ended
    page.wait_for_function("(() => { const h = document.getElementById('hint'); return !h.classList.contains('gone') && /angle/i.test(h.textContent); })()", timeout=20000)
    log["intro_end_s"] = round(time.time() - t0, 2)
    page.wait_for_timeout(300); shot("04-rest")
    box = page.locator("#ring, canvas").first.bounding_box()
    cx, cy, w = box["x"] + box["width"] / 2, box["y"] + box["height"] / 2, box["width"]

    def drag(dx, name, steps=14):
        page.mouse.move(cx, cy); page.mouse.down()
        for i in range(1, steps + 1):
            page.mouse.move(cx + dx * i / steps, cy); page.wait_for_timeout(16)
        page.wait_for_timeout(350); page.mouse.up(); page.wait_for_timeout(700); shot(name)

    if MOBILE:
        log["note"] = "mobile: drag is done with mouse events mapped to pointer events"
    drag(-w * 0.22, "05-left-a-bit")
    drag(-w * 1.5, "06-left-end")
    drag(-w * 1.5, "07-left-end-again")        # must look the same as 06 (clamped, no wrap)
    drag(w * 0.43, "08-middle")
    drag(w * 1.5, "09-right-end")
    drag(w * 1.5, "10-right-end-again")
    b.close()

print(json.dumps(log, indent=1))
