"""Browser regression checks for the production build (no project dependency).

Run: uv run --with playwright python scripts/check-ui.py --url http://localhost:4174/
Install Chromium once: uv run --with playwright python -m playwright install chromium
"""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--url', default='http://localhost:4174/')
parser.add_argument('--screenshots', type=Path)
args = parser.parse_args()
url = args.url.rstrip('/') + '/'
results = []
errors = []
failures = []


def check(name, condition):
    if not condition:
        raise AssertionError(name)
    results.append(name)


def capture(page, name, full=False):
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(args.screenshots / f'{name}.png'), full_page=full)


with sync_playwright() as p:
    import os
    browser = p.chromium.launch(headless=True, executable_path=os.getenv('CHROMIUM_PATH'))
    context = browser.new_context(viewport={'width': 1440, 'height': 1000}, color_scheme='dark')
    page = context.new_page()
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: failures.append(f'{r.status}: {r.url}') if r.status >= 400 else None)
    page.goto(url)
    page.wait_for_selector('#sensor-stage svg')
    page.wait_for_timeout(800)
    cinematic = page.locator('#story').count() > 0
    expected_sections = 8 if cinematic else 7
    check(f'All {expected_sections} portfolio sections exist', page.locator('main > section').count() == expected_sections)
    check('Three competency groups exist', page.locator('.pillars .skill').count() == 3)
    check('Eight competency groups before contact', page.locator('#kompetenzen .skill').count() == 8 and page.locator('#kompetenzen + #kontakt').count() == 1)
    check('ASTERICS links next to project', page.locator('[data-scene="asterics"].phase a[href*="github.com/hsa-ees/asterics"]').count() == 1 and page.locator('.phase[data-scene="asterics"] a[href*="youtube.com/watch?v=KgFjAnue5lo"]').count() == 1)
    check('Career content exists in its complete layout', (page.locator('.chapter').count() == 3 and page.locator('.phase').count() == 9) if cinematic else page.locator('.job').count() == 3)
    check('E-mail wiring preserved', page.locator('.contact__mail').get_attribute('href') == 'mailto:Temkeng4bewerbung@yahoo.com')
    check('Current year populated', page.locator('[data-year]').inner_text() == str(__import__('datetime').datetime.now().year))
    check('All anchor targets resolve', page.locator('a[href^="#"]').evaluate_all('(links) => links.every(a => document.getElementById(a.hash.slice(1)))'))
    check('External links retain safe target attributes', page.locator('a[target="_blank"]').evaluate_all('(links) => links.every(a => a.rel.includes("noopener"))'))
    check('All images load', page.locator('img').evaluate_all('(imgs) => imgs.every(i => i.complete && i.naturalWidth > 0)'))
    capture(page, 'desktop')
    check('Four GitHub projects', page.locator('#projekte .repo a[href^="https://github.com/TEMKENG/"]').count() == 4)
    check('Learning goals distinct', page.locator('#weiterbildung h3').count() == 2)
    # Pointer and keyboard must answer on fixed, resting hit areas.
    stage = page.locator('#sensor-stage')
    stage.focus()
    page.keyboard.press('ArrowRight')
    page.wait_for_timeout(900)
    check('Sensor figure answers keyboard input', page.locator('#sensor-read').inner_text() in ['Radar', 'LiDAR', 'Ultraschall'])
    page.keyboard.press('Escape')
    expect(page.locator('#sensor-read')).to_have_text('Sensorintegration')
    check('Sensor figure returns to rest', True)
    # Desktop fold, capped content and responsive overflow.
    for width in [320, 375, 390, 600, 768, 860, 861, 1024, 1280, 1440, 1920]:
        page.set_viewport_size({'width': width, 'height': 800})
        check(f'No horizontal overflow at {width}px', page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        if width == 1280:
            check('Hero actions fit the 1280×800 fold', page.locator('.hero__actions').bounding_box()['y'] + page.locator('.hero__actions').bounding_box()['height'] <= 800)
    # Mobile disclosure, keyboard return, links, direct anchor and outside click.
    page.set_viewport_size({'width': 390, 'height': 844})
    capture(page, 'mobile')
    toggle = page.locator('.nav__toggle')
    expect(page.locator('.nav__links')).not_to_be_visible()
    toggle.click()
    expect(toggle).to_have_attribute('aria-expanded', 'true')
    page.keyboard.press('Escape')
    expect(toggle).to_be_focused()
    expect(page.locator('.nav__links')).not_to_be_visible()
    check('Mobile menu Escape restores focus and hides links', True)
    toggle.click()
    page.mouse.click(380, 820)
    expect(toggle).to_have_attribute('aria-expanded', 'false')
    check('Mobile menu closes on outside click', True)
    toggle.click()
    experience_anchor = '#story' if cinematic else '#erfahrung'
    page.locator(f'.nav__links a[href="{experience_anchor}"]').click()
    expect(toggle).to_have_attribute('aria-expanded', 'false')
    page.wait_for_timeout(1200)
    check('Mobile anchor keeps its destination', page.url.endswith(experience_anchor))
    capture(page, 'experience-mobile')
    page.goto('about:blank')
    page.goto(url + '#kontakt')
    page.wait_for_function('document.querySelector("#kontakt").getBoundingClientRect().top >= 72 && document.querySelector("#kontakt").getBoundingClientRect().top <= 104')
    check('Direct contact anchor aligns after font loading', 72 <= page.locator('#kontakt').bounding_box()['y'] <= 104)
    capture(page, 'contact-mobile')
    # Original 3D API and HUD, explicit pause, switch back.
    page.goto(url)
    page.wait_for_selector('#sensor-stage svg')
    page.get_by_role('button', name='3D-Probefahrt', exact=True).click()
    expect(page.locator('[data-hud="points"]')).not_to_have_text('0', timeout=15000)
    check('Original Three.js scene renders and updates HUD', page.locator('#scene').evaluate('(c) => c.width > 0 && c.height > 0'))
    page.get_by_role('button', name='Pause', exact=True).click()
    before = page.locator('[data-hud="angle"]').inner_text()
    page.wait_for_timeout(400)
    check('3D pause stops the HUD clock', page.locator('[data-hud="angle"]').inner_text() == before)
    page.get_by_role('button', name='Fortsetzen', exact=True).click()
    expect(page.locator('.sensor__pause')).to_have_attribute('aria-pressed', 'false')
    capture(page, 'scene-mobile')
    page.get_by_role('button', name='Sensoransicht', exact=True).click()
    expect(page.locator('#sensor-stage')).to_be_visible()
    check('Sensor view returns without remounting', page.locator('#sensor-stage svg').count() == 1)
    # Brand page uses the same public tokens and original files.
    page.goto(url + 'brand/')
    check('Brand page loads every original SVG', page.locator('img').evaluate_all('(imgs) => imgs.length === 6 && imgs.every(i => i.complete && i.naturalWidth > 0)'))
    capture(page, 'brand-mobile')
    # Reduced motion uses a still frame, with real HUD point count and no pause control.
    reduced = browser.new_context(viewport={'width': 1280, 'height': 800}, reduced_motion='reduce')
    rp = reduced.new_page()
    rp.on('pageerror', lambda e: errors.append(str(e)))
    rp.goto(url)
    rp.wait_for_selector('#sensor-stage svg')
    check('Reduced motion disables smooth scrolling', rp.evaluate('getComputedStyle(document.documentElement).scrollBehavior') == 'auto')
    rp.get_by_role('button', name='3D-Probefahrt', exact=True).click()
    expect(rp.locator('[data-hud="points"]')).not_to_have_text('0', timeout=15000)
    expect(rp.locator('.sensor__pause')).not_to_be_visible()
    check('Reduced-motion scene has zero speed', rp.locator('[data-hud="speed"]').inner_text() == '0')
    capture(rp, 'reduced-motion')
    # A missing GPU does not remove any content or the SVG interaction.
    no_gpu = browser.new_context(viewport={'width': 390, 'height': 844})
    no_gpu.add_init_script('const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function(type, ...args) {return type.startsWith("webgl") ? null : get.call(this, type, ...args)}')
    gp = no_gpu.new_page(); gp.goto(url)
    gp.wait_for_selector('#sensor-stage svg')
    expect(gp.get_by_role('button', name='3D nicht verfügbar')).to_be_disabled()
    check('No-WebGL fallback keeps sensor figure and content', (gp.locator('.phase').count() == 9 and gp.locator('.story--static').count() == 1) if cinematic else gp.locator('.job').count() == 3)
    # Core information and navigation remain usable with scripting disabled.
    no_js = browser.new_context(viewport={'width': 390, 'height': 844}, java_script_enabled=False)
    np = no_js.new_page(); np.goto(url)
    expect(np.locator('.nav__links')).to_be_visible()
    check('No-JavaScript static drawing loads', np.locator('#sensor-stage img').evaluate('(i) => i.complete && i.naturalWidth > 0'))
    check('No-JavaScript contact fallback remains readable', '[at]' in np.locator('.contact__mail').inner_text())
    check('No-JavaScript page has no horizontal overflow', np.evaluate('document.documentElement.scrollWidth <= innerWidth'))
    capture(np, 'no-javascript', full=True)
    check('No JavaScript exceptions', not errors)
    check('No failed assets or HTTP requests', not failures)
    browser.close()

print(json.dumps({'passed': len(results), 'checks': results, 'errors': errors, 'failedRequests': failures}, ensure_ascii=False, indent=2))
