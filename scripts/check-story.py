"""Exercise the real Cinematic production build, not mocked world factories.

uv run --with playwright python scripts/check-story.py --url http://localhost:4184/
Optional --screenshots .ui-review/story (screenshots include no user input/data).
"""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--url', default='http://localhost:4184/')
parser.add_argument('--screenshots', type=Path)
args = parser.parse_args()
url = args.url.rstrip('/') + '/'
results, errors, failures = [], [], []
CHAPTERS = [('studium', 6), ('efs', 4), ('vaiva', 4), ('kameni', 3), ('nlp', 5)]

# Count draws per canvas; unrelated Hairline/GSAP RAF activity must not mask a
# frozen/paused WebGL renderer. Install before application scripts execute.
DRAW_PROBE = '''(() => {
  const get = HTMLCanvasElement.prototype.getContext;
  window.__storyDraws = new WeakMap();
  HTMLCanvasElement.prototype.getContext = function(type, ...args) {
    const gl = get.call(this, type, ...args);
    if (gl && type.startsWith('webgl') && !gl.__drawProbe) {
      gl.__drawProbe = true;
      const canvas = this;
      for (const key of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']) {
        if (typeof gl[key] !== 'function') continue;
        const draw = gl[key].bind(gl);
        gl[key] = (...values) => { window.__storyDraws.set(canvas, (window.__storyDraws.get(canvas) || 0) + 1); return draw(...values); };
      }
    }
    return gl;
  };
})();'''


def check(name, condition):
    if not condition:
        raise AssertionError(name)
    results.append(name)


def instrument(page):
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('response', lambda r: failures.append(f'{r.status}: {r.url}') if r.status >= 400 else None)
    page.add_init_script(DRAW_PROBE)


def snapshot(page, name):
    if args.screenshots:
        args.screenshots.mkdir(parents=True, exist_ok=True)
        page.screenshot(path=str(args.screenshots / f'{name}.png'))


def draw_count(page):
    return page.evaluate('window.__storyDraws.get(document.querySelector(".story__canvas")) || 0')


def phase(page, chapter, index):
    target = page.locator(f'#kapitel-{chapter} .phase').nth(index)
    # First enter the chapter, then account for the sticky panel on small screens.
    target.evaluate('(el) => el.scrollIntoView({block:"center",behavior:"instant"})')
    page.wait_for_timeout(40)
    target.evaluate('''(el) => {
      let line = innerHeight * .5;
      if (innerWidth < 900) {
        const bottom = Math.min(document.querySelector('.story__visual').getBoundingClientRect().bottom, innerHeight*.7);
        line = bottom + Math.max(0, innerHeight-bottom)*.35;
      }
      scrollTo({top:el.getBoundingClientRect().top + scrollY - line + 8,behavior:'instant'});
    }''')
    page.wait_for_function('''([c,i]) => {
      const stage=document.querySelector('.story__stage');
      return stage.dataset.chapter===c && stage.dataset.phase===String(i) && stage.getAttribute('aria-busy')==='false';
    }''', arg=[chapter, index], timeout=20000)
    check(f'{page.viewport_size["width"]}px: {chapter} phase {index + 1}', target.evaluate('(el) => el.classList.contains("is-active")'))


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    for width in [1440, 390]:
        context = browser.new_context(viewport={'width': width, 'height': 1000 if width == 1440 else 844}, color_scheme='dark', has_touch=width == 390)
        page = context.new_page(); instrument(page)
        page.goto(url + '#story')
        page.wait_for_selector('.story--live')
        for chapter, count in CHAPTERS:
            for index in range(count):
                phase(page, chapter, index)
            check(f'{width}px: {chapter} has real rendered geometry', draw_count(page) > 0)
        for chapter, count in reversed(CHAPTERS):
            for index in reversed(range(count)):
                phase(page, chapter, index)
        check(f'{width}px: story never overflows horizontally', page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        check(f'{width}px: generated chapter heading hierarchy', page.locator('.chapter__head > h3').count() == 5 and page.locator('.phase > h4').count() == 22)
        # Pause includes chapter changes: no hidden renderer loop, static controls still work.
        phase(page, 'vaiva', 2)
        page.locator('.story__pause').click()
        expect(page.locator('.story__pause')).to_have_attribute('aria-pressed', 'true')
        page.wait_for_timeout(250); before = draw_count(page); page.wait_for_timeout(250)
        check(f'{width}px: pause stops actual WebGL draws', draw_count(page) == before)
        page.locator('.story__canvas').focus(); page.keyboard.press('ArrowRight'); page.wait_for_timeout(100)
        check(f'{width}px: keyboard orbit redraws a paused world', draw_count(page) > before)
        page.locator('.story__replay').click(); page.wait_for_timeout(100)
        check(f'{width}px: replay keeps the selected phase', page.locator('.story__stage').get_attribute('data-phase') == '2')
        phase(page, 'nlp', 4)
        # Scroll to the optional form without restarting the current world.
        field = page.locator('#nlp-input'); field.fill('schlecht kaputt langsam')
        page.locator('.nlp-form button[type=submit]').click()
        expect(page.locator('.nlp-why')).to_contain_text('schlecht')
        value = page.locator('.nlp-bar').nth(2).locator('span').last.inner_text()
        check(f'{width}px: actual local classifier responds to input', int(''.join(filter(str.isdigit, value))) > 80)
        field.fill('<img src=x onerror=alert(1)> schlecht')
        page.locator('.nlp-form button[type=submit]').click()
        check(f'{width}px: classifier keeps untrusted input as text', page.locator('.chapter__ui img').count() == 0)
        phase(page, 'nlp', 4)
        page.wait_for_timeout(200)
        snapshot(page, f'nlp-{width}')
        phase(page, 'vaiva', 2); page.wait_for_timeout(200)
        snapshot(page, f'vaiva-{width}')
        page.locator('.story__pause').click()
        expect(page.locator('.story__pause')).to_have_attribute('aria-pressed', 'false')
        page.wait_for_timeout(150); before = draw_count(page); page.wait_for_timeout(150)
        check(f'{width}px: resume restarts WebGL draws', draw_count(page) > before)
        # Offscreen sleep is independent of explicit pause.
        page.evaluate('document.querySelector("#kontakt").scrollIntoView({behavior:"instant"})'); page.wait_for_timeout(200)
        before = draw_count(page); page.wait_for_timeout(200)
        check(f'{width}px: offscreen story stops WebGL draws', draw_count(page) == before)
        # Loading/scroll races must leave only the final chapter's world and UI.
        for chapter, _ in [('nlp', 5), ('studium', 6), ('kameni', 3), ('efs', 4)]:
            page.locator(f'#kapitel-{chapter}').evaluate('(el)=>el.scrollIntoView({behavior:"instant"})'); page.wait_for_timeout(25)
        phase(page, 'vaiva', 2)
        check(f'{width}px: rapid jumps leave no stale NLP controls', page.locator('#nlp-input').count() == 0)
        # Context loss degrades to all readable facts, not a half-interactive canvas.
        page.evaluate('document.querySelector(".story__canvas").getContext("webgl2").getExtension("WEBGL_lose_context").loseContext()')
        expect(page.locator('.story')).to_have_class(__import__('re').compile('story--static'))
        check(f'{width}px: context loss retains all 22 phases', page.locator('.phase').count() == 22)
        check(f'{width}px: context loss removes inactive world controls', page.locator('#nlp-input').count() == 0)
        context.close()
    # Reduced motion renders on demand, including resize and interaction.
    context = browser.new_context(viewport={'width':1280,'height':800}, reduced_motion='reduce')
    page = context.new_page(); instrument(page); page.goto(url+'#kapitel-vaiva')
    phase(page, 'vaiva', 2); page.wait_for_timeout(200)
    before = draw_count(page); page.wait_for_timeout(200)
    check('Reduced motion has no continuous WebGL loop', draw_count(page) == before)
    expect(page.locator('.story__pause')).to_be_hidden()
    page.set_viewport_size({'width':768,'height':800}); page.wait_for_timeout(200)
    check('Reduced-motion resize paints a new frame', draw_count(page) > before)
    phase(page, 'nlp', 4)
    page.locator('#nlp-input').fill('gut schnell zuverlaessig')
    page.locator('.nlp-form button[type=submit]').click()
    expect(page.locator('.nlp-why')).to_contain_text('gut')
    check('Reduced-motion NLP controls still update', page.locator('.nlp-bar').count() == 3)
    context.close()
    # Cold deep links must select each chapter without requiring a first scroll.
    for chapter, _ in CHAPTERS:
        page = browser.new_page(viewport={'width':390,'height':844}, reduced_motion='reduce')
        instrument(page);page.goto(url+'#kapitel-'+chapter)
        page.wait_for_function('(c)=>document.querySelector(".story__stage").dataset.chapter===c',arg=chapter,timeout=20000)
        expect(page.locator(f'.story__rail a[href="#kapitel-{chapter}"]')).to_have_attribute('aria-current','location')
        check(f'Cold deep link selects {chapter}', True);page.close()
    check('No JavaScript exceptions across real worlds', not errors)
    check('No failed assets or HTTP requests', not failures)
    browser.close()

print(json.dumps({'passed':len(results),'checks':results,'errors':errors,'failedRequests':failures},ensure_ascii=False,indent=2))
