/* eslint-disable @typescript-eslint/no-require-imports -- Compile the actual TypeScript helper for Node tests. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const ts = require('typescript');
const mod = { exports: {} };
const code = ts.transpileModule(readFileSync('src/lib/kakaoLogin.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
const store = new Map();
const localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v), removeItem: (k) => store.delete(k) };
new Function('exports', 'localStorage', code)(mod.exports, localStorage);
const { createKakaoState, consumeKakaoState } = mod.exports;

test('이 브라우저에서 시작한 카카오 로그인만 한 번 통과한다', () => {
  const state = createKakaoState();
  assert.equal(consumeKakaoState(state), true);
  assert.equal(consumeKakaoState(state), false);
});

test('state가 없거나 다르면 거부한다', () => {
  assert.equal(consumeKakaoState(null), false);
  assert.equal(consumeKakaoState('attacker'), false);
  createKakaoState();
  assert.equal(consumeKakaoState('attacker'), false);
  createKakaoState();
  assert.equal(consumeKakaoState(null), false);
});
