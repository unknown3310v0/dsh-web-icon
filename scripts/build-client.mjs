import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const packageJson = JSON.parse(await readFile(path.join(packageRoot, 'package.json'), 'utf8'));

const result = await build({
  entryPoints: [path.join(packageRoot, 'src', 'entry.js')],
  bundle: true,
  write: false,
  format: 'cjs',
  platform: 'browser',
  target: ['es2022'],
  legalComments: 'none',
  logLevel: 'silent',
});

const code = result.outputFiles[0].text;
const wrapped = `window.__ModuleLoader__.load({
  id: ${JSON.stringify(packageJson.name)},
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
${code}
    return module.exports;
  },
});
`;

const outPath = path.join(packageRoot, 'client.js');
if (process.argv.includes('--check')) {
  const existing = await readFile(outPath, 'utf8');
  if (existing !== wrapped) {
    console.error('client.js is out of date; run npm run build');
    process.exit(1);
  }
  console.log('client.js is up to date');
} else {
  await writeFile(outPath, wrapped);
  console.log('built client.js');
}
