import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { canEnhance, supportsWebGL } from '../frontend/policy.ts';

test('reduced motion and data saver prevent loading GPU dependencies', () => {
  assert.equal(canEnhance(false, false), true);
  for (const options of [[true, false], [false, true], [true, true]]) {
    assert.equal(canEnhance(...options), false);
  }
});

test('WebGL probe requires WebGL2 and releases its context', () => {
  let requested, released = false;
  globalThis.document = { createElement: () => ({ getContext: (type) => {
    requested = type;
    return { getExtension: () => ({ loseContext: () => { released = true; } }) };
  } }) };
  assert.equal(supportsWebGL(), true);
  assert.equal(requested, 'webgl2');
  assert.equal(released, true);
});

test('missing WebGL, driver errors and unsupported context fall back safely', () => {
  for (const getContext of [() => null, () => { throw new Error('Driver unavailable'); }]) {
    globalThis.document = { createElement: () => ({ getContext }) };
    assert.equal(supportsWebGL(), false);
  }
  delete globalThis.document;
});

test('production bootloader stays small and loads scene dynamically', () => {
  const boot = readFileSync(new URL('../assets/home/home.js', import.meta.url), 'utf8');
  assert.ok(Buffer.byteLength(boot) < 5000, 'Initial JS must remain below 5 KB');
  assert.match(boot, /import\(/, 'GPU bundle must be a dynamic import');
  assert.doesNotMatch(boot, /WebGLRenderer|createRoot\(/, 'No renderer in the initial bundle');
});

test('only the homepage includes scene assets; static art and links render in PHP', () => {
  const home = readFileSync(new URL('../index.php', import.meta.url), 'utf8');
  assert.match(home, /assets\/home\/home\.js/);
  assert.match(home, /fashion-still\.svg/);
  assert.match(home, /href="<\?= BASE_URL \?>\/pages\/catalog\.php"/);
  assert.match(home, /href="<\?= BASE_URL \?>\/pages\/post-item\.php"/);
  for (const folder of ['pages', 'auth', 'includes']) {
    for (const file of readdirSync(new URL(`../${folder}/`, import.meta.url))) {
      if (!file.endsWith('.php')) continue;
      assert.doesNotMatch(readFileSync(new URL(`../${folder}/${file}`, import.meta.url), 'utf8'), /data-fashion-scene|assets\/home\/|shadergradient/);
    }
  }
});
