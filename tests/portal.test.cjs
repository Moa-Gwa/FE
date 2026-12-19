/* eslint-disable @typescript-eslint/no-require-imports -- Compile the actual TypeScript helper for Node tests. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const ts = require('typescript');
const mod = { exports: {} };
const code = ts.transpileModule(readFileSync('src/lib/portal.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText;
new Function('exports', 'require', code)(mod.exports, require);
const { isHidden, gradeLabel, evaluationBadge, gradeMeta, progressSummary, PORTAL_STATUS_LABEL, isNewConnectionPaused } = mod.exports;

const item = (overrides = {}) => ({
  term: '2026-2학기', courseCode: 'GRC2101', courseName: '자료구조', section: '01', category: '전공필수',
  credits: '3', grade: 'A+', score: '95', evaluation: '평가완료', professor: '김교수', published: true, ...overrides,
});

test('성적 미공개 표시는 비공개·미공개·-·빈 값이다', () => {
  for (const value of ['비공개', ' 미공개 ', '-', '', null, undefined]) assert.equal(isHidden(value), true, String(value));
  for (const value of ['A+', '95', 'P']) assert.equal(isHidden(value), false, value);
});

test('성적 칸은 공개 전에는 비공개, 공개 뒤에는 등급과 점수를 보여 준다', () => {
  assert.equal(gradeLabel(item()), 'A+ · 95점');
  assert.equal(gradeLabel(item({ score: '비공개' })), 'A+');
  assert.equal(gradeLabel(item({ grade: '비공개', score: '95' })), '95점');
  assert.equal(gradeLabel(item({ grade: '비공개', score: '비공개', published: false })), '비공개');
  // published=true여도 값이 비공개면 "비공개" 표시
  assert.equal(gradeLabel(item({ grade: '비공개', score: '비공개' })), '비공개');
});

test('미평가와 평가제외만 배지로 표시한다', () => {
  assert.deepEqual(evaluationBadge(item({ evaluation: '미평가' })), { text: '미평가', color: 'yellow' });
  assert.deepEqual(evaluationBadge(item({ evaluation: '평가제외' })), { text: '평가제외', color: 'elephant' });
  assert.equal(evaluationBadge(item({ evaluation: '평가완료' })), null);
  assert.equal(evaluationBadge(item({ evaluation: null })), null);
});

test('이수구분·분반·학점·담당교수를 한 줄로 붙인다', () => {
  assert.equal(gradeMeta(item()), '전공필수 · 01분반 · 3학점 · 김교수');
  assert.equal(gradeMeta(item({ category: null, section: null, professor: '', credits: null })), '');
  // 분반 미제공 화면 대응
  assert.equal(gradeMeta(item({ section: null })), '전공필수 · 3학점 · 김교수');
});

test('공개된 과목 수를 셀 수 있다', () => {
  assert.equal(progressSummary([]), '확인한 성적이 없어요');
  assert.equal(progressSummary([item(), item({ published: false })]), '2과목 중 1과목 공개');
  assert.equal(progressSummary([item()]), '1과목 성적 모두 공개됐어요');
});

test('연동 상태 문구는 네 가지 상태를 모두 덮는다', () => {
  assert.deepEqual(Object.keys(PORTAL_STATUS_LABEL).sort(), ['ACTIVE', 'AUTH_FAILED', 'DISABLED', 'DISCONNECTED']);
  assert.equal(PORTAL_STATUS_LABEL.AUTH_FAILED, '다시 연동 필요');
});

test('신규 연동 일시 중단은 서버가 false를 명시할 때만 열린다', () => {
  assert.equal(isNewConnectionPaused({ newConnectionPaused: true }), true);
  assert.equal(isNewConnectionPaused({ newConnectionPaused: false }), false);
  // 아직 값을 주지 않는 서버·로딩 전에는 중단으로 본다
  assert.equal(isNewConnectionPaused({}), true);
  assert.equal(isNewConnectionPaused(undefined), true);
  assert.equal(isNewConnectionPaused(null), true);
});
