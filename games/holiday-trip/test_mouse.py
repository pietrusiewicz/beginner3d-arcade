"""Focused genuine pointer-lock/vehicle-free camera interaction test."""
import functools,http.server,os,pathlib,threading,math
from playwright.sync_api import sync_playwright,expect
ROOT=pathlib.Path(__file__).resolve().parents[2]
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_port}/games/holiday-trip/"
def pose(page):
    m=page.locator("#map-player");w=page.locator("#world")
    return [float(m.get_attribute("data-x")),float(m.get_attribute("data-z")),float(w.get_attribute("data-yaw")),float(w.get_attribute("data-pitch"))]
try:
 with sync_playwright() as p:
    browser=p.chromium.launch(**({"channel":"chrome"} if os.name=="nt" else ({"executable_path":os.environ["CHROMIUM_PATH"]} if "CHROMIUM_PATH" in os.environ else {})),headless=True,args=["--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
    for label,viewport in [("desktop",{"width":1200,"height":800}),("mobile",{"width":390,"height":844})]:
      page=browser.new_page(viewport=viewport,has_touch=label=="mobile",is_mobile=label=="mobile");errors=[];bad=[]
      page.on("pageerror",lambda e: errors.append(str(e)));page.on("response",lambda r:bad.append(r.url) if r.status>=400 else None)
      page.goto(base);page.locator("#depart").click();page.locator("#dialog").get_by_role("button",name="Pomiń podróż").click();page.get_by_role("button",name="Zwiedzam").click()
      world=page.locator("#world");expect(world.locator("canvas")).to_be_visible();page.wait_for_timeout(200)
      if label=="desktop":
        # One genuine click, then move mouse with no held buttons.
        world.locator("canvas").click(position={"x":600,"y":400})
        page.wait_for_function("document.pointerLockElement?.tagName==='CANVAS'")
        expect(world).to_have_attribute("data-mouse-locked","true");expect(page.locator("#look-help")).to_contain_text("Mysz aktywna")
        before=pose(page);page.mouse.move(745,365);page.mouse.move(825,390);page.wait_for_timeout(150);after=pose(page)
        assert abs(after[2]-before[2])>.08 and abs(after[3]-before[3])>.04,(before,after)
        page.keyboard.down("w");page.wait_for_timeout(650);page.keyboard.up("w");end=pose(page)
        assert math.hypot(end[0]-after[0],end[1]-after[1])>1
        assert (end[0]-after[0])*math.sin(after[2])-(end[1]-after[1])*math.cos(after[2])>0.8
        for _ in range(4): page.mouse.wheel(0,-120)
        expect(world).to_have_attribute("data-camera","fpp")
        expect(world).to_have_attribute("data-avatar","false")
        for _ in range(4): page.mouse.wheel(0,120)
        expect(world).to_have_attribute("data-camera","tpp")
        page.keyboard.press("Escape")
        page.wait_for_function("!document.pointerLockElement")
        expect(world).to_have_attribute("data-mouse-locked","false");expect(page.locator("#dialog")).to_be_hidden()
        page.wait_for_timeout(300)
        # Drag remains a fallback; a genuine large drag cannot accidentally lock.
        before=pose(page);page.mouse.move(600,380);page.mouse.down();page.mouse.move(680,330);page.mouse.up()
        page.wait_for_timeout(150);after=pose(page);assert abs(after[2]-before[2])>.2
        assert not page.evaluate("!!document.pointerLockElement")
        page.locator("#mouse-look").click();page.wait_for_function("!!document.pointerLockElement")
        page.keyboard.press("Escape");page.wait_for_function("!document.pointerLockElement")
        print("desktop PASS: one-click lock, free yaw/pitch, relative movement, wheel FPP/TPP, Escape unlock, drag fallback, explicit button",flush=True)
      else:
        page.locator("#camera-mode").tap();expect(world).to_have_attribute("data-camera","fpp")
        cdp=page.context.new_cdp_session(page);b=world.bounding_box();x=b["x"]+b["width"]*.55;y=b["y"]+b["height"]*.48
        before=pose(page);cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":x,"y":y}]})
        cdp.send("Input.dispatchTouchEvent",{"type":"touchMove","touchPoints":[{"x":x+65,"y":y-30}]})
        cdp.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]});page.wait_for_timeout(150)
        assert abs(pose(page)[2]-before[2])>.18
        page.locator("#camera-mode").tap();expect(world).to_have_attribute("data-camera","tpp")
        assert not page.evaluate("!!document.pointerLockElement")
        btn=page.get_by_role("button",name="Idź do przodu");b=btn.bounding_box();pos=pose(page)
        cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":b["x"]+b["width"]/2,"y":b["y"]+b["height"]/2}]});page.wait_for_timeout(650)
        cdp.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
        end=pose(page);assert math.hypot(end[0]-pos[0],end[1]-pos[1])>1
        print("mobile PASS: touch drag + single-tap FPP/TPP + touch walking, no pointer lock",flush=True)
      assert not errors,errors;assert not bad,bad;page.close()
    browser.close()
finally: server.shutdown()
