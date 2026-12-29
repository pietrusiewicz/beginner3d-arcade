import functools
import http.server
import pathlib
import threading
from playwright.sync_api import sync_playwright,expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/"screenshots"
OUT.mkdir(exist_ok=True)
handler=functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(ROOT))
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_port}"
try:
    with sync_playwright() as p:
        browser=p.chromium.launch(headless=True)
        for label,viewport in [("desktop",{"width":1365,"height":920}),("mobile",{"width":390,"height":844})]:
            page=browser.new_page(viewport=viewport)
            errors=[]
            page.on("pageerror",lambda e: errors.append(str(e)))
            page.goto(base)
            expect(page.locator(".card:visible")).to_have_count(2)
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            assert page.locator("img").evaluate_all("(images)=>images.every(i=>i.complete && i.naturalWidth>0)")
            page.screenshot(path=str(OUT/f"catalog-{label}.png"),full_page=True)
            page.get_by_role("button",name="Sport",exact=True).click()
            expect(page.locator(".card:visible")).to_have_count(1)
            expect(page.locator(".card:visible h3")).to_have_text("Virsliga Maze 3D")
            page.get_by_role("button",name="Wszystkie",exact=True).click()
            page.locator("#game-search").fill("2048")
            expect(page.locator(".card:visible")).to_have_count(1)
            page.locator("#game-search").fill("unavailable")
            expect(page.locator("#no-games")).to_be_visible()
            page.locator("#game-search").fill("2048")
            page.locator(".card:visible").get_by_role("link",name="Zagraj",exact=True).click()
            expect(page.locator(".game-tile")).to_have_count(16)
            assert page.locator(".game-tile[data-level]").count()==2
            start=page.locator(".game-tile").evaluate_all("(tiles)=>tiles.map(t=>t.dataset.value)")
            for direction in ["left","right","up","down"]:
                page.locator(f"[data-game-direction='{direction}']").click()
                if page.locator(".game-tile").evaluate_all("(tiles)=>tiles.map(t=>t.dataset.value)")!=start:
                    break
            else:
                raise AssertionError("2048 board didn't move")
            page.get_by_role("button",name="Nowa gra").click()
            expect(page.locator("[data-game-score]")).to_have_text("0")
            assert page.locator(".game-tile[data-level]").count()==2
            assert page.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
            page.screenshot(path=str(OUT/f"tech2048-{label}.png"),full_page=True)
            page.get_by_role("link",name="Wróć do katalogu").click()
            page.locator(".card[data-category='sport']").get_by_role("link",name="Zagraj",exact=True).click()
            expect(page).to_have_title("Virsliga Maze 3D")
            expect(page.get_by_role("link",name="Career",exact=True)).to_be_visible()
            page.get_by_role("link",name="Career",exact=True).click()
            assert "/games/virsliga/career.html" in page.url
            expect(page.locator("body")).to_be_visible()
            assert not errors, errors
            page.close()
        browser.close()
finally:
    server.shutdown()
