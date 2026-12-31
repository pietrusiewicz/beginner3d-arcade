"""Real desktop/mobile plane departure and transfer play-through, no state mutation."""
import functools,http.server,os,pathlib,threading,math
from playwright.sync_api import sync_playwright,expect
ROOT=pathlib.Path(__file__).resolve().parents[2]
OUT=pathlib.Path(os.environ.get("HOLIDAY_SCREENSHOTS",str(ROOT/"screenshots")));OUT.mkdir(parents=True,exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_port}/games/holiday-trip/"
def pose(page):
    m=page.locator("#map-player");w=page.locator("#world")
    return [float(m.get_attribute("data-x")),float(m.get_attribute("data-z")),float(w.get_attribute("data-yaw")),float(w.get_attribute("data-pitch"))]
def button(page,name,mobile=False):
    b=page.get_by_role("button",name=name,exact=True)
    b.tap() if mobile else b.click()
def walk(page,x,z,mobile=False,cdp=None):
    for axis,target in [(1,z),(0,x)]:
      for _ in range(10):
        delta=target-pose(page)[axis]
        if abs(delta)<1.5:break
        key=("s" if delta>0 else "w") if axis==1 else ("d" if delta>0 else "a")
        wait=min(2600,max(150,abs(delta)/4.7*1000))
        if mobile:
          name={"w":"Idź do przodu","s":"Idź do tyłu","a":"Idź w lewo","d":"Idź w prawo"}[key]
          b=page.get_by_role("button",name=name).bounding_box()
          cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":b["x"]+b["width"]/2,"y":b["y"]+b["height"]/2}]});page.wait_for_timeout(wait);cdp.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
        else:page.keyboard.down(key);page.wait_for_timeout(wait);page.keyboard.up(key)
      else:raise AssertionError(f"Unable to walk to {x,z}; actual {pose(page)}")
def orient_north(page):
    for _ in range(10):
      y=pose(page)[2];d=(-y+math.pi)%(2*math.pi)-math.pi
      if abs(d)<.018:return
      dx=max(-220,min(220,d/.0045));page.mouse.move(520,370);page.mouse.down();page.mouse.move(520+dx,370);page.mouse.up();page.wait_for_timeout(120)
    raise AssertionError("Could not reorient airport camera")
def start_plane(page,mobile):
    page.locator("[data-kind=plane]").tap() if mobile else page.locator("[data-kind=plane]").click()
    button(page,"Rozpocznij podróż →",mobile)
    expect(page.locator("#dialog-title")).to_have_text("Terminal odlotów")
    button(page,"Zaczynam",mobile)
    expect(page.locator("#world")).to_have_attribute("data-stage","departure")
    expect(page.locator("#world")).to_have_attribute("data-camera","fpp")
    expect(page.locator("#world")).to_have_attribute("data-avatar","false")
    expect(page.locator("#wallet")).to_have_text("23 €")
    expect(page.locator("#progress")).to_have_text("0 / 4")
    expect(page.locator(".osm-attribution")).to_be_hidden()
try:
 with sync_playwright() as p:
    browser=p.chromium.launch(**({"channel":"chrome"} if os.name=="nt" else ({"executable_path":os.environ["CHROMIUM_PATH"]} if "CHROMIUM_PATH" in os.environ else {})),headless=True,args=["--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
    for label,viewport in [("desktop",{"width":1200,"height":800}),("mobile",{"width":390,"height":844})]:
      mobile=label=="mobile";page=browser.new_page(viewport=viewport,is_mobile=mobile,has_touch=mobile);errors=[];bad=[]
      page.on("pageerror",lambda e:errors.append(str(e)));page.on("response",lambda r:bad.append([r.status,r.url]) if r.status>=400 else None)
      page.goto(base);start_plane(page,mobile);world=page.locator("#world");cdp=page.context.new_cdp_session(page) if mobile else None
      page.wait_for_timeout(300);page.screenshot(path=str(OUT/f"airport-departure-{label}.png"))
      if not mobile:
        world.locator("canvas").click(position={"x":600,"y":400});page.wait_for_function("document.pointerLockElement?.tagName==='CANVAS'")
        old=pose(page);page.mouse.move(685,365);page.wait_for_timeout(170);assert abs(pose(page)[2]-old[2])>.06
        page.keyboard.press("Escape");page.wait_for_function("!document.pointerLockElement");page.wait_for_timeout(300);orient_north(page)
        for _ in range(4): page.mouse.wheel(0,120)
        expect(world).to_have_attribute("data-camera","tpp")
        for _ in range(4): page.mouse.wheel(0,-120)
        expect(world).to_have_attribute("data-camera","fpp")
      else:
        page.locator("#camera-mode").tap();expect(world).to_have_attribute("data-camera","tpp")
        page.locator("#camera-mode").tap();expect(world).to_have_attribute("data-camera","fpp")
      # Actual walking into the check-in interaction radius, then board the first flight.
      walk(page,0,6,mobile,cdp);expect(page.locator("#near")).to_have_text("Odprawa · karta pokładowa")
      button(page,"E · Sprawdź",mobile);expect(page.locator("#dialog-title")).to_have_text("Karta pokładowa")
      button(page,"Potwierdź",mobile);expect(page.locator("#progress")).to_have_text("1 / 4")
      walk(page,0,-17,mobile,cdp);expect(page.locator("#near")).to_have_text("Bramka A12 · odlot")
      page.screenshot(path=str(OUT/f"airport-gate-{label}.png"))
      button(page,"E · Bramka",mobile);button(page,"Wejdź na pokład",mobile)
      expect(page.locator("#dialog-title")).to_have_text("Przesiadka w Rydze");button(page,"Zaczynam",mobile)
      expect(world).to_have_attribute("data-stage","transfer");expect(world).to_have_attribute("data-camera","fpp")
      expect(page.locator("#progress")).to_have_text("2 / 4");expect(page.locator("#wallet")).to_have_text("23 €")
      page.wait_for_timeout(250);page.screenshot(path=str(OUT/f"airport-transfer-{label}.png"))
      walk(page,0,5,mobile,cdp);expect(page.locator("#near")).to_have_text("Tablica przesiadek · sprawdź bramkę")
      button(page,"E · Sprawdź",mobile);button(page,"Potwierdź",mobile);expect(page.locator("#progress")).to_have_text("3 / 4")
      walk(page,7,-16,mobile,cdp);expect(page.locator("#near")).to_have_text("Bramka B04 · dalsza podróż")
      page.screenshot(path=str(OUT/f"airport-transfer-gate-{label}.png"))
      button(page,"E · Bramka",mobile);button(page,"Wejdź na pokład",mobile)
      expect(page.locator("#dialog-title")).to_have_text("Dzień dobry, podróżniku!")
      expect(world).to_have_attribute("data-stage","lipawa");expect(page.locator("#clock")).to_have_text("09:35")
      expect(page.locator("#wallet")).to_have_text("23 €");expect(page.locator("#progress")).to_have_text("0 / 3")
      expect(page.locator(".osm-attribution")).to_be_visible()
      button(page,"Zwiedzam",mobile);expect(world).to_have_attribute("data-camera","tpp")
      expect(page.locator("#map-svg")).to_have_attribute("data-buildings","176")
      expect(page.locator("#airport-skip")).to_be_hidden()
      page.locator("#pause").tap() if mobile else page.locator("#pause").click()
      button(page,"Zacznij od nowa",mobile);expect(page.locator("#menu")).to_be_visible();expect(page.locator("canvas")).to_have_count(0)
      print(label,"PASS: actual FPP airport walk, check-in, two gates and transfer, city arrival/budget/time/reset",flush=True)
      # Optional skip within terminal, and non-plane travel flow on same page.
      start_plane(page,mobile);button(page,"Pomiń terminale →",mobile)
      expect(page.locator("#dialog-title")).to_have_text("Przejść od razu do Lipawy?")
      button(page,"Tak, jedź do Lipawy",mobile);expect(page.locator("#dialog-title")).to_have_text("Dzień dobry, podróżniku!")
      expect(page.locator("#wallet")).to_have_text("23 €");button(page,"Zwiedzam",mobile)
      page.locator("#pause").tap() if mobile else page.locator("#pause").click();button(page,"Zacznij od nowa",mobile)
      transport="coach" if mobile else "car";page.locator("[data-kind="+transport+"]").tap() if mobile else page.locator("[data-kind="+transport+"]").click()
      button(page,"Rozpocznij podróż →",mobile);expect(page.locator("#journey")).to_be_visible()
      button(page,"Dotrzyj na miejsce →",mobile);expect(page.locator("#dialog-title")).to_have_text("Dzień dobry, podróżniku!")
      expect(page.locator("#wallet")).to_have_text("36 €" if mobile else "30 €")
      assert not errors,errors;assert not bad,bad
      print(label,"PASS: skip, car/coach original itinerary, no JS/404 errors",flush=True);page.close()
    browser.close()
finally: server.shutdown()
