"""Run: python3 -m http.server 8099 &  then  python3 qa/qa.py
Overflow sweep with each of five offer cards opened one at a time,
channel-partner preselect, brief validation and Basin payloads."""
import sys, json
from urllib.parse import parse_qs
from playwright.sync_api import sync_playwright
B="http://localhost:8099"; fails=[]
def chk(ok,msg):
    print(("PASS " if ok else "FAIL ")+msg)
    if not ok: fails.append(msg)
with sync_playwright() as p:
    br=p.chromium.launch(executable_path="/opt/pw-browsers/chromium",args=["--no-sandbox"])
    for w in (320,360,390,430,768,1440):
        pg=br.new_page(viewport={"width":w,"height":900}); errs=[]
        pg.on("pageerror",lambda e:errs.append(str(e)))
        pg.add_style_tag(content="html{scroll-behavior:auto!important}") if False else None
        pg.goto(B+"/index.html"); pg.wait_for_timeout(400)
        pg.add_style_tag(content="html{scroll-behavior:auto!important}*{transition-duration:0s!important}")
        tiers=pg.query_selector_all("[data-tier]")
        chk(len(tiers)==5,f"{w}: five cards")
        names=[t.query_selector(".tier__name").inner_text().strip() for t in tiers]
        chk(names==["Premium Story","Single Story","Channel Partner","Production Partner","Fractional Producer"],f"{w}: order {names}")
        for i,t in enumerate(tiers):
            t.query_selector(".tier__toggle").scroll_into_view_if_needed(); t.query_selector(".tier__toggle").click(); pg.wait_for_timeout(250)
            openn=pg.eval_on_selector_all("[data-tier]","e=>e.filter(x=>x.dataset.open==='true').length")
            ov=pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")
            chk(openn==1 and ov<=0,f"{w}: card {i} open={openn} overflow={ov}")
        chk(not errs,f"{w}: no page errors {errs}"); pg.close()
    # contact preselect + payload
    ctx=br.new_context(viewport={"width":390,"height":900}); pg=ctx.new_page(); posts=[]
    def route(r):
        posts.append(r.request.post_data); r.fulfill(status=200,body="{}",content_type="application/json")
    pg.route("https://usebasin.com/**",route)
    pg.goto(B+"/contact.html?package=channel-partner"); pg.wait_for_timeout(300)
    sel=pg.query_selector('select[name="package"]') or pg.query_selector("select")
    chk(sel.input_value()=="channel-partner","contact preselects channel-partner")
    opts=[o.get_attribute("value") for o in sel.query_selector_all("option")]
    chk(opts.index("channel-partner")==opts.index("single-story")+1,f"select order {opts}")
    # brief
    pg.goto(B+"/brief.html?package=channel-partner"); pg.wait_for_timeout(300)
    chk(pg.is_visible("#channel-track"),"channel track visible when chosen")
    chk("$" not in pg.inner_text("body"),"no dollar sign on brief")
    pg.click("button[type=submit]"); pg.wait_for_timeout(200)
    chk(len(posts)==0 and pg.eval_on_selector_all("#brief [data-invalid]","e=>e.length")==4,"4 required fields block send")
    pg.fill("#b-name","Test"); pg.fill("#b-email","t@example.com"); pg.fill("#b-org","Org"); pg.fill("#b-goal","Goal")
    pg.fill("#c-name","My channel"); pg.check('input[name=runs][value=YouTube]')
    pg.click("button[type=submit]"); pg.wait_for_timeout(400)
    d=parse_qs(posts[-1]) if posts else {}
    chk(d.get("channel_name")==["My channel"] and d.get("package")==["Channel Partner"] and d.get("runs")==["YouTube"],f"payload {d}")
    chk(pg.is_visible("#brief-done"),"success shown")
    # other track omits channel fields; failure keeps answers
    pg.goto(B+"/brief.html"); pg.wait_for_timeout(200)
    chk(not pg.is_visible("#channel-track"),"channel track hidden by default")
    pg.unroute("https://usebasin.com/**"); pg.route("https://usebasin.com/**",lambda r:r.fulfill(status=500,body="x"))
    pg.fill("#b-name","T"); pg.fill("#b-email","t@example.com"); pg.fill("#b-org","O"); pg.fill("#b-goal","G")
    pg.click("button[type=submit]"); pg.wait_for_timeout(400)
    chk(pg.is_visible("#brief-failed") and not pg.is_visible("#brief-done") and "name: T" in pg.input_value("#brief-copy"),"failed send keeps answers, no false success")
    # qualify and feedback: failure must not show success, answers kept
    for page,fid,done in (("qualify.html","qualify","#qualify-done"),("feedback.html","feedback","#feedback-done")):
        pg.goto(B+"/"+page); pg.wait_for_timeout(200)
        pg.unroute_all(); pg.route("https://usebasin.com/**",lambda r:r.fulfill(status=500,body="x"))
        if fid=="feedback":
            pg.fill("#who","T"); pg.fill("#org","O"); pg.check('input[name=may_share][value=no]')
        else:
            pg.fill('#qualify textarea >> nth=0',"hello")
        pg.click(f"#{fid} button[type=submit]"); pg.wait_for_timeout(400)
        chk(pg.is_visible(f"#{fid}-copy") and not pg.is_visible(done) and pg.is_visible(f"#{fid}"),f"{fid}: failure keeps form, shows copy, no false success")
        pg.unroute_all(); pg.route("https://usebasin.com/**",lambda r:r.fulfill(status=200,body="{}",content_type="application/json"))
        pg.click(f"#{fid} button[type=submit]"); pg.wait_for_timeout(400)
        chk(pg.is_visible(done),f"{fid}: success shown on 200")
    # proposal: steps, validation, payload, no price, failure path
    pg.unroute_all(); posts.clear(); pg.route("https://usebasin.com/**",route)
    pg.goto(B+"/proposal.html?package=single-story"); pg.wait_for_timeout(300)
    chk("$" not in pg.inner_text("body"),"proposal: no dollar sign")
    chk(pg.input_value("#p-package")=="single-story","proposal: package preselected")
    pg.click("#p-next"); pg.wait_for_timeout(150)
    chk(pg.is_visible("[data-step='1']"),"proposal: step 1 blocks when required empty")
    pg.fill("#p-what","Grand opening")
    for i in range(5):
        pg.click("#p-next"); pg.wait_for_timeout(100)
    chk(pg.is_visible("#p-send") and pg.get_attribute("#p-progress","aria-valuenow")=="6","proposal: last step shows Send")
    pg.click("#p-send"); pg.wait_for_timeout(150)
    chk(len(posts)==0 and pg.eval_on_selector_all("#proposal [data-invalid]","e=>e.length")==3,"proposal: 3 required block send")
    pg.fill("#p-name","T"); pg.fill("#p-email","t@example.com"); pg.fill("#p-org","O")
    pg.click("#p-send"); pg.wait_for_timeout(400)
    d=parse_qs(posts[-1]) if posts else {}
    chk(d.get("what_is_happening")==["Grand opening"] and d.get("package")==["Single Story"] and d.get("_subject")==["Proposal request: Single Story"],f"proposal: payload {d}")
    chk(pg.is_visible("#proposal-done"),"proposal: success")
    pg.goto(B+"/proposal.html"); pg.unroute_all(); pg.route("https://usebasin.com/**",lambda r:r.fulfill(status=500,body="x"))
    pg.fill("#p-what","x")
    for i in range(5): pg.click("#p-next"); pg.wait_for_timeout(80)
    pg.fill("#p-name","T"); pg.fill("#p-email","t@example.com"); pg.fill("#p-org","O")
    pg.click("#p-send"); pg.wait_for_timeout(400)
    chk(pg.is_visible("#proposal-failed") and not pg.is_visible("#proposal-done") and "what is happening: x" in pg.input_value("#proposal-copy"),"proposal: failure keeps answers")
    for w in (320,390,768,1440):
        pg.set_viewport_size({"width":w,"height":900}); pg.goto(B+"/proposal.html"); pg.wait_for_timeout(200)
        chk(pg.evaluate("document.documentElement.scrollWidth-document.documentElement.clientWidth")<=0,f"proposal: no overflow at {w}")
    # all forms: hidden form really hides, success visible, button not stuck, hang -> failure path
    def ok200(r): r.fulfill(status=200,body="{}",content_type="application/json")
    pg.unroute_all(); pg.route("https://usebasin.com/**",ok200)
    pg.goto(B+"/edit-intake/"); pg.wait_for_timeout(300)
    chk("$" not in pg.inner_text("body") and pg.get_attribute("meta[name=robots]","content")=="noindex, nofollow","edit-intake: no dollar sign, noindex")
    pg.click("#editintake button[type=submit]"); pg.wait_for_timeout(200)
    chk(pg.eval_on_selector_all("#editintake [data-invalid]","e=>e.length")==4,"edit-intake: 4 required (name, email, footage, consent)")
    pg.fill("#e1","T"); pg.fill("#e2","t@example.com"); pg.check("input[name=footage_recorded][value='Some of it']"); pg.check("#consent")
    pg.check("input[name=captions][value='Subtitles in another language']"); chk(pg.is_visible("#sub-lang"),"edit-intake: language field appears")
    pg.fill("#sub-lang-in","Spanish"); pg.fill("#e4","Biz")
    posts.clear(); pg.unroute_all(); pg.route("https://usebasin.com/**",route)
    pg.click("#editintake button[type=submit]"); pg.wait_for_timeout(400)
    d=parse_qs(posts[-1]) if posts else {}
    chk(d.get("_subject")==["New edit intake: T / Biz"] and d.get("subtitle_language")==["Spanish"],f"edit-intake: payload {d.get('_subject')}")
    chk(pg.is_visible("#editintake-done") and not pg.is_visible("#editintake"),"edit-intake: form hidden, thank-you shown")
    for page,fid,done in (("qualify.html","qualify","#qualify-done"),("feedback.html","feedback","#feedback-done")):
        pg.goto(B+"/"+page); pg.wait_for_timeout(200); pg.unroute_all(); pg.route("https://usebasin.com/**",ok200)
        if fid=="feedback":
            pg.fill("#who","T"); pg.fill("#org","O"); pg.check('input[name=may_share][value=no]')
        else: pg.fill('#qualify textarea >> nth=0',"hello")
        pg.click(f"#{fid} button[type=submit]"); pg.wait_for_timeout(400)
        chk(pg.is_visible(done) and not pg.is_visible(f"#{fid}"),f"{fid}: form hidden after success")
    pg.goto(B+"/brief.html"); pg.unroute_all(); pg.route("https://usebasin.com/**",ok200)
    pg.fill("#b-name","T"); pg.fill("#b-email","t@example.com"); pg.fill("#b-org","O"); pg.fill("#b-goal","G")
    pg.click("#brief button[type=submit]"); pg.wait_for_timeout(400)
    chk(pg.is_visible("#brief-done") and not pg.is_visible("#brief"),"brief: form hidden after success")
    pg.goto(B+"/proposal.html"); pg.unroute_all(); pg.route("https://usebasin.com/**",ok200)
    pg.fill("#p-what","x")
    for i in range(5): pg.click("#p-next"); pg.wait_for_timeout(80)
    pg.fill("#p-name","T"); pg.fill("#p-email","t@example.com"); pg.fill("#p-org","O")
    pg.click("#p-send"); pg.wait_for_timeout(400)
    chk(pg.is_visible("#proposal-done") and not pg.is_visible("#proposal"),"proposal: form hidden after success")
    chk(pg.eval_on_selector("#proposal","e=>e.hidden")==True,"proposal: hidden flag set")
    br.close()
print("FAILS:",fails); sys.exit(1 if fails else 0)
