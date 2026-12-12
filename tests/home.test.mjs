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

test('homepage loader stays small and loads GPU dependencies dynamically', () => {
  const boot = readFileSync(new URL('../frontend/home.ts', import.meta.url), 'utf8');
  assert.ok(Buffer.byteLength(boot) < 5000, 'Loader must remain below 5 KB');
  assert.match(boot, /import\('\.\/scene'\)/, 'GPU bundle must be a dynamic import');
  assert.doesNotMatch(boot, /from ['"](@react-three|three|@shadergradient)/, 'No renderer imported eagerly');
});

test('only Home mounts the scene; marketplace pages keep static product content', () => {
  const home = readFileSync(new URL('../frontend/pages/Home.tsx', import.meta.url), 'utf8');
  assert.match(home, /enhanceHome/);assert.match(home, /fashion-still\.svg/);
  assert.match(home, /to="\/catalog"/);assert.match(home, /to="\/sell"/);
  for (const file of readdirSync(new URL('../frontend/pages/', import.meta.url))) {
    if(file==='Home.tsx')continue;
    assert.doesNotMatch(readFileSync(new URL(`../frontend/pages/${file}`, import.meta.url), 'utf8'), /enhanceHome|data-fashion-scene|shadergradient|react-three/);
  }
});
