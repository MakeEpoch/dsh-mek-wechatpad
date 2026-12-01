/** Install all three archives into an existing DSH Web profile. */
import { copyFile, mkdir, mkdtemp, readFile, rename, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const home = process.env.DSH_HOME || join(process.env.HOME, '.dsh');
const profileName = process.env.DSH_PROFILE || 'web';
const profile = join(home, 'profiles', profileName);
const manifestPath = join(profile, 'package.json');
const readManifest = async () => JSON.parse(await readFile(manifestPath, 'utf8'));
const manifest = await readManifest();
const bundles = manifest.dsh?.profile?.bundles;
if (!bundles?.includes('@deepseek-ai/dsh-web-app')) throw new Error('An existing DSH Web profile is required');
const connectors = ['dsh-mek-im-base', 'dsh-mek-im-wechatpad', 'dsh-mek-im-ilink'];
if (process.argv.includes('--dry-run')) {
  console.log(JSON.stringify({ profile, packages: connectors }, null, 2));
  process.exit(0);
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: project, encoding: 'utf8', ...options });
  if (result.status !== 0) throw result.error ?? new Error(`${command} failed (${result.status}): ${result.stderr ?? ''}`);
  return result.stdout;
}

const cache = join(profile, '.plugin-manager', 'packages');
const backups = join(profile, '.plugin-manager', 'backups');
await mkdir(cache, { recursive: true, mode: 0o700 });
await mkdir(backups, { recursive: true, mode: 0o700 });
const backup = await mkdtemp(join(backups, 'mek-im-install-'));
for (const name of ['package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml', 'cordis.patch.yml', 'cordis.yml']) {
  try { await copyFile(join(profile, name), join(backup, name)); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}
console.log(`Backup: ${backup}`);
const client = await readFile(join(project, 'packages/dsh-mek-im-base/lib/client.js'), 'utf8');
if (!client.includes('window.__ModuleLoader__.load(')) throw new Error('Run npm run build first');
const packed = JSON.parse(run(process.env.NPM_BIN || 'npm', ['pack', '--workspaces', '--json', '--ignore-scripts', '--pack-destination', cache]));
if (packed.length !== connectors.length || connectors.some(name => !packed.some(pkg => pkg.name === name))) throw new Error('Missing IM archive');
const archives = [];
for (const pkg of packed) {
  const path = join(cache, pkg.filename);
  const sha256 = createHash('sha256').update(await readFile(path)).digest('hex');
  const archive = join(cache, `${pkg.name}-${pkg.version}-${sha256}.tgz`);
  await rename(path, archive);
  archives.push(archive);
}

run(process.env.DSH_BIN || 'dsh', ['plugin', '--profile', profileName, 'add', '-w', ...archives.map(path => `file:${path}`),
  '--ignore-scripts', ...(process.argv.includes('--offline') ? ['--offline'] : [])], { stdio: 'inherit' });
const installed = await readManifest();
installed.dsh.profile.bundles = [...new Set([...installed.dsh.profile.bundles, ...connectors])];
await writeFile(manifestPath, JSON.stringify(installed, null, 2) + '\n');
console.log('Installed IM base and both connectors. Restart the DSH Web profile to activate them.');
