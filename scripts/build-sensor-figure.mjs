// Rebuild the portable Hairline artifact. Kernel and bench are upstream MIT files,
// deliberately unchanged. Edit only src/visuals/sensors.js for the figure.
import { readFile, writeFile } from 'node:fs/promises';
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const [bench, kernel, figure] = await Promise.all([
  read('./hairline-bench.html'), read('../public/visuals/hairline-kernel.js'), read('../src/visuals/sensors.js'),
]);
const page = bench.replace('/*KERNEL*/', () => `\n${kernel.trimEnd()}\n`).replace('/*FIGURE*/', () => `\n${figure.trim()}\n`);
await writeFile(new URL('../public/visuals/hairline-sensors.html', import.meta.url), page);
console.log('Hairline sensor figure assembled.');
