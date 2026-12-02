"""Exercise the built tool at a project subpath in Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import shutil
import tempfile
import threading
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    screenshots = ROOT / "browser-checks"
    screenshots.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as temporary:
        shutil.copytree(ROOT / "dist", Path(temporary) / "routemirror")
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=temporary))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_BIN"))
                page = browser.new_page(viewport={"width": 1280, "height": 1000})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.goto(f"http://127.0.0.1:{server.server_port}/routemirror/")
                page.locator("#atlas-route").wait_for()
                assert page.locator("#map-space").bounding_box()["y"] < 550
                assert page.locator("#map-dots a").count() > 20
                assert page.locator("#atlas-route").input_value() == "555"
                assert not page.locator("#explorer").is_visible()
                page.locator("#atlas-axis").select_option("ns")
                page.locator("#atlas-route").select_option("20")
                page.locator("#atlas-period").select_option("Summer|Sat")
                page.reload()
                page.locator("#atlas-route").wait_for()
                assert page.locator("#atlas-route").input_value() == "20"
                page.locator("#route-switch").click()
                page.locator("#leads tr").first.wait_for()
                assert page.locator("#route").input_value() == "20"
                assert page.locator("#season").input_value() == "Summer"
                assert page.locator("#day").input_value() == "Sat"
                page.locator("#atlas-switch").click()
                page.locator("#atlas-route").wait_for()
                assert page.locator("#atlas-route").input_value() == "20"
                assert page.locator("#atlas-axis").input_value() == "ns"
                assert page.locator("#atlas-period").input_value() == "Summer|Sat"
                page.goto(f"http://127.0.0.1:{server.server_port}/routemirror/")
                page.locator("#atlas-route").wait_for()
                page.locator("#route-switch").click()
                page.locator("#leads tr").first.wait_for()
                assert page.locator("#route").input_value() == "555"
                assert "comparable years" in page.locator("#patterns").inner_text()
                page.locator("#persistent-count").click()
                page.locator("#persistent button").first.click()
                assert page.locator("#route").input_value() == page.locator("#persistent button").first.inner_text()
                assert "%" in page.locator("#chart").inner_text()
                page.locator("#count").click()
                page.locator("#rank button").first.click()
                assert page.locator("#route").input_value() == page.locator("#rank button").first.inner_text()
                page.select_option("#season","Summer")
                assert page.locator("#history tr").count() > 0
                page.screenshot(path=str(screenshots / "desktop.png"), full_page=True)
                page.set_viewport_size({"width": 390, "height": 844})
                assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                page.screenshot(path=str(screenshots / "mobile.png"), full_page=True)
                home = f"http://127.0.0.1:{server.server_port}/routemirror/"
                page.goto(home)
                page.locator("#atlas-route").wait_for()
                assert page.locator("#map-space").bounding_box()["y"] < 650
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.screenshot(path=str(screenshots / "first-visit-phone.png"))

                page.locator(".recordnav a").first.click()
                page.get_by_role("link",name="Take the guided tour").click()
                page.get_by_role("link",name="Stop 1 · Route 555").click()
                assert "555" in page.locator("h1").inner_text()
                page.get_by_role("link",name="Fall Sundays and holidays",exact=True).click()
                page.locator("#leads tr").first.wait_for()
                assert page.locator("#day").input_value() == "Sun/Hol"
                assert page.locator("#route").input_value() == "555"
                page.goto(home+"records/routes/005-006/")
                page.get_by_role("link",name="Open Route 005/006 with these conditions").click()
                page.wait_for_function("document.getElementById('route').value === '005/006'")
                assert "boardings" in page.locator("#annual").inner_text()
                assert "No peak measurements" in page.locator("#finding").inner_text()
                plain = browser.new_page(java_script_enabled=False, viewport={"width":390,"height":844})
                plain.goto(home)
                assert plain.locator("#readout-title").inner_text() == "Route 555"
                assert plain.locator("#atlas-profile").get_attribute("href") == "./records/routes/555/"
                assert plain.locator("#map-dots a").count() > 20
                plain.get_by_role("link",name="Browse route records").click()
                plain.get_by_role("link",name="Route 555",exact=True).click()
                assert "Annual boardings" in plain.locator("body").inner_text()
                assert plain.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                plain.get_by_role("link",name="Continue to Route 99").click()
                assert "99" in plain.locator("h1").inner_text()
                plain.screenshot(path=str(screenshots / "route-phone.png"),full_page=True)
                plain.goto(home + "records/peak-atlas/")
                assert plain.locator("#map-dots a").count() > 0
                plain.locator("#peak-atlas summary").click()
                assert plain.locator("#atlas-rows tr").count() == plain.locator("#map-dots a").count()
                plain.close()
                page.goto(home + "records/peak-atlas/")
                page.locator("#atlas-route").wait_for()
                assert page.locator("#readout-title").inner_text() == "Route 555"
                count = page.locator("#map-dots a").count()
                assert count == page.locator("#atlas-route option").count()
                first = page.locator("#map-dots a").first
                # A dense network can put two routes on the same screen pixel.
                first.dispatch_event("click")
                assert page.locator("#atlas-route").input_value() == first.get_attribute("data-route")
                page.locator("#atlas-axis").select_option("ns")
                assert page.locator("#first-dir").inner_text() == "Northbound"
                page.locator("#atlas-period").select_option("Summer|Sat")
                page.locator("#atlas-year").select_option(index=1)
                page.locator("#atlas-route").focus()
                page.keyboard.press("End")
                chosen = page.locator("#atlas-route").input_value()
                page.reload()
                page.locator("#atlas-route").wait_for()
                assert page.locator("#readout-title").inner_text() == "Route " + chosen
                assert page.locator("#atlas-period").input_value() == "Summer|Sat"
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.locator("#atlas-profile").click()
                assert chosen in page.locator("h1").inner_text()
                page.goto(f"http://127.0.0.1:{server.server_port}/routemirror/compass.html")
                page.wait_for_function("document.querySelector('#status').textContent.includes('69.3%')")
                assert 'Bloor' in page.locator('#line option:checked').inner_text()
                page.locator('#line').select_option(label='Line 4 (Sheppard)')
                assert '91.6%' in page.locator('#status').inner_text()
                page.locator('#files').set_input_files({
                    "name":"shapes.txt", "mimeType":"text/plain",
                    "buffer":b"shape_id,shape_pt_lat,shape_pt_lon,shape_pt_sequence\na,45,0,0\na,46,0,1"})
                page.wait_for_function("document.querySelector('#status').textContent.includes('N–S (100%')")
                assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
                page.screenshot(path=str(screenshots/"compass-mobile.png"), full_page=True)
                assert not errors, errors
                browser.close()
            print("Browser checks passed: source data, filters and mobile layout")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
