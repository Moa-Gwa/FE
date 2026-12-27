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

test('in-app links render as same-tab action buttons', () => {
  const html = render('[프란치스코관 공지 받기](/my/interests/add?category=DORM_FRANCIS) [외부](//evil.example)');
  assert.match(html, /<a class="md-action" href="\/my\/interests\/add\?category=DORM_FRANCIS">프란치스코관 공지 받기<\/a>/);
  assert.doesNotMatch(html, /md-action" href="\/\/evil/);
  assert.match(html, /href="\/\/evil.example" target="_blank"/);
});

test('notice markdown never renders HTML or script links', () => {
  const html = render('<img src=x onerror="alert(1)"> [링크](javascript:alert(1))');
  assert.doesNotMatch(html, /<img/);
  assert.doesNotMatch(html, /javascript:/);
});

const { toggleWrap, link, continueList, indentList } = require('../src/components/markdownShortcuts.ts');
const apply = (value, e) => value.slice(0, e.from) + e.text + value.slice(e.to);

test('Cmd+B wraps the selection in ** and a second press unwraps it', () => {
  const bold = toggleWrap('모집 안내', 0, 2, '**');
  assert.equal(apply('모집 안내', bold), '**모집** 안내');
  assert.deepEqual([bold.selStart, bold.selEnd], [2, 4]);
  const back = toggleWrap('**모집** 안내', 2, 4, '**');
  assert.equal(apply('**모집** 안내', back), '모집 안내');
  // 빈 선택이면 기호 사이에 커서
  const empty = toggleWrap('', 0, 0, '**');
  assert.equal(empty.text, '****');
  assert.deepEqual([empty.selStart, empty.selEnd], [2, 2]);
});

test('Cmd+K turns the selection into a link with the caret in the address', () => {
  const e = link('신청하기', 0, 4);
  assert.equal(apply('신청하기', e), '[신청하기]()');
  assert.equal(e.selStart, 7);
});

test('Enter continues a list like Notion and ends it on an empty item', () => {
  const v = '- 하나';
  assert.equal(apply(v, continueList(v, v.length, v.length)), '- 하나\n- ');
  const n = '1. 첫째';
  assert.equal(apply(n, continueList(n, n.length, n.length)), '1. 첫째\n2. ');
  const t = '- [x] 완료';
  assert.equal(apply(t, continueList(t, t.length, t.length)), '- [x] 완료\n- [ ] ');
  const end = '- 하나\n- ';
  assert.equal(apply(end, continueList(end, end.length, end.length)), '- 하나\n');
  assert.equal(continueList('그냥 문장', 5, 5), null);
});

test('Tab indents a list item and Shift+Tab outdents it', () => {
  const v = '- 하나\n- 둘';
  const indented = apply(v, indentList(v, v.length, v.length, false));
  assert.equal(indented, '- 하나\n  - 둘');
  assert.equal(apply(indented, indentList(indented, indented.length, indented.length, true)), v);
  assert.equal(indentList('그냥 문장', 0, 0, false), null);
});
