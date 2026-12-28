import os, shutil, subprocess, time
from playwright.sync_api import sync_playwright, expect
server=subprocess.Popen(['node','node_modules/vite/bin/vite.js','preview','--mode','staging','--port','4191'],stdout=subprocess.DEVNULL)
try:
 from urllib.request import build_opener, ProxyHandler
 opener=build_opener(ProxyHandler({}))
 for attempt in range(50):
  try:
   opener.open('http://localhost:4191/AMS-staging/').close()
   break
  except OSError: time.sleep(.1)
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROME_BIN') or shutil.which('google-chrome'),args=['--no-sandbox'])
  page=browser.new_page(viewport={'width':1440,'height':900})
  errors=[]
  page.on('pageerror',lambda e: errors.append(str(e)))
  page.goto('http://localhost:4191/AMS-staging/')
  expect(page.get_by_role('heading',name='Dashboard',exact=True)).to_be_visible()
  page.get_by_role('button',name='External Audit / UNA',exact=True).click()
  page.evaluate("localStorage.setItem('ams.una.v1','production sentinel')")
  expect(page.get_by_text('STAGING',exact=True)).to_be_visible()
  page.get_by_role('button',name='Configure audit',exact=True).click()
  page.get_by_label('Certificate expiry',exact=True).fill('2029-03-19')
  page.get_by_role('button',name='Save changes',exact=True).click()
  expect(page.locator('.window-copy h2')).to_contain_text('19 Sept')
  expect(page.locator('.due strong')).to_have_text('19 Mar 2028')
  page.get_by_role('button',name='Cycle analysis',exact=True).click()
  expect(page.get_by_role('heading',name='Due date method comparison')).to_be_visible()
  for width in [390,768,1440]:
   page.set_viewport_size({'width':width,'height':900})
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
  page.reload()
  expect(page.locator('.due strong')).to_have_text('19 Mar 2028')
  assert page.evaluate("localStorage.getItem('ams.una.v1')")=='production sentinel'
  assert page.evaluate("JSON.parse(localStorage.getItem('ams.staging.una.v1')).config.expiry")=='2029-03-19'
  page.get_by_role('button',name='Configure audit',exact=True).click()
  page.get_by_label('Calculation method').select_option('manual')
  page.get_by_label('Official due date',exact=True).fill('2027-11-24')
  page.get_by_role('button',name='Save changes',exact=True).click()
  expect(page.locator('.due')).to_contain_text('Estimated')
  expect(page.locator('.kpi strong').first).to_have_text('93')
  page.get_by_role('button',name='Switch to Bahasa Indonesia').click()
  expect(page.locator('.due')).to_contain_text('Estimasi')
  assert not errors,errors
  print("Desktop/tablet/mobile, EN/ID, manual and certificate date entry, preview, refresh and storage isolation passed")
  patrol=browser.new_page(viewport={"width":360,"height":800})
  patrol.on("pageerror",lambda e:errors.append(str(e)))
  patrol.goto("http://localhost:4191/AMS-staging/#/patrol")
  pt=patrol.locator(".pt")
  def click(label):
   pt.get_by_role("button",name=label,exact=True).click(timeout=10000)
  def fit():
   for w in [360,390,768,1024,1280,1366,1440,1920]:
    patrol.set_viewport_size({"width":w,"height":800})
    assert patrol.evaluate("document.documentElement.scrollWidth<=innerWidth"),w
   patrol.set_viewport_size({"width":360,"height":800})
  expect(pt.get_by_text("Department",exact=True)).to_be_visible(timeout=15000)
  fit()
  pt.locator('[list="pt-dept"]').fill("QA")
  pt.locator('[list="pt-area"]').fill("Line 1")
  click("Start patrol")
  click("Finish patrol")
  expect(pt.get_by_text("No findings here.",exact=True)).to_be_visible()
  click("Patrol")
  click("Start patrol")
  img={"name":"sample.png","mimeType":"image/png","buffer":patrol.screenshot()}
  pt.locator("input[capture]").set_input_files(img)
  expect(pt.locator(".pt-thumb")).to_have_count(1)
  fit()
  click("Save draft")
  expect(pt.locator(".pt-row")).to_have_count(1)
  patrol.wait_for_function("!!navigator.serviceWorker.controller",timeout=20000)
  patrol.context.set_offline(True)
  patrol.reload()
  pt.get_by_role("button",name="View photo").click(timeout=10000)
  expect(pt.locator("dialog[open]")).to_be_visible()
  click("Close")
  pt.locator(".pt-row>button.pt-edit").click(timeout=10000)
  pt.locator("textarea").first.fill("Sample observation")
  pt.locator("select").nth(0).select_option("GMP")
  pt.locator("select").nth(1).select_option("low")
  click("Save")
  click("Finish patrol")
  patrol.context.set_offline(False)
  click("Analysis")
  expect(pt.get_by_text("GMP",exact=True).first).to_be_visible()
  patrol.get_by_role("button",name="Toggle theme").click()
  patrol.get_by_role("button",name="Switch to Bahasa Indonesia").click()
  expect(pt.get_by_text("Analisis",exact=True)).to_be_visible()
  fit()
  assert not errors,errors
  print("Patrol: zero findings, image, draft, offline reload, analysis, ID, dark and responsive passed")
  studio=browser.new_page(viewport={"width":360,"height":800})
  studio.on("pageerror",lambda e:errors.append(str(e)))
  studio.goto("http://localhost:4191/AMS-staging/#/dashboard")
  def check_layout(name):
   for width in [360,390,768,1024,1280,1366,1440,1920]:
    studio.set_viewport_size({"width":width,"height":800})
    assert studio.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(name,width)
    if width<760:
     expect(studio.locator(".studio-dock")).to_be_visible()
     assert studio.locator(".studio-dock a").first.bounding_box()["height"]>=44
   studio.set_viewport_size({"width":360,"height":800})
  first=studio.locator(".home-left a[href*='focus=']").first
  expect(first).to_be_visible(timeout=12000)
  check_layout("dashboard")
  code=first.locator("strong").inner_text()
  first.click()
  expect(studio.locator(".dm")).to_be_visible()
  expect(studio.locator(".dm")).to_contain_text(code)
  studio.locator('.studio-dock a[href="#/documents"]').click()
  expect(studio.locator(".studio-records")).to_be_visible()
  check_layout("register")
  studio.locator(".studio-reg select").first.select_option("verified")
  expect(studio.locator('[data-map=verified]').first).to_be_visible()
  studio.locator(".studio-reg .dm-primary").first.click()
  expect(studio.locator(".dm-dialog")).to_be_visible()
  expect(studio.locator(".studio-dock")).not_to_be_visible()
  studio.keyboard.press("Escape")
  studio.locator('.studio-dock a[href="#/internal"]').click()
  expect(studio.locator(".ia-content")).to_be_visible()
  check_layout("audit")
  assert not errors,errors
  print("Dashboard, review links, register, filters, drawer and audit layouts passed")
  browser.close()
finally:server.terminate()
