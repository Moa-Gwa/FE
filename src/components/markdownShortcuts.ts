/** 노션처럼 마크다운 작성 단축키를 계산하는 순수 함수(텍스트와 선택 범위만 다룸) */

/** 바꿀 범위(from~to)를 text로 바꾸고, 그 뒤 선택 범위를 selStart~selEnd로 둠 */
export type Edit = { from: number; to: number; text: string; selStart: number; selEnd: number };

/** 선택한 글자를 marker로 감싸거나, 이미 감싸져 있으면 벗김(Cmd+B 두 번 = 원래대로) */
export function toggleWrap(value: string, start: number, end: number, marker: string): Edit {
  const m = marker.length;
  const selected = value.slice(start, end);
  if (value.slice(start - m, start) === marker && value.slice(end, end + m) === marker) {
    return { from: start - m, to: end + m, text: selected, selStart: start - m, selEnd: end - m };
  }
  if (selected.length >= 2 * m && selected.startsWith(marker) && selected.endsWith(marker)) {
    const inner = selected.slice(m, -m);
    return { from: start, to: end, text: inner, selStart: start, selEnd: start + inner.length };
  }
  return { from: start, to: end, text: marker + selected + marker, selStart: start + m, selEnd: end + m };
}

/** 선택한 글자를 링크로. 주소 칸에 커서를 둠 */
export function link(value: string, start: number, end: number): Edit {
  const selected = value.slice(start, end);
  const text = `[${selected}]()`;
  const caret = start + text.length - 1;
  return { from: start, to: end, text, selStart: caret, selEnd: caret };
}

const LIST = /^(\s*)([-*+] \[[ xX]\] |[-*+] |(\d+)\. )/;

function lineAt(value: string, pos: number) {
  const lineStart = value.lastIndexOf("\n", pos - 1) + 1;
  const nextBreak = value.indexOf("\n", pos);
  return { lineStart, lineEnd: nextBreak === -1 ? value.length : nextBreak };
}

/** 목록 줄에서 엔터: 다음 줄에 같은 기호를 이어 줌. 빈 항목에서 엔터면 목록을 끝냄. 목록이 아니면 null */
export function continueList(value: string, start: number, end: number): Edit | null {
  if (start !== end) return null;
  const { lineStart } = lineAt(value, start);
  const line = value.slice(lineStart, start);
  const match = LIST.exec(line);
  if (!match) return null;
  const [prefix, indent, , number] = match;
  if (line.length === prefix.length && value.slice(start, lineAt(value, start).lineEnd).trim() === "") {
    return { from: lineStart, to: start, text: "", selStart: lineStart, selEnd: lineStart };
  }
  let marker = prefix.slice(indent.length);
  if (number) marker = `${Number(number) + 1}. `;
  else if (/\[[xX]\]/.test(marker)) marker = marker.replace(/\[[xX]\]/, "[ ]");
  const text = `\n${indent}${marker}`;
  return { from: start, to: end, text, selStart: start + text.length, selEnd: start + text.length };
}

/** 목록 줄에서 Tab/Shift+Tab: 들여쓰기(하위 목록)와 내어쓰기. 목록이 아니면 null(기본 Tab 동작 유지) */
export function indentList(value: string, start: number, end: number, outdent: boolean): Edit | null {
  const { lineStart } = lineAt(value, start);
  const { lineEnd } = lineAt(value, end);
  const block = value.slice(lineStart, lineEnd);
  const lines = block.split("\n");
  if (!lines.every((l) => LIST.test(l))) return null;
  let removedFirst = 0;
  let total = 0;
  const changed = lines.map((l, i) => {
    if (!outdent) {
      total += 2;
      if (i === 0) removedFirst = -2;
      return `  ${l}`;
    }
    const cut = l.startsWith("  ") ? 2 : l.startsWith(" ") ? 1 : 0;
    total -= cut;
    if (i === 0) removedFirst = cut;
    return l.slice(cut);
  });
  const text = changed.join("\n");
  return {
    from: lineStart,
    to: lineEnd,
    text,
    selStart: Math.max(lineStart, start - removedFirst),
    selEnd: Math.max(lineStart, end + total),
  };
}
