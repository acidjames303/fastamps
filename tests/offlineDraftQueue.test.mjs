import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('offline draft queue documents API-only sync and exports network helper', () => {
  const source = readFileSync(join(root, 'src/lib/offlineDraftQueue.js'), 'utf8');
  assert.match(source, /submit-install-claim-v2/);
  assert.match(source, /Nothing is approved offline/);
  assert.match(source, /export function isOnline/);
  assert.match(source, /export \{ isNetworkError \}/);
});

test('isNetworkError treats classic offline failures as retryable', () => {
  const source = readFileSync(join(root, 'src/lib/offlineDraftQueue.js'), 'utf8');
  const match = source.match(/function isNetworkError\(error\) \{[\s\S]*?\n\}/);
  assert.ok(match, 'isNetworkError function present');
  const fn = new Function(
    'isOnline',
    `${match[0]}; return isNetworkError;`,
  );
  const onlineClassifier = fn(() => true);
  const offlineClassifier = fn(() => false);

  assert.equal(offlineClassifier(new Error('anything')), true);
  assert.equal(onlineClassifier(new Error('Failed to fetch')), true);
  assert.equal(onlineClassifier(new Error('Network Error')), true);
  assert.equal(onlineClassifier({ code: 'NETWORK_ERROR' }), true);
  assert.equal(onlineClassifier(new Error('PIN incorrect')), false);
});

test('store readiness doc keeps Giftbit blocked and push as hook-only', () => {
  const doc = readFileSync(join(root, 'docs/ops/STORE_READINESS.md'), 'utf8');
  assert.match(doc, /Giftbit \/ Links activation/);
  assert.match(doc, /Blocked/);
  assert.match(doc, /Hook only/);
  assert.match(doc, /deploy-preserve/);
});
