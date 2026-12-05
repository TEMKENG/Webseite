/** Bridges the unchanged Hairline kernel and the existing Three.js SceneApi. */
interface Figure {
  name: string;
  mount(host: { stage: HTMLElement; svg: SVGElement; read: Pick<HTMLElement, 'textContent'> }, value: number): { set(value: number): void; destroy(): void };
}
interface HairlineKernel {
  inject(root: Document): void;
  mk(tag: string, attrs: Record<string, string>, parent: HTMLElement): SVGElement;
}

declare global {
  var HL: HairlineKernel;
  var hairline: (figure: Figure) => void;
}

export async function mountSensors(): Promise<void> {
  const stage = document.getElementById('sensor-stage');
  const read = document.getElementById('sensor-read');
  if (!stage || !read) return;
  // Load the fixed kernel only for this enhancement; a failed request leaves the SVG intact.
  if (!globalThis.HL) await new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = new URL(`${import.meta.env.BASE_URL}visuals/hairline-kernel.js`, document.baseURI).href;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Sensor kernel unavailable'));
    document.head.append(script);
  });
  if (!globalThis.HL) return;
  globalThis.hairline = (figure) => {
    HL.inject(document);
    stage.replaceChildren();
    stage.dataset.hairline = figure.name;
    stage.dataset.hairlineTheme = 'dark';
    const svg = HL.mk('svg', { viewBox: '0 0 400 320', 'aria-hidden': 'true' }, stage);
    const caption = {
      get textContent() { return read.textContent; },
      set textContent(value: string) { read.textContent = value === 'rest' ? 'Sensorintegration' : value; },
    };
    const api = figure.mount({ stage, svg, read: caption }, 12);
    const stops = [[120, 110], [200, 110], [280, 200]];
    let selected = 1;
    const select = (index: number) => {
      selected = (index + stops.length) % stops.length;
      const [x, y] = stops[selected];
      const box = stage.getBoundingClientRect();
      stage.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', clientX: box.left + x / 400 * box.width, clientY: box.top + y / 320 * box.height }));
    };
    stage.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
        event.preventDefault();
        select(selected + (event.key === 'ArrowRight' ? 1 : -1));
      }
      if (event.key === 'Escape') stage.dispatchEvent(new PointerEvent('pointerleave'));
    });
    stage.addEventListener('focus', () => select(selected));
    stage.addEventListener('blur', () => stage.dispatchEvent(new PointerEvent('pointerleave')));
    window.addEventListener('pagehide', (event) => { if (!event.persisted) api.destroy(); });
  };
  await import('./visuals/sensors.js');
}
