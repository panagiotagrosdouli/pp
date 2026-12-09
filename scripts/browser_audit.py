#!/usr/bin/env python3
"""Real Chromium smoke audit of Next.js static export; no fake screenshots.

The script serves out/ through a local HTTP server and checks all sitemap URLs at
320, 390, 768, 1280 and 1440 CSS pixels. It only records the build actually tested.
"""
from __future__ import annotations

import re
import json
import os
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, unquote
import xml.etree.ElementTree as ET

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "out"
TARGET = ROOT / "docs" / "screenshots"
SIZES = {"small-mobile": 320, "mobile": 390, "tablet": 768, "laptop": 1280, "desktop": 1440}
CAPTURE = {
    "/": "home",
    "/projects/": "projects",
    "/research/": "research",
    "/about/": "about",
    "/cv/": "cv",
    "/contact/": "contact",
    "/projects/diploma-thesis/": "diploma-thesis",
}


class LocalHandler(SimpleHTTPRequestHandler):
    def translate_path(self, path: str) -> str:
        parsed = urlparse(path).path
        prefix = "/pp"
        if parsed == prefix or parsed.startswith(prefix + "/"):
            parsed = parsed[len(prefix):] or "/"
        # The static Next.js export writes routes as directory/index.html.
        if parsed.endswith("/"):
            parsed += "index.html"
        return super().translate_path(parsed)
    def log_message(self, fmt: str, *args: object) -> None:
        return


def routes_from_sitemap() -> list[str]:
    sitemap = OUT / "sitemap.xml"
    if not sitemap.exists():
        raise FileNotFoundError("out/sitemap.xml is required before browser auditing")
    tree = ET.parse(sitemap)
    locs = [x.text for x in tree.findall(".//{*}loc") if x.text]
    routes: set[str] = {"/"}
    for url in locs:
        parsed = urlparse(url)
        path = parsed.path
        if path.startswith("/pp/"):
            path = path[len("/pp"):]
        routes.add(path if path.endswith("/") else path + "/")
    return sorted(routes)


def assert_scene_clear(page, stage: str, failures: list[str]) -> None:
    host = page.locator(".pg-campus-render")
    drone = host.get_attribute("data-drone-collision")
    camera = host.get_attribute("data-camera-collision")
    frames = host.get_attribute("data-collision-frames")
    if drone is None or camera is None or frames is None:
        failures.append(f"cinematic [{stage}] collision telemetry is missing")
        return
    if drone != "none":
        failures.append(f"cinematic [{stage}] drone intersects {drone}")
    if camera != "none":
        failures.append(f"cinematic [{stage}] camera intersects {camera}")
    if int(frames) != 0:
        failures.append(f"cinematic [{stage}] observed {frames} collision frames")


def dismiss_initial_intro(page) -> None:
    """Dismiss the automatic first-visit experience for independent page checks."""
    page.wait_for_function("() => document.documentElement.dataset.cinematicIntroReady === 'true'", timeout=10000)
    if page.get_by_role("dialog", name="A journey through robotics").is_visible():
        page.get_by_role("button", name="Continue to portfolio").click()
    elif page.locator(".pg-campus-flight .pg-flight-skip, .pg-opening-cover .pg-loading-skip").count():
        page.locator(".pg-campus-flight .pg-flight-skip, .pg-opening-cover .pg-loading-skip").last.click()
    elif page.locator(".pg-intro-overlay").count():
        page.get_by_role("button", name="Continue to portfolio").click()
    page.get_by_role("heading", name="Panagiota Grosdouli", exact=True).wait_for(state="visible", timeout=10000)
    page.wait_for_function("() => !document.querySelector('.pg-opening-cover,.pg-campus-render,.pg-intro-overlay,.pg-reduced-summary')", timeout=10000)


def main() -> int:
    if not OUT.exists():
        raise FileNotFoundError("Static build missing; run npm run build first")
    TARGET.mkdir(parents=True, exist_ok=True)
    tested_commit = os.environ.get("TESTED_COMMIT", "local-unverified-commit")
    handler = partial(LocalHandler, directory=str(OUT))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{server.server_port}/pp"
    routes = routes_from_sitemap()
    failures: list[str] = []
    summary: list[dict[str, object]] = []
    page_count = 0
    performance: dict[str, float] = {}
    removed_robot_assets = (
        ROOT / "components/portfolio/PortfolioMission.tsx",
        ROOT / "data/rosie600-cycle.json",
        ROOT / "public/models/rosie-600",
    )
    for path in removed_robot_assets:
        if path.exists():
            failures.append(f"removed Rosie visualization artifact remains: {path.relative_to(ROOT)}")

    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(
                headless=True,
                executable_path=os.environ.get("CHROMIUM_EXECUTABLE_PATH"),
                args=["--no-sandbox", "--disable-dev-shm-usage"],
            )
            for route in routes:
                for name, width in SIZES.items():
                    print(f"[route] {route} {name} ({width}px)", flush=True)
                    page = browser.new_page(viewport={"width": width, "height": 860}, device_scale_factor=1, reduced_motion="reduce")
                    # The route matrix measures page controls, not the first-visit
                    # onboarding overlay. Dedicated tests below cover that flow.
                    errors: list[str] = []
                    page.on("pageerror", lambda exc: errors.append(str(exc)))
                    response = None
                    try:
                        response = page.goto(origin + route + ("?view=portfolio" if route == "/" else ""), wait_until="domcontentloaded", timeout=25000)
                        if route == "/":
                            dismiss_initial_intro(page)
                        page.wait_for_timeout(170)
                        navigation_metrics = page.evaluate("""() => {
                          const nav = performance.getEntriesByType('navigation')[0];
                          const paint = performance.getEntriesByType('paint');
                          return {
                            dom_content_loaded_ms: nav ? Math.round(nav.domContentLoadedEventEnd) : 0,
                            first_contentful_paint_ms: Math.round(paint.find(entry => entry.name === 'first-contentful-paint')?.startTime || 0)
                          };
                        }""")
                        # Do not let an offscreen lazy image hold up the whole route matrix.
                        # Loaded images are decoded before capture; incomplete images are
                        # checked below and remain visible as browser-rendered placeholders.
                        page.locator("img").evaluate_all("(imgs) => Promise.all(imgs.filter(img => img.complete && img.naturalWidth > 0).map(img => img.decode().catch(() => undefined)))")
                        status = response.status if response else 0
                        h1 = page.locator("h1").count()
                        title = page.title()
                        if "the magic of panagiota" in page.locator("html").inner_html().lower():
                            failures.append(f"{route} [{width}] retired branding remains in page text or metadata")
                        if "rosie 600" in page.locator("body").inner_text().lower():
                            failures.append(f"{route} [{width}] removed Rosie 600 visualization remains in rendered content")
                        if route == "/research/":
                            projects = page.locator("section.pg-research-study h2").all_text_contents()
                            if page.locator(".research-evidence-record").count() != 4:
                                failures.append(f"{route} [{width}] expected four documented evidence records")
                            if projects != ["Trajectory Prediction of Vulnerable Road Users at Smart Intersections for Road Safety and Autonomous Driving Applications", "DynNav"]:
                                failures.append(f"{route} [{width}] expected only the diploma thesis and DynNav, found {projects}")
                        scroll_width = page.evaluate("document.documentElement.scrollWidth")
                        viewport_width = page.evaluate("window.innerWidth")
                        broken_images = page.locator("img").evaluate_all(
                            "(els) => els.filter(img => img.complete && img.naturalWidth === 0).map(img => img.currentSrc || img.src)"
                        )
                        # Check the emitted static files, not merely the content registry.
                        for href in page.locator("a[href]").evaluate_all("(links) => links.map(a => a.href)"):
                            parsed = urlparse(href)
                            if parsed.netloc != urlparse(origin).netloc or not parsed.path.startswith("/pp/"):
                                continue
                            relative = unquote(parsed.path[len("/pp/"):])
                            candidate = OUT / relative
                            if not (candidate.is_file() or (candidate / "index.html").is_file() or candidate.with_suffix(".html").is_file()):
                                failures.append(f"{route} [{width}] missing internal target: {parsed.path}")
                        if status != 200: failures.append(f"{route} [{width}] HTTP {status}")
                        if h1 != 1: failures.append(f"{route} [{width}] expected one h1, got {h1}")
                        if not title: failures.append(f"{route} [{width}] missing document title")
                        if scroll_width > viewport_width + 3: failures.append(f"{route} [{width}] horizontal overflow: {scroll_width} > {viewport_width}")
                        if broken_images: failures.append(f"{route} [{width}] image load failures: {broken_images[:3]}")
                        if errors: failures.append(f"{route} [{width}] JavaScript errors: {errors[:2]}")
                        if name in ("mobile", "desktop"):
                            slug = route.strip("/").replace("/", "-") or "home"
                            page.screenshot(path=str(TARGET / f"visual-{slug}-{name}-initial.png"), full_page=True, animations="disabled")
                        if route in CAPTURE and name in ("mobile", "desktop"):
                            page.screenshot(path=str(TARGET / f"{CAPTURE[route]}-{name}.png"), full_page=True, animations="disabled")
                        toggle = page.get_by_role("button", name="Dark mode")
                        if toggle.count() != 1:
                            failures.append(f"{route} [{width}] missing theme toggle")
                        else:
                            original = page.evaluate("document.documentElement.dataset.theme")
                            toggle.click()
                            expected = "light" if original == "dark" else "dark"
                            if page.evaluate("document.documentElement.dataset.theme") != expected:
                                failures.append(f"{route} [{width}] theme toggle failed")
                            page.reload(wait_until="domcontentloaded")
                            if page.evaluate("document.documentElement.dataset.theme") != expected:
                                failures.append(f"{route} [{width}] theme persistence failed")
                        if name in ("mobile", "desktop"):
                            slug = route.strip("/").replace("/", "-") or "home"
                            page.screenshot(path=str(TARGET / f"visual-{slug}-{name}-alternate.png"), full_page=True, animations="disabled")
                        search = page.get_by_role("button", name="Search portfolio")
                        search.click()
                        dialog = page.get_by_role("dialog")
                        dialog.wait_for(state="visible")
                        dialog.get_by_role("textbox", name="Find a page").fill("thesis")
                        if not dialog.get_by_role("link", name="Diploma thesis").is_visible():
                            failures.append(f"{route} [{width}] portfolio search failed")
                        page.keyboard.press("Escape")
                        dialog.wait_for(state="hidden")
                        page.get_by_role("button", name="Ask my portfolio", exact=True).click()
                        dialog.wait_for(state="visible")
                        dialog.get_by_role("textbox", name="Ask a question").fill("thesis grade")
                        dialog.get_by_role("button", name="Ask", exact=True).click()
                        if not dialog.get_by_text("The diploma thesis was graded 10/10.", exact=True).is_visible():
                            failures.append(f"{route} [{width}] documented answer missing")
                        page.keyboard.press("Escape")
                        dialog.wait_for(state="hidden")
                        page.keyboard.press("Control+k")
                        dialog.wait_for(state="visible")
                        page.keyboard.press("Escape")
                        dialog.wait_for(state="hidden")
                        if route == "/":
                            page.keyboard.press("Tab")
                            if not page.evaluate("Boolean(document.activeElement && (document.activeElement.matches('a,button,input')))"):
                                failures.append(f"{route} [{width}] first keyboard focus is not interactive")
                        summary.append({"route": route, "viewport": width, "http": status, "h1": h1, "overflow_px": max(scroll_width-viewport_width,0), "page_errors": len(errors), "broken_images": len(broken_images), **navigation_metrics})
                        page_count += 1
                    except Exception as exc:
                        failures.append(f"{route} [{width}] browser exception: {exc}")
                    finally:
                        page.close()
            # Compare the three genuine homepage directions in the same Chromium run.
            # The preview uses the repository's original portrait and real project assets;
            # all project artwork retains its explicit provenance caption.
            preview = ROOT / "docs" / "design-previews" / "homepage-previews.html"
            for variant in ("editorial", "scientific", "hybrid"):
                page = browser.new_page(viewport={"width": 1440, "height": 1100}, device_scale_factor=1, reduced_motion="reduce")
                try:
                    page.goto(preview.as_uri() + f"?v={variant}", wait_until="domcontentloaded", timeout=25000)
                    page.locator("img").evaluate_all("(imgs) => Promise.all(imgs.filter(img => img.complete && img.naturalWidth > 0).map(img => img.decode().catch(() => undefined)))")
                    page.screenshot(path=str(TARGET / f"preview-{variant}.png"), full_page=True, animations="disabled")
                finally:
                    page.close()

            # Exercise the cinematic SLAM controls at desktop and mobile widths.
            # The renderer and simulation must be removed after portfolio handoff.
            for name, width in (("desktop", 1440), ("mobile", 390)):
                page = browser.new_page(viewport={"width": width, "height": 860}, device_scale_factor=1, reduced_motion="no-preference")
                errors: list[str] = []
                page.on("pageerror", lambda exc: errors.append(str(exc)))
                try:
                    response = page.goto(origin + "/", wait_until="domcontentloaded", timeout=25000)
                    dismiss_initial_intro(page)
                    if not response or response.status != 200:
                        failures.append(f"robotics [{name}] homepage did not return HTTP 200")
                    page.locator(".pg-companion-guide .pg-world-replay").click(no_wait_after=True)
                    page.get_by_role("heading", name="Understanding the world").wait_for(state="visible")
                    page.wait_for_function("() => document.querySelector('.pg-campus-render')?.dataset.cameraSubject === 'turtlebot3'", timeout=30000)
                    for mode in ("Top", "Front", "Left", "Right", "Rear", "Follow", "Orbit"):
                        print(f"[robotics {name}] camera {mode}", flush=True)
                        camera_button = page.get_by_role("button", name=mode, exact=True)
                        camera_button.click(timeout=30000, no_wait_after=True)
                        page.wait_for_function("(mode) => document.querySelector('.pg-campus-render')?.dataset.slamCamera === mode", arg=mode.lower(), timeout=30000)
                        if camera_button.get_attribute("aria-pressed") != "true":
                            failures.append(f"robotics [{name}] camera mode did not activate: {mode}")
                    if not page.locator(".pg-intro-bottom").get_by_text(re.compile(r"(MAPPED BUILDING \+ APPROXIMATE COURTYARD SLAM|SYNTHETIC 2D SLAM)")).is_visible():
                        failures.append(f"robotics [{name}] SLAM diagnostics are not visible")
                    engineering = page.get_by_role("button", name="Engineering details", exact=True)
                    engineering.wait_for(state="visible", timeout=10000)
                    engineering.evaluate("el => el.click()")
                    expanded = page.get_by_role("button", name="Hide engineering details", exact=True)
                    expanded.wait_for(state="visible", timeout=10000)
                    if expanded.get_attribute("aria-expanded") != "true":
                        failures.append(f"robotics [{name}] engineering detail toggle failed to open")
                    page.locator('.pg-telemetry[aria-label="Live simulation diagnostics"]').wait_for(state="visible", timeout=10000)
                    for metric in ("SLAM POSITION RMSE", "ODOMETRY POSITION RMSE", "SIMULATION TIME"):
                        if not page.locator(".pg-telemetry").get_by_text(metric, exact=True).is_visible():
                            failures.append(f"robotics [{name}] missing live metric: {metric}")
                    page.screenshot(path=str(TARGET / f"robotics-engineering-{name}.png"), full_page=False, animations="disabled")
                    expanded.evaluate("el => el.click()")
                    engineering.wait_for(state="visible", timeout=10000)
                    if engineering.get_attribute("aria-expanded") != "false":
                        failures.append(f"robotics [{name}] engineering detail toggle failed to close")
                    # Direct SLAM starts in manual mode; assert each visible mode transition before the next click.
                    page.get_by_role("button", name="Autonomous demo", exact=True).click(timeout=30000, force=True, no_wait_after=True)
                    page.get_by_text("Autonomous demo · WASD / arrows", exact=True).wait_for(state="visible", timeout=30000)
                    drive_toggle = page.get_by_role("button", name="Drive simulation", exact=True)
                    drive_toggle.wait_for(state="visible", timeout=30000)
                    drive_toggle.click(timeout=30000, force=True, no_wait_after=True)
                    page.get_by_text("Manual mode · WASD / arrows", exact=True).wait_for(state="visible", timeout=30000)
                    page.get_by_role("button", name="Autonomous demo", exact=True).wait_for(state="visible", timeout=30000)
                    page.screenshot(path=str(TARGET / f"robotics-slam-{name}.png"), full_page=False, animations="disabled")
                    page.get_by_role("button", name="Continue to portfolio").click(timeout=30000, force=True, no_wait_after=True)
                    page.locator(".pg-intro-overlay").wait_for(state="hidden", timeout=15000)
                    page.locator(".pg-campus-render").wait_for(state="detached", timeout=15000)
                    if not page.get_by_role("heading", name="Panagiota Grosdouli").is_visible():
                        failures.append(f"cinematic [{name}] portfolio handoff hid the professional identity")
                    if page.locator(".pg-campus-flight, .pg-intro-overlay, .pg-live-map").count():
                        failures.append(f"cinematic [{name}] left the campus world or map behind on the professional homepage")
                    page.locator(".pg-robot-companion").scroll_into_view_if_needed(timeout=5000)
                    page.locator(".pg-robot-canvas canvas").wait_for(state="visible", timeout=15000)
                    page.locator(".pg-robot-companion").scroll_into_view_if_needed(timeout=5000)
                    page.wait_for_function("() => Boolean(document.querySelector('.pg-robot-companion')?.dataset.eyeGaze)", polling=100, timeout=15000)
                    page.mouse.move(20, 430)
                    page.wait_for_timeout(300)
                    eyes_left = page.locator(".pg-robot-companion").get_attribute("data-eye-gaze")
                    page.mouse.move(width - 20, 430)
                    page.wait_for_timeout(300)
                    eyes_right = page.locator(".pg-robot-companion").get_attribute("data-eye-gaze")
                    if not eyes_left or eyes_left == eyes_right:
                        failures.append(f"robot [{name}] pupils did not follow the cursor: {eyes_left} -> {eyes_right}")
                    page.screenshot(path=str(TARGET / f"robotics-homepage-{name}.png"), full_page=False, animations="disabled")
                    if errors:
                        failures.append(f"robotics [{name}] JavaScript errors: {errors[:2]}")
                except Exception as exc:
                    state = page.evaluate("() => ({render: {...document.querySelector('.pg-campus-render')?.dataset}, overlay: {...document.querySelector('.pg-intro-overlay')?.dataset}})")
                    failures.append(f"robotics [{name}] interaction exception: {exc}; state: {state}; page errors: {errors[:3]}")
                    page.screenshot(path=str(TARGET / f"robotics-failure-{name}.png"), full_page=False)
                finally:
                    page.close()
            # Verify that replay remounts the full experience and Skip unmounts it.
            controls = browser.new_page(viewport={"width": 1280, "height": 800}, reduced_motion="no-preference")
            controls.add_init_script('try{if(!sessionStorage.getItem("pg-intro-audit-reset")){localStorage.removeItem("pg-cinematic-intro-v2");sessionStorage.setItem("pg-intro-audit-reset","1")}}catch{}')
            try:
                controls.goto(origin + "/", wait_until="domcontentloaded", timeout=25000)
                controls.locator(".pg-campus-flight .pg-flight-skip").wait_for(state="visible", timeout=25000)
                controls.locator(".pg-campus-flight .pg-campus-caption p").wait_for(state="visible", timeout=10000)
                controls.wait_for_function("() => document.querySelector('.pg-campus-render')?.dataset.storyScene === 'takeoff'", timeout=25000)
                controls.locator(".pg-campus-flight .pg-flight-skip").evaluate("el => el.click()")
                controls.locator(".pg-campus-render").wait_for(state="detached", timeout=15000)
                if controls.evaluate("localStorage.getItem('pg-cinematic-intro-v2')") != "done":
                    failures.append("cinematic [first-visit] completion was not persisted")
                controls.reload(wait_until="domcontentloaded", timeout=25000)
                controls.wait_for_function("() => document.documentElement.dataset.cinematicIntroReady === 'true'", timeout=10000)
                controls.locator(".pg-campus-flight .pg-flight-skip").wait_for(state="visible", timeout=25000)
                controls.locator(".pg-campus-flight .pg-flight-skip").click()
                controls.locator(".pg-campus-render").wait_for(state="detached", timeout=15000)
                controls.locator("#world-replay").wait_for(state="visible", timeout=5000)
                controls.locator("#world-replay").evaluate("el => el.click()")
                controls.locator(".pg-campus-flight .pg-flight-skip").wait_for(state="visible", timeout=25000)
                # The display selector must affect rendering, not sensor sampling.
                controls.get_by_role("button", name="Explore campus · Fly the drone", exact=True).click(timeout=30000)
                selector = controls.get_by_role("group", name="Sensor display", exact=True)
                for label, mode, points, rays in (
                    ("Camera", "camera", False, False),
                    ("Points", "points", True, False),
                    ("Scan", "scan", True, True),
                    ("Auto", "auto", True, True),
                ):
                    button = selector.get_by_role("button", name=label, exact=True)
                    button.click(timeout=30000)
                    controls.wait_for_function("""expected => {
                      const d = document.querySelector('.pg-campus-render')?.dataset;
                      return d?.sensorView === expected.mode &&
                        d.pointCloudVisible === String(expected.points) &&
                        d.scanRaysVisible === String(expected.rays);
                    }""", arg={"mode": mode, "points": points, "rays": rays}, timeout=30000)
                    if button.get_attribute("aria-pressed") != "true":
                        failures.append(f"cinematic [sensor display] {label} not selected")
                    if mode == "camera":
                        previous_scan = controls.locator(".pg-campus-render").get_attribute("data-lidar-scan-count")
                        controls.wait_for_function("""previous => Number(document.querySelector('.pg-campus-render')?.dataset.lidarScanCount) > Number(previous || 0)""", arg=previous_scan, timeout=30000)
                        controls.screenshot(path=str(TARGET / "campus-camera-clean.png"), full_page=False)
                    elif mode == "scan":
                        controls.screenshot(path=str(TARGET / "campus-sensor-scan.png"), full_page=False)
                controls.get_by_role("button", name="ECE · oblique aerial view", exact=True).click(timeout=30000)
                controls.wait_for_function("""() => {
                  const d=document.querySelector('.pg-campus-render')?.dataset;
                  return d?.flightCamera === 'campus-oblique' && d.inspectionSettled === 'true' &&
                    d.campusFullyFramed === 'true' && d.sensorView === 'camera';
                }""", polling=100, timeout=60000)
                if (OUT / "media" / "duth-sentinel-ground.png").is_file() and (OUT / "media" / "duth-sentinel-ground.json").is_file():
                    controls.wait_for_function("""() => {
                      const d=document.querySelector('.pg-campus-render')?.dataset;
                      return d?.sentinelGround === 'worldcover-sentinel2-2021-10m' &&
                        d.sentinelBlend === 'opaque-terrain-material';
                    }""", polling=100, timeout=30000)
                review=controls.locator(".pg-campus-render").evaluate("el => ({...el.dataset})")
                if review.get("cameraCollision") != "none":
                    failures.append("cinematic [oblique review] camera collision")
                (TARGET / "campus-oblique-metadata.json").write_text(json.dumps(review,indent=2),encoding="utf-8")
                controls.screenshot(path=str(TARGET / "campus-oblique-review.png"), full_page=False)
                with controls.expect_download(timeout=60000) as exported:
                    controls.get_by_role("button", name="Export clear aerial PNG", exact=True).click(timeout=30000)
                png_path=TARGET / "campus-oblique-full-resolution.png"
                exported.value.save_as(str(png_path))
                png=png_path.read_bytes()
                if png[:8] != b"\x89PNG\r\n\x1a\n" or len(png)<1000 or int.from_bytes(png[16:20],"big")<1000:
                    failures.append("cinematic [oblique review] invalid full-resolution PNG export")
                controls.locator(".pg-campus-flight .pg-flight-skip").evaluate("el => el.click()")
                controls.locator(".pg-campus-render").wait_for(state="detached", timeout=15000)
                controls.locator("#world-replay").evaluate("el => el.click()")
                controls.locator(".pg-campus-flight .pg-flight-skip").wait_for(state="visible", timeout=25000)
                controls.locator(".pg-campus-flight .pg-flight-skip").evaluate("el => el.click()")
                controls.locator(".pg-campus-render").wait_for(state="detached", timeout=15000)
            except Exception as exc:
                state = controls.evaluate("""() => {
                  return {flight: Boolean(document.querySelector('.pg-flight-skip')),
                    renderers: document.querySelectorAll('.pg-campus-render').length,
                    stage: document.querySelector('.pg-intro-overlay')?.dataset.stage || 'none'};
                }""")
                failures.append(f"cinematic [skip-replay] interaction exception: {exc}; state: {state}")
            finally:
                controls.close()

            # Start the WebGL-heavy first-visit tour in a fresh Chromium process.
            # Route and control coverage above opens many canvases and can exhaust
            # software-renderer resources even after every page has been closed.
            browser.close()
            browser = pw.chromium.launch(
                headless=True,
                executable_path=os.environ.get("CHROMIUM_EXECUTABLE_PATH"),
                args=["--no-sandbox", "--disable-dev-shm-usage"],
            )

            # Capture each connected first-visit scene, the clean profile handoff,
            # and the full introduction in real Chromium.
            video_dir = TARGET / "recording"
            video_dir.mkdir(parents=True, exist_ok=True)
            cinematic_context = browser.new_context(
                viewport={"width": 1440, "height": 900},
                device_scale_factor=1,
                reduced_motion="no-preference",
                record_video_dir=str(video_dir),
                record_video_size={"width": 1280, "height": 720},
            )
            cinematic_context.add_init_script('try{localStorage.removeItem("pg-cinematic-intro-v2")}catch{}')
            # Record actual rendered states in the page, independently of slow CI
            # screenshots and Playwright round trips. Each checkpoint is retained.
            cinematic_context.add_init_script("""(() => {
              const evidence = window.__auditScenes = {};
              let startedAt;
              const visible = el => {
                if (!el || !el.getClientRects().length) return false;
                for (let node = el; node; node = node.parentElement) {
                  const style = getComputedStyle(node);
                  if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) === 0) return false;
                }
                return true;
              };
              const capture = () => {
                const host = document.querySelector('.pg-campus-render');
                if (!host) return;
                const d = host.dataset;
                const skip = document.querySelector('.pg-flight-skip');
                if (startedAt === undefined && host.closest('.pg-campus-flight')) startedAt = performance.now();
                if (startedAt === undefined) return;
                const save = key => {
                  if (!evidence[key]) evidence[key] = {...d, ...document.querySelector(".pg-intro-overlay")?.dataset, elapsed: (performance.now() - startedAt) / 1000};
                };
                const photo = document.querySelector('.pg-campus-real-photo');
                const image = photo?.querySelector('img');
                if (photo?.dataset.visible === 'true' && visible(photo) && image?.complete && image.naturalWidth > 0 && !evidence.photo) {
                  evidence.photo = {src: image.currentSrc, width: image.naturalWidth, height: image.naturalHeight, elapsed:(performance.now()-startedAt)/1000};
                }
                const caption = host.closest('.pg-campus-flight')?.querySelector('.pg-campus-caption p');
                if (d.storyScene === 'takeoff' && visible(skip) && visible(caption) &&
                    caption.textContent.includes('Democritus University of Thrace')) save('caption');
                if (d.storyScene === 'takeoff' && d.droneReady === 'true' &&
                    d.environmentReady === 'true' && d.takeoffPosition &&
                    Number(d.rotorCount) === 4 && Number(d.rotorAngle) > 0) save('takeoff');
                if (d.flightCamera === 'campus-overview' && d.campusFullyFramed === 'true' && d.campusGeometry === 'osm-footprint-assumed-height') save('campus-overview');
                if (d.storyScene === 'perception' && d.perceptionPosition &&
                    Number(d.pointCloudSamples) > 0 && Number(d.architectureHits) > 0) save('perception');
                if (d.storyScene === 'slam' && d.turtlebotReady === 'true' &&
                    d.cameraSubject === 'turtlebot3' && ['0','1','2'].includes(d.storyStage) &&
                    d.slamPose && visible(document.querySelector('.pg-intro-overlay'))) save('slam');
                const title = document.querySelector('.pg-intro-scan-label');
                if (d.storyStage === '3' && d.icubReady === 'true' &&
                    d.cameraSubject === 'humanoid' && d.humanoidGreeting === 'true' &&
                    visible(title) && title.textContent.trim() === '04 / MEET PANAGIOTA') save('humanoid');
              };
              // Capture after actual WebGL frames, not every attribute write.
              // Installed before hydration, including for automatic first visit.
              document.addEventListener('pg-rendered-frame',capture);
              // Capture the visible opening text even while WebGL assets initialize.
              const captionObserver=new MutationObserver(()=>{if(!evidence.caption)capture();else captionObserver.disconnect();});
              captionObserver.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['class','style','data-story-scene']});
              window.addEventListener('DOMContentLoaded',capture,{once:true});
            })();""")
            cinematic = cinematic_context.new_page()
            cinematic_errors: list[str] = []
            cinematic_asset_responses: list[tuple[str, int, str]] = []
            cinematic_request_failures: list[str] = []
            cinematic.on("pageerror", lambda exc: cinematic_errors.append(str(exc)))
            cinematic.on("requestfailed", lambda request: cinematic_request_failures.append(f"{request.url}: {request.failure}"))
            cinematic.on("response", lambda response: cinematic_asset_responses.append((response.url, response.status, response.headers.get("content-type", ""))) if "/models/" in response.url or response.url.endswith("university_workshop_1k.hdr") else None)
            video = cinematic.video
            key = "initial-load"
            try:
                response = cinematic.goto(origin + "/", wait_until="domcontentloaded", timeout=25000)
                if not response or response.status != 200:
                    failures.append("cinematic [desktop] homepage did not return HTTP 200")
                cinematic.locator(".pg-campus-flight .pg-flight-skip").wait_for(state="visible", timeout=25000)
                cinematic.locator(".pg-campus-flight .pg-campus-caption p").wait_for(state="visible", timeout=30000)
                # Independent user-visible checkpoint; do not infer caption from a later scene.
                cinematic.wait_for_function("""() => {
                    const el=document.querySelector('.pg-campus-flight .pg-campus-caption p');
                    if(!el || !el.getClientRects().length || !el.textContent.includes('Democritus University of Thrace')) return false;
                    for(let n=el;n;n=n.parentElement){const s=getComputedStyle(n);if(s.display==='none'||s.visibility==='hidden'||Number(s.opacity)===0)return false;}
                    window.__auditScenes.caption ??= {text:el.textContent, source:'visible-opening-caption'};
                    return true;
                }""", timeout=30000)
                cinematic.screenshot(path=str(TARGET / "00-auto-introduction.png"), full_page=False)
                # The authentic photo now lives in a reference dialog, not the animation.
                cinematic.get_by_role("button", name="Environment references").click(timeout=25000)
                reference = cinematic.get_by_role("dialog", name="Electrical and Computer Engineering · Xanthi")
                reference.wait_for(state="visible")
                image = reference.get_by_role("img", name="Kimmeria campus aerial photograph, with Electrical and Computer Engineering in the right background")
                image.wait_for(state="visible")
                image.evaluate("el => el.decode()")
                photo = image.evaluate("el => ({src:el.currentSrc,width:el.naturalWidth,height:el.naturalHeight})")
                if not photo["src"].endswith("/media/duth-campus-2026.jpg") or photo["width"] != 3829:
                    failures.append(f"cinematic [photo] verified local photograph did not render: {photo}")
                cinematic.screenshot(path=str(TARGET / "00-campus-reference.png"), full_page=False)
                reference.get_by_role("button", name="Return to simulation").click()
                # Retained checkpoints cannot be missed while a screenshot is encoding.
                for key, filename in (
                    ("takeoff", "01-duth-takeoff.png"),
                    ("campus-overview", "02-campus-overhead.png"),
                    ("perception", "02-aerial-perception.png"),
                    ("slam", "03-mobile-slam.png"),
                    ("humanoid", "04-humanoid-greeting.png"),
                ):
                    cinematic.wait_for_function(
                        "(key) => Boolean(window.__auditScenes?.[key])", arg=key, timeout=180000
                    )
                    checkpoint = cinematic.evaluate("(key) => window.__auditScenes[key]", key)
                    for field in ("droneCollision", "cameraCollision", "collisionFrames"):
                        expected = "0" if field == "collisionFrames" else "none"
                        if checkpoint.get(field) != expected:
                            failures.append(f"cinematic [{key}] {field}: {checkpoint.get(field)}")
                    # Do not mislabel a later scene as an earlier screenshot.
                    # The complete video is retained even if a still is missed.
                    scene_is_current = cinematic.evaluate(
                        "(key) => {const d=document.querySelector('.pg-campus-render')?.dataset;return key==='campus-overview'?d?.campusFullyFramed==='true':d?.storyScene===key;}",
                        key,
                    )
                    if scene_is_current:
                        cinematic.screenshot(path=str(TARGET / filename), full_page=False)
                        if not cinematic.evaluate(
                            "(key) => {const d=document.querySelector('.pg-campus-render')?.dataset;return key==='campus-overview'?d?.campusFullyFramed==='true':d?.storyScene===key;}",
                            key,
                        ):
                            (TARGET / filename).unlink(missing_ok=True)
                evidence = cinematic.evaluate("window.__auditScenes")
                (TARGET / "cinematic-checkpoints.json").write_text(json.dumps(evidence, indent=2), encoding="utf-8")
                if "caption" not in evidence:
                    failures.append("cinematic [scene 1] DUTH introduction caption is missing")
                overview = evidence["campus-overview"]
                if overview.get("fallbackGroundVisible") != "false":
                    failures.append("cinematic [terrain] fallback ground remains visible in mapped campus")
                if overview.get("terrainAppearance") != "continuous-nonperiodic-land-cover":
                    failures.append("cinematic [terrain] continuous terrain was not constructed")
                takeoff_position = evidence["takeoff"]["takeoffPosition"]
                flight_position = evidence["perception"]["perceptionPosition"]
                if takeoff_position == flight_position:
                    failures.append(f"cinematic [aerial] drone did not move from takeoff: {takeoff_position} -> {flight_position}")
                elapsed = evidence["humanoid"]["elapsed"]
                performance["automatic_tour_wall_seconds"] = float(elapsed)
                final = evidence["humanoid"]
                if final.get("routeComplete") != "true" or final.get("blockedSteps") != "0":
                    failures.append(f"cinematic [preview] full autonomous mapping demonstration did not finish safely: {final}")
                sim_time = float(final.get("simTime", "0"))
                for checkpoint_name in ("takeoff", "campus-overview", "perception"):
                    checkpoint = evidence.get(checkpoint_name, {})
                    for metric in ("frameMedianMs", "frameP95Ms", "lidarComputeMs", "renderSubmitMs"):
                        value = checkpoint.get(metric)
                        if value is not None:
                            performance[f"{checkpoint_name}_{metric}"] = float(value)
                performance["courtyard_simulated_seconds"] = sim_time
                if not 0 < sim_time <= 120:
                    failures.append(f"cinematic [simulation duration] full route took {sim_time:.1f}s")
                # The automatic first-visit tour wall time includes reference-dialog
                # inspection and software-rendered CI. Keep the simulated-time
                # bound above and the bounded checkpoint waits as correctness gates.\n                # Full-loop safety remains independently checked by slamFullRoute.test.ts.
                # Verify automatic handoff without clicking Continue.
                cinematic.locator(".pg-intro-overlay").wait_for(state="hidden", timeout=15000)
                cinematic.locator(".pg-campus-render").wait_for(state="detached", timeout=15000)
                if not cinematic.get_by_role("heading", name="Panagiota Grosdouli").is_visible():
                    failures.append("cinematic [handoff] professional name was not visible after the experience")
                cinematic.locator(".pg-robot-companion").scroll_into_view_if_needed(timeout=5000)
                cinematic.locator(".pg-robot-canvas canvas").wait_for(state="visible", timeout=15000)
                if not cinematic.locator(".pg-profile-portrait img").is_visible() or not cinematic.locator(".pg-robot-canvas canvas").is_visible():
                    failures.append("cinematic [handoff] authentic portrait or persistent robot was missing")
                if cinematic.locator(".pg-campus-flight, .pg-live-map, .pg-intro-overlay").count():
                    failures.append("cinematic [handoff] campus, SLAM map or cinematic overlay remained on the portfolio")
                cinematic.evaluate("window.scrollTo(0,0)")
                cinematic.screenshot(path=str(TARGET / "05-professional-homepage.png"), full_page=False)
                if cinematic_errors:
                    failures.append(f"cinematic [desktop] JavaScript errors: {cinematic_errors[:3]}")
            except Exception as exc:
                partial_evidence = cinematic.evaluate("window.__auditScenes || {}")
                (TARGET / "cinematic-checkpoints.json").write_text(json.dumps(partial_evidence, indent=2), encoding="utf-8")
                state = cinematic.evaluate("""() => {
                  const host = document.querySelector('.pg-campus-render');
                  return {flight: Boolean(document.querySelector('.pg-flight-skip')),
                    intro: Boolean(document.querySelector('.pg-intro-overlay')),
                    drone: host?.dataset.droneReady || 'missing', humanoid: host?.dataset.icubReady || 'missing',
                    greeting: host?.dataset.humanoidGreeting || 'missing',
                    scene: host?.dataset.storyScene || 'none', stage: host?.dataset.storyStage || 'none',
                    environment: host?.dataset.environmentReady || 'missing', telemetry: host ? {...host.dataset} : null, storage: localStorage.getItem('pg-cinematic-intro-v2')};
                }""")
                failures.append(f"cinematic [desktop] checkpoint {key} interaction exception: {exc}; captured: {list(partial_evidence)}; state: {state}; assets: {cinematic_asset_responses}; failed requests: {cinematic_request_failures[:12]}; errors: {cinematic_errors[:2]}")
            finally:
                cinematic.close()
                if video:
                    try:
                        video.save_as(str(TARGET / "intro-sequence.webm"))
                    except Exception as exc:
                        failures.append(f"cinematic [video] recording could not be saved: {exc}")
                cinematic_context.close()

            chapters = browser.new_page(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
            try:
                chapters.goto(origin + "/", wait_until="domcontentloaded", timeout=25000)
                dismiss_initial_intro(chapters)
                chapters.get_by_role("heading", name="Diploma thesis").scroll_into_view_if_needed()
                chapters.wait_for_timeout(350)
                chapters.screenshot(path=str(TARGET / "07-scroll-thesis-chapter.png"), full_page=False)
                chapters.goto(origin + "/creative/", wait_until="domcontentloaded", timeout=25000)
                chapters.wait_for_timeout(200)
                chapters.screenshot(path=str(TARGET / "08-creative-page.png"), full_page=True)
            except Exception as exc:
                failures.append(f"cinematic [chapters] interaction exception: {exc}")
            finally:
                chapters.close()

            # The normal homepage keeps its original portfolio content and one
            # cursor-aware companion. The cinematic renderer must not persist.
            for name, width in (("desktop", 1440), ("mobile", 390)):
                page = browser.new_page(viewport={"width": width, "height": 860}, reduced_motion="no-preference")
                page_errors: list[str] = []
                page.on("pageerror", lambda exc: page_errors.append(str(exc)))
                try:
                    page.goto(origin + "/", wait_until="domcontentloaded", timeout=25000)
                    dismiss_initial_intro(page)
                    page.get_by_role("heading", name="Panagiota Grosdouli").wait_for(state="visible")
                    page.locator(".pg-campus-render").wait_for(state="detached", timeout=15000)
                    page.locator(".pg-robot-companion").scroll_into_view_if_needed(timeout=5000)
                    page.locator(".pg-robot-canvas canvas").wait_for(state="visible", timeout=15000)
                    page.locator(".pg-profile-portrait img").wait_for(state="visible")
                    if page.locator(".pg-campus-flight, .pg-campus-render, .pg-live-map, .pg-intro-overlay").count():
                        failures.append(f"portfolio [{name}] cinematic world persisted on the homepage")
                    if not page.get_by_text("Electrical & Computer Engineer", exact=True).is_visible():
                        failures.append(f"portfolio [{name}] professional title is missing")
                    if page.locator(".pg-robot-slot").evaluate("el => el.getBoundingClientRect().width") < 90:
                        failures.append(f"portfolio [{name}] interactive robot area is too small")
                    page.locator(".pg-robot-companion").scroll_into_view_if_needed(timeout=5000)
                    page.wait_for_function("() => Boolean(document.querySelector('.pg-robot-companion')?.dataset.eyeGaze)", polling=100, timeout=15000)
                    page.mouse.move(5, 430)
                    page.wait_for_timeout(350)
                    gaze_left = page.locator(".pg-robot-companion").get_attribute("data-eye-gaze")
                    page.mouse.move(width - 5, 430)
                    page.wait_for_timeout(350)
                    gaze_right = page.locator(".pg-robot-companion").get_attribute("data-eye-gaze")
                    if not gaze_left or gaze_left == gaze_right:
                        failures.append(f"portfolio [{name}] robot pupils did not independently follow cursor: {gaze_left} -> {gaze_right}")
                    page.screenshot(path=str(TARGET / f"portfolio-home-{name}.png"), full_page=False, animations="disabled")
                    if page_errors:
                        failures.append(f"portfolio [{name}] JavaScript errors: {page_errors[:2]}")
                except Exception as exc:
                    failures.append(f"portfolio [{name}] interaction exception: {exc}")
                finally:
                    page.close()

            # A reduced-motion visitor sees an accessible text summary rather than
            # being forced through moving 3D scenes. Replay can open the same summary.
            reduced = browser.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce")
            try:
                reduced.goto(origin + "/", wait_until="domcontentloaded", timeout=25000)
                reduced.get_by_role("dialog", name="A journey through robotics").wait_for(state="visible", timeout=8000)
                if reduced.locator(".pg-campus-render, .pg-campus-flight").count():
                    failures.append("cinematic [reduced-motion] 3D renderer started despite reduced-motion preference")
                reduced.screenshot(path=str(TARGET / "06-reduced-motion-introduction.png"), full_page=False)
                reduced.get_by_role("button", name="Continue to portfolio").click()
                reduced.get_by_role("dialog", name="A journey through robotics").wait_for(state="hidden")
                reduced.locator("#world-replay").click()
                reduced.get_by_role("dialog", name="A journey through robotics").wait_for(state="visible")
            except Exception as exc:
                failures.append(f"cinematic [reduced-motion] interaction exception: {exc}")
            finally:
                reduced.close()

            # When WebGL is denied, the 2D computational SLAM story remains usable
            # and the persistent homepage companion keeps a labeled static portrait.
            fallback = browser.new_page(viewport={"width": 1280, "height": 800}, reduced_motion="no-preference")
            fallback.add_init_script("""
                (() => {
                  const original = HTMLCanvasElement.prototype.getContext;
                  HTMLCanvasElement.prototype.getContext = function(type, ...args) {
                    if (type === "webgl" || type === "webgl2" || type === "experimental-webgl") return null;
                    return original.call(this, type, ...args);
                  };
                })();
            """)
            try:
                fallback.goto(origin + "/", wait_until="domcontentloaded", timeout=25000)
                fallback.get_by_role("heading", name="Understanding the world").wait_for(state="visible", timeout=25000)
                fallback.screenshot(path=str(TARGET / "07-webgl-fallback.png"), full_page=False)
                fallback.get_by_role("button", name="Continue to portfolio").click()
                fallback.locator(".pg-campus-render").wait_for(state="detached", timeout=15000)
                fallback.locator(".pg-robot-companion").scroll_into_view_if_needed(timeout=5000)
                fallback.get_by_text("Interactive 3D is unavailable in this browser.").wait_for(state="visible", timeout=8000)
                fallback.get_by_role("img", name="White humanoid robot companion").wait_for(state="visible", timeout=1000)
            except Exception as exc:
                failures.append(f"cinematic [WebGL-fallback] interaction exception: {exc}")
            finally:
                fallback.close()

            browser.close()
    finally:
        server.shutdown()
        server.server_close()
    dom_loaded = sorted(int(item["dom_content_loaded_ms"]) for item in summary if item.get("dom_content_loaded_ms"))
    fcp = sorted(int(item["first_contentful_paint_ms"]) for item in summary if item.get("first_contentful_paint_ms"))
    if dom_loaded:
        performance["median_dom_content_loaded_ms"] = float(dom_loaded[len(dom_loaded) // 2])
    if fcp:
        performance["median_first_contentful_paint_ms"] = float(fcp[len(fcp) // 2])
    record = {
        "tested_commit": tested_commit,
        "routes": len(routes),
        "viewport_count": len(SIZES),
        "page_loads": page_count,
        "screenshots": sorted(x.name for x in TARGET.glob("*.png")),
        "failures": failures,
        "checks": summary,
        "performance": performance,
        "scope": "chromium static export smoke; not a Lighthouse audit or external link availability guarantee",
    }
    (TARGET / "audit.json").write_text(json.dumps(record, indent=2), encoding="utf-8")
    (TARGET / "TESTED_COMMIT.txt").write_text(tested_commit + "\n", encoding="utf-8")
    print(json.dumps({key: record[key] for key in ["tested_commit","routes","viewport_count","page_loads","screenshots","performance","failures"]}, indent=2))
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
