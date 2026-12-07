import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const base = new URL('../', import.meta.url);
const {outputFiles} = await build({
  absWorkingDir: fileURLToPath(new URL('src/', base)),
  entryPoints: ['widget.mjs'], bundle: true, format: 'iife',
  target: 'es2022', write: false, minify: true, legalComments: 'inline',
});
const html = await readFile(new URL('src/widget.html', base), 'utf8');
await mkdir(new URL('dist/', base), {recursive: true});
await writeFile(new URL('dist/widget.html', base), html.replace('<!-- APP_SCRIPT -->',
  () => '<script>' + outputFiles[0].text.replace(/<\/script/gi, '<\\/script') + '</script>'));
