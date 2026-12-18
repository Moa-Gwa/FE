/* eslint-disable @typescript-eslint/no-require-imports -- The Node TSX test loader requires CommonJS. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

for (const ext of ['.ts', '.tsx']) require.extensions[ext] = (module, filename) => {
  const source = readFileSync(filename, 'utf8').replace(/(["'])@\//g, `$1${path.resolve(__dirname, '../src')}/`);
  const output = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } });
  module._compile(output.outputText, filename);
};
const BlocksView = require('../src/components/BlocksView.tsx').default;
const render = text => renderToStaticMarkup(React.createElement(BlocksView, { blocks: [{ type: 'TEXT', text }] }));

test('notice text renders Notion-style markdown', () => {
  const html = render([
    '# 모집 안내', '**굵게** *기울임* ~~취소~~ `코드`', '', '- 하나', '- 둘', '', '1. 첫째', '2. 둘째', '',
    '- [x] 완료', '- [ ] 할 일', '', '> 인용', '', '---', '', '| 항목 | 내용 |', '| --- | --- |', '| 장소 | 본관 |', '',
    '첫 줄', '둘째 줄', '[신청](https://forms.example/a)',
  ].join('\n'));
  assert.match(html, /<h1>모집 안내<\/h1>/);
  assert.match(html, /<strong>굵게<\/strong>/);
  assert.match(html, /<em>기울임<\/em>/);
  assert.match(html, /<del>취소<\/del>/);
  assert.match(html, /<code>코드<\/code>/);
  assert.match(html, /<ul>\s*<li>하나<\/li>/);
  assert.match(html, /<ol>\s*<li>첫째<\/li>/);
  assert.match(html, /type="checkbox"[^>]*checked/);
  assert.match(html, /<blockquote>/);
  assert.match(html, /<hr\/>/);
  assert.match(html, /<td>본관<\/td>/);
  // 엔터 한 번은 노션처럼 줄바꿈
  assert.match(html, /첫 줄<br\/>\s*둘째 줄/);
  assert.match(html, /<a href="https:\/\/forms.example\/a" target="_blank" rel="noopener noreferrer">신청<\/a>/);
});

test('notice markdown never renders HTML or script links', () => {
  const html = render('<img src=x onerror="alert(1)"> [링크](javascript:alert(1))');
  assert.doesNotMatch(html, /<img/);
  assert.doesNotMatch(html, /javascript:/);
});
