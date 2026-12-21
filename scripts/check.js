import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const metadata = JSON.parse(readFileSync('metadata.json', 'utf8'));
if (
    metadata.uuid !== 'moji@devidence.dev' ||
    metadata.url !== 'https://github.com/devidence-dev/moji' ||
    metadata['settings-schema'] !== 'org.gnome.shell.extensions.moji' ||
    !metadata['shell-version']?.includes('50')
)
    throw new Error('Invalid extension metadata');
for (const path of ['schemas/org.gnome.shell.extensions.moji.gschema.xml', 'icons/moji-symbolic.svg']) {
    if (!existsSync(path)) throw new Error(`Required file missing: ${path}`);
}
const version = metadata['version-name'];
const packageVersion = JSON.parse(readFileSync('package.json', 'utf8')).version;
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error(`metadata.json version-name '${version}' is not X.Y.Z`);
if (version !== packageVersion)
    throw new Error(`version-name '${version}' differs from package.json version '${packageVersion}'`);
function javascriptFiles(path) {
    return readdirSync(path, { withFileTypes: true }).flatMap((entry) => {
        if (['.git', 'node_modules', 'dist'].includes(entry.name)) return [];
        const name = join(path, entry.name);
        if (entry.isDirectory()) return javascriptFiles(name);
        return name.endsWith('.js') ? [name] : [];
    });
}
for (const file of javascriptFiles('.')) {
    const result = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
    if (result.status !== 0) process.exit(result.status ?? 1);
}
console.log('Metadata and JavaScript syntax checks passed.');
