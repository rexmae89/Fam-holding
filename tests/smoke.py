"""Run after npm run build with Python Playwright and Chromium."""
from pathlib import Path
from shutil import which
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
root=Path(__file__).resolve().parents[1]/'dist'
url='http://fam.test/showroom/'
def serve(route):
    path=urlparse(route.request.url).path
    assert path.startswith('/showroom/'),path
    route.fulfill(path=root/(path[10:] or 'index.html'))
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=which('chromium'))
    static=browser.new_page(java_script_enabled=False)
    static.route('**/*',serve)
    static.goto(url+'vehicle-s550.html')
    assert 'S550' in static.inner_text('h1') and '۲۰۱۶' in static.inner_text('dl')
    static.close()
    for width in [360,1280]:
        p=browser.new_page(viewport={'width':width,'height':840},reduced_motion='reduce')
        p.set_default_timeout(4500)
        errors=[]
        p.on('pageerror',lambda e: errors.append(str(e)))
        p.route('**/*',serve)
        p.goto(url,wait_until='networkidle')
        p.wait_for_selector('.hero')
        p.evaluate("Promise.all(Array.from(document.images).map(i=>{i.loading='eager';return i.decode()}))")
        p.click('.marque.mercedes')
        p.wait_for_selector('.filters')
        p.fill('.search input','٢٠١٦ بنز')
        assert p.locator('article').count()==1
        p.click('article .save')
        p.click('.carLink')
        p.wait_for_selector('.details')
        assert 'vehicle-s550.html' in p.url
        assert 'S550' in p.title()
        p.click('.back')
        p.wait_for_selector('.filters')
        assert p.locator('.search input').input_value()=='٢٠١٦ بنز'
        p.click('.filters button')
        assert p.locator('article').count()==7
        p.locator('article .save').first.click()
        p.click('.resultsBar a')
        p.wait_for_selector('.comparison')
        p.reload(wait_until='networkidle')
        assert p.locator('article').count()==2
        assert p.evaluate('document.documentElement.scrollWidth')==width
        p.locator('.comparison a').first.click()
        p.wait_for_selector('.details')
        assert p.locator('.back').get_attribute('href')=='saved.html'
        p.click('.details .advice')
        p.wait_for_selector('.request')
        assert 'C300' in p.input_value('[name=model]')
        p.click('.request form button')
        p.wait_for_selector('.review')
        assert 'C300' in p.input_value('.review textarea')
        assert not p.locator('.request form').is_visible()
        p.goto(url+'#/cars/unknown')
        p.wait_for_selector('.empty h1')
        assert not errors,errors
        print(width,'OK',flush=True)
        p.close()
    browser.close()
