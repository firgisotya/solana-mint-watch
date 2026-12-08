import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from './watch.mjs';

test('alerts once on a new authority and a 25 percent liquidity drop', () => {
  const before = { mintAuthority: null, freezeAuthority: null, liquidity: 100 };
  const after = { mintAuthority: 'changed', freezeAuthority: null, liquidity: 75 };
  assert.deepEqual(evaluate(before, after).map(({ kind }) => kind), ['mintAuthority', 'indexedLiquidityDrop']);
  assert.deepEqual(evaluate(after, after), []);
  assert.deepEqual(evaluate( before, { ...before, liquidity: null }), []);
  assert.deepEqual(evaluate(null, after), []);
});
