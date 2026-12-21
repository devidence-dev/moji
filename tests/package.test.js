import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';

const metadata = JSON.parse(readFileSync('metadata.json', 'utf8'));
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));

test('metadata identifies the extension', () => {
    assert.equal(metadata.uuid, 'moji@devidence.dev');
    assert.equal(metadata.url, 'https://github.com/devidence-dev/moji');
    assert.equal(metadata['settings-schema'], 'org.gnome.shell.extensions.moji');
    assert.equal(existsSync('schemas/org.gnome.shell.extensions.moji.gschema.xml'), true);
    assert.deepEqual(metadata['shell-version'], ['50']);
    assert.equal(metadata['version-name'], pkg.version);
    assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
});

test('the license is declared and included', () => {
    assert.equal(pkg.license, 'GPL-2.0-or-later');
    assert.match(readFileSync('LICENSE', 'utf8'), /GNU GENERAL PUBLIC LICENSE\s+Version 2, June 1991/);
});
