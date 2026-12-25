from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
server=ThreadingHTTPServer(("127.0.0.1",0),SimpleHTTPRequestHandler)
Thread(target=server.serve_forever,daemon=True).start()
from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(reduced_motion='reduce')
 p.context.grant_permissions(['clipboard-read','clipboard-write'])
 p.set_default_timeout(3000)
 p.on('pageerror',lambda e: print(e))
 for w in (1366,390,768,320):
  p.set_viewport_size(dict(width=w,height=850))
  p.goto(f'http://127.0.0.1:{server.server_port}/')
  p.evaluate('document.fonts.ready')
  assert p.evaluate("Array.from(document.querySelectorAll('.shows h3 a')).every(a=>document.getElementById(a.hash.slice(1)))")
  print(p.locator(".shows h3").all_text_contents())
  if w in (1366,390):p.screenshot(path=f'{w}.png')
  p.click(".cast button:last-child")
  assert p.locator("#portrait").get_attribute("alt").startswith("Smrt")
  p.click('.dock a:first-child')
  p.evaluate("location.hash=document.querySelectorAll('#program article')[60].id")
  p.wait_for_selector("#program article:target",timeout=2000)
  p.click('#program article:target .copy')
  assert p.evaluate('navigator.clipboard.readText()') == p.url
  p.reload()
  p.wait_for_selector('#program article:target')
  assert p.locator('.dock a').first.bounding_box()['height'] <= 62
  p.evaluate("scrollTo(0,0)")
  p.click('#play')
  p.wait_for_timeout(300)
  print(w,p.evaluate('document.querySelector("video").readyState'))
  p.keyboard.press('Escape')
  if w<760:
   p.click('#menu')
   p.click('nav a[href="#role"]')
  p.evaluate('document.querySelectorAll("details").forEach(el=>el.open=true)')
  print(p.evaluate('[document.body.scrollWidth,document.querySelectorAll("time").length]'))
 b.close()
