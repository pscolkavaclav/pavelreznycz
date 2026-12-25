from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
server=ThreadingHTTPServer(("127.0.0.1",0),SimpleHTTPRequestHandler)
Thread(target=server.serve_forever,daemon=True).start()
from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
 p=b.new_page(reduced_motion='reduce')
 p.on('pageerror',lambda e: print(e))
 for w in (1366,390,768,320):
  p.set_viewport_size(dict(width=w,height=850))
  p.goto(f'http://127.0.0.1:{server.server_port}/')
  p.evaluate('document.fonts.ready')
  if w in (1366,390):p.screenshot(path=f'{w}.png')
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
