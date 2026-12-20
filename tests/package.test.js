import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { schemaCompiler } from '../scripts/tools.js';

const metadata = JSON.parse(readFileSync('metadata.json', 'utf8'));
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));

test('metadata identifies the extension and its GSettings schema', () => {
    assert.equal(metadata.uuid, 'moji@devidence.dev');
    assert.equal(metadata.url, 'https://github.com/devidence-dev/moji');
    assert.equal(metadata['settings-schema'], 'org.gnome.shell.extensions.moji');
    assert.deepEqual(metadata['shell-version'], ['50']);
    assert.equal(metadata['version-name'], pkg.version);
    assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
});

test('the license is declared and included', () => {
    assert.equal(pkg.license, 'GPL-2.0-or-later');
    assert.match(readFileSync('LICENSE', 'utf8'), /GNU GENERAL PUBLIC LICENSE\s+Version 2, June 1991/);
});

test('the GSettings schema compiles strictly when GLib is available', (t) => {
    const result = spawnSync(schemaCompiler(), ['--strict', '--dry-run', 'schemas'], { encoding: 'utf8' });
    if (result.error?.code === 'ENOENT') return t.skip('glib-compile-schemas unavailable');
    assert.equal(result.status, 0, result.stderr);
});
