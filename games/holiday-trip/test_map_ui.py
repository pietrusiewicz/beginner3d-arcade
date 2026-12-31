"""Real desktop/mobile map navigation; same game movement and OSM extract."""
import functools,http.server,os,pathlib,threading,math
from playwright.sync_api import sync_playwright,expect
ROOT=pathlib.Path(__file__).resolve().parents[2]
OUT=pathlib.Path(os.environ.get("HOLIDAY_SCREENSHOTS",str(ROOT/"screenshots")))
OUT.mkdir(parents=True,exist_ok=True)
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(ROOT)))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f"http://127.0.0.1:{server.server_port}/games/holiday-trip/"
def pose(page):
    return tuple(float(v) for v in page.locator("#map-player").evaluate("e=>[e.dataset.x,e.dataset.z]"))
def centered(page):
    return page.locator("#map-player").evaluate("""e=>{
        const p=new DOMPoint(0,0).matrixTransform(e.getScreenCTM());
        const b=e.ownerSVGElement.getBoundingClientRect();
        return Math.hypot(p.x-(b.left+b.width/2),p.y-(b.top+b.height/2));}""")
def no_overlap(page):
    return page.evaluate("""()=>{
        const map=document.querySelector('.minimap').getBoundingClientRect(),cam=document.querySelector('.camera-tools').getBoundingClientRect(),prompt=document.querySelector('.prompt').getBoundingClientRect();
        const intersects=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top;
        return map.left>=0&&map.right<=innerWidth&&map.top>=0&&map.bottom<=innerHeight&&!intersects(map,cam)&&!intersects(map,prompt);
    }""")
try:
 with sync_playwright() as p:
    browser=p.chromium.launch(**({"channel":"chrome"} if os.name=="nt" else ({"executable_path":os.environ["CHROMIUM_PATH"]} if "CHROMIUM_PATH" in os.environ else {})),headless=True,args=["--no-sandbox","--enable-unsafe-swiftshader","--disable-dev-shm-usage"])
    for label,viewport in [("desktop",{"width":1365,"height":920}),("mobile",{"width":390,"height":844})]:
      page=browser.new_page(viewport=viewport,has_touch=label=="mobile",is_mobile=label=="mobile")
      errors=[];bad=[]
      page.on("pageerror",lambda e:errors.append(str(e)))
      page.on("response",lambda r:bad.append(r.url) if r.status>=400 else None)
      page.goto(base);page.locator("#depart").click();page.locator("#skip").click();page.get_by_role("button",name="Zwiedzam").click()
      expect(page.locator("#world canvas")).to_be_visible()
      map=page.locator("#map-svg")
      expect(map).to_have_attribute("data-follow","true")
      expect(map).to_have_attribute("data-roads","134")
      assert map.locator("#map-outside").count()==1
      expect(page.locator(".osm-attribution")).to_be_visible()
      assert page.locator("[data-layer=buildings] polygon").count()==page.evaluate("HOLIDAY_OSM.buildings.length")
      assert page.locator("[data-layer=water] polygon").count()==page.evaluate("HOLIDAY_OSM.water.length")
      assert page.locator("[data-layer=paths] path").count()>0
      expect(page.locator("#map-target-distance")).to_have_attribute("data-point","map")
      page.wait_for_timeout(250)
      assert centered(page)<1.5
      assert no_overlap(page)
      x,z=pose(page)
      expected=page.evaluate("({x,z})=>Math.round(Math.hypot(...[HolidayMap.points.find(p=>p.id==='map').x-x,HolidayMap.points.find(p=>p.id==='map').z-z]))",{"x":x,"z":z})
      assert abs(int(page.locator("#map-target-distance").get_attribute("data-distance"))-expected)<=1
      page.screenshot(path=str(OUT/f"map-follow-{label}.png"))
      old=page.locator("[data-layer=geography]").get_attribute("transform")
      page.locator("#map-zoom-in").click();expect(map).to_have_attribute("data-zoom","2")
      assert page.locator("[data-layer=geography]").get_attribute("transform")!=old
      assert centered(page)<1.5
      page.locator("#map-zoom-out").click();expect(map).to_have_attribute("data-zoom","1")
      page.locator("#map-overview").click();expect(map).to_have_attribute("data-follow","false")
      assert page.locator("#map-svg [data-point]:visible").count()==4
      expect(page.locator("#map-layer-legend")).to_be_visible()
      assert page.locator("#map-zoom-in").is_disabled()
      marker=page.locator("#map-svg [data-point=photo] circle")
      (marker.tap if label=="mobile" else marker.click)()
      expect(page.locator("#map-target-distance")).to_have_attribute("data-point","photo")
      assert int(page.locator("#map-target-distance").get_attribute("data-distance"))>300
      page.screenshot(path=str(OUT/f"map-overview-{label}.png"))
      page.locator("#map-overview").click();expect(map).to_have_attribute("data-follow","true")
      expect(page.locator("#map-svg [data-point=photo]")).to_have_attribute("data-offscreen","true")
      assert centered(page)<1.5
      page.screenshot(path=str(OUT/f"map-offscreen-{label}.png"))
      page.locator("#map-next-target").click();expect(page.locator("#map-target-distance")).to_have_attribute("data-point","return")
      page.locator("#camera-mode").click();expect(page.locator("#world")).to_have_attribute("data-camera","fpp")
      expect(map).to_have_attribute("data-zoom","1")
      page.locator("#camera-mode").click();expect(page.locator("#world")).to_have_attribute("data-camera","tpp")
      before=pose(page)
      yaw_before=float(page.locator("#world").get_attribute("data-yaw"))
      if label=="desktop":
       # Focus world by actual pointer drag; keyboard movement and heading still work.
       world=page.locator("#world");r=world.bounding_box()
       page.mouse.move(r["x"]+r["width"]*.56,r["y"]+r["height"]*.43)
       page.mouse.down();page.mouse.move(r["x"]+r["width"]*.56+35,r["y"]+r["height"]*.43);page.mouse.up()
       page.keyboard.down("d");page.wait_for_timeout(850);page.keyboard.up("d")
      else:
       cdp=page.context.new_cdp_session(page)
       # Genuine touch drag looks around before moving; no keyboard input on mobile.
       cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":200,"y":400}]})
       cdp.send("Input.dispatchTouchEvent",{"type":"touchMove","touchPoints":[{"x":236,"y":400}]})
       cdp.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
       r=page.locator("[data-move=right]").bounding_box()
       cdp.send("Input.dispatchTouchEvent",{"type":"touchStart","touchPoints":[{"x":r["x"]+r["width"]/2,"y":r["y"]+r["height"]/2}]})
       page.wait_for_timeout(750)
       cdp.send("Input.dispatchTouchEvent",{"type":"touchEnd","touchPoints":[]})
      after=pose(page)
      yaw_after=float(page.locator("#world").get_attribute("data-yaw"))
      assert abs(yaw_after-yaw_before)>.05
      heading=page.locator("#map-player").get_attribute("transform")
      assert "rotate(" in heading
      assert math.hypot(after[0]-before[0],after[1]-before[1])>1,(before,after)
      assert centered(page)<1.5
      expect(map).to_have_attribute("data-follow","true")
      assert no_overlap(page)
      page.screenshot(path=str(OUT/f"map-movement-{label}.png"))
      # Move the test fixture to the mapped information point, then use the real quest UI.
      page.locator("#map-next-target").click();expect(page.locator("#map-target-distance")).to_have_attribute("data-point","map")
      page.evaluate("()=>{const p=HolidayMap.points.find(p=>p.id===\u0027map\u0027);state.x=p.x;state.z=p.z}")
      expect(page.locator("#interact")).to_be_enabled();page.locator("#interact").click()
      page.get_by_role("button",name="Zapisz w dzienniku").click()
      expect(page.locator("#map-target-distance")).to_have_attribute("data-point","museum")
      expect(page.locator("#map-svg [data-point=map]")).to_contain_text("✓")
      # Another stage can replace SVG children while paused; the city controls must disappear.
      page.evaluate("""()=>{state.paused=true;const m=document.querySelector(\u0027#map-svg\u0027);const node=document.createElementNS(\u0027http://www.w3.org/2000/svg\u0027,\u0027path\u0027);node.id=\u0027map-player\u0027;m.replaceChildren(node)}""")
      expect(page.locator("#map-nav-tools")).to_be_hidden()
      assert not errors and not bad,(errors,bad)
      print(label,"layer counts, zoom, full map, mission labels and distance, follow/heading, TPP/FPP and movement passed")
      page.close()
    browser.close()
finally:server.shutdown();server.server_close()
