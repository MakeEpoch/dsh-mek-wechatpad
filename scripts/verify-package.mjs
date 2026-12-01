/** Pack and resolve the three runtime packages from an isolated installation. */
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const directory = await mkdtemp(join(tmpdir(), 'mek-im-package-'));
const dependencies = {
  'dsh-mek-im-base': ['silk-wasm'],
  'dsh-mek-im-wechatpad': ['ws'],
  'dsh-mek-im-ilink': ['qrcode'],
};

function npm(args, cwd) {
  const result = spawnSync(process.env.NPM_BIN || 'npm', args, { cwd, encoding: 'utf8' });
  if (result.status !== 0) throw new Error(result.stderr || String(result.error));
  return result.stdout;
}

try {
  const packages = JSON.parse(npm(['pack', '--workspaces', '--json', '--ignore-scripts', '--pack-destination', directory], project));
  assert.deepEqual(packages.map(pkg => pkg.name).sort(), Object.keys(dependencies).sort());
  for (const pkg of packages) {
    const required = ['host/index.js', 'cordis.patch.yml', 'LICENSE'];
    if (pkg.name === 'dsh-mek-im-base') required.push('lib/client.js');
    for (const path of required) assert.ok(pkg.files.some(file => file.path === path), `${pkg.name} missing ${path}`);
    assert.ok(!pkg.files.some(({ path }) => /node_modules|\.env|artifacts/.test(path)));
  }
  const base = packages.find(pkg => pkg.name === 'dsh-mek-im-base');
  assert.ok(!base.files.some(({ path }) => /pad-api|pad-feed|weixin-api|weixin-state/.test(path)));
  const target = join(directory, 'consumer');
  await mkdir(target);
  await writeFile(join(target, 'package.json'), '{"name":"mek-im-package-check","private":true}');
  npm(['install', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund', ...(process.argv.includes('--offline') ? ['--offline'] : []),
    ...packages.map(pkg => join(directory, pkg.filename))], target);
  for (const { name } of packages) {
    const root = await realpath(join(target, 'node_modules', name));
    assert.ok(root.startsWith(target + '/'));
    const installed = createRequire(join(root, 'package.json'));
    const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
    assert.deepEqual(Object.keys(manifest.dependencies), dependencies[name]);
    for (const dependency of dependencies[name]) {
      assert.ok((await realpath(installed.resolve(dependency))).startsWith(target + '/'));
      installed(dependency);
    }
    if (name !== base.name) assert.ok((await realpath(installed.resolve(base.name))).startsWith(target + '/'));
  }
  console.log('PASS: all three archives install with their declared runtime dependencies');
} finally {
  await rm(directory, { recursive: true, force: true });
}
