/* eslint-disable @next/next/no-img-element */
"use client";

import { type KeyboardEvent, useRef } from "react";
import ImageGroup from "@/components/ImageGroup";
import { assetUrl } from "@/lib/api";
import type { Block, BlockLayout } from "@/types";
import { continueList, type Edit, indentList, link, toggleWrap } from "@/components/markdownShortcuts";

export type EditorBlock = Block & { key: string };

let counter = 0;
export const newKey = () => `b${Date.now().toString(36)}${counter++}`;

export const MAX_IMAGES = 10;

export const countImages = (blocks: Block[]) =>
  blocks.reduce((n, b) => n + (b.type === "IMAGES" ? b.images.length : 0), 0);

function move<T>(list: T[], from: number, to: number): T[] {
  if (to < 0 || to >= list.length) return list;
  const next = [...list];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

const without = <T,>(list: T[], index: number): T[] => list.filter((_, j) => j !== index);

/**
 * Blog-style body editor: an ordered list of text and image blocks. Image blocks choose between a
 * slideshow and a vertical stack, and show a live preview of exactly how students will see them.
 */
export default function BlocksEditor({
  blocks,
  onChange,
  onUpload,
  uploading,
}: {
  blocks: EditorBlock[];
  onChange: (blocks: EditorBlock[]) => void;
  onUpload: (files: FileList) => Promise<string[]>;
  uploading: boolean;
}) {
  const total = countImages(blocks);
  const remaining = MAX_IMAGES - total;

  const update = (i: number, patch: Partial<Block>) =>
    onChange(blocks.map((b, j) => (j === i ? ({ ...b, ...patch } as EditorBlock) : b)));
  const insert = (at: number, block: Block) => onChange([...blocks.slice(0, at), { ...block, key: newKey() }, ...blocks.slice(at)]);

  const insertBar = (at: number) => (
    <div className="insert-bar" key={`ins${at}`}>
      <button type="button" onClick={() => insert(at, { type: "TEXT", text: "" })}>
        + 글
      </button>
      <button type="button" disabled={remaining <= 0} onClick={() => insert(at, { type: "IMAGES", images: [], layout: "CAROUSEL" })}>
        + 이미지
      </button>
    </div>
  );

  return (
    <fieldset className="blocks-editor" disabled={uploading}>
      {blocks.length === 0 && <div className="empty">위 도구 막대에서 글이나 이미지를 추가해 보세요.</div>}
      {blocks.map((b, i) => (
        <div key={b.key}>
          {i === 0 && insertBar(0)}
          <div className={`block-card ${b.type === "TEXT" ? "is-text" : "is-images"}`}>
            <div className="block-head">
              <b>{b.type === "TEXT" ? "" : `이미지 ${b.images.length}장`}</b>
              <div className="actions">
                <button type="button" aria-label="위로" disabled={i === 0} onClick={() => onChange(move(blocks, i, i - 1))}>
                  ↑
                </button>
                <button type="button" aria-label="아래로" disabled={i === blocks.length - 1} onClick={() => onChange(move(blocks, i, i + 1))}>
                  ↓
                </button>
                <button type="button" className="delete" aria-label="블록 삭제" onClick={() => onChange(blocks.filter((_, j) => j !== i))}>
                  삭제
                </button>
              </div>
            </div>

            {b.type === "TEXT" ? (
              <AutoTextarea value={b.text} onChange={(text) => update(i, { text })} />
            ) : (
              <ImageBlockEditor
                block={b}
                remaining={remaining}
                uploading={uploading}
                onLayout={(layout) => update(i, { layout })}
                onImages={(images, captions) => update(i, { images, captions })}
                onUpload={onUpload}
              />
            )}
          </div>
          {insertBar(i + 1)}
        </div>
      ))}
      {blocks.length === 0 && insertBar(0)}
      <p className="hint">
        이미지는 공지당 최대 {MAX_IMAGES}장 (JPG·PNG·WEBP, 장당 5MB). 현재 {total}장.
      </p>
    </fieldset>
  );
}

/** 단축키 편집 적용. insertText로 넣어 Cmd+Z 되돌리기가 그대로 동작하게 함 */
function applyEdit(el: HTMLTextAreaElement, edit: Edit, onChange: (v: string) => void) {
  el.setSelectionRange(edit.from, edit.to);
  if (!document.execCommand("insertText", false, edit.text)) {
    onChange(el.value.slice(0, edit.from) + edit.text + el.value.slice(edit.to));
  }
  requestAnimationFrame(() => el.setSelectionRange(edit.selStart, edit.selEnd));
}

// 노션과 같은 단축키: Cmd/Ctrl + B 굵게, I 기울임, Shift+S 취소선, E 코드, K 링크
function shortcut(e: KeyboardEvent<HTMLTextAreaElement>): Edit | null {
  const el = e.currentTarget;
  const { value, selectionStart: start, selectionEnd: end } = el;
  if (e.nativeEvent.isComposing) return null; // 한글 조합 중 엔터는 글자 확정용
  if (e.metaKey || e.ctrlKey) {
    const key = e.key.toLowerCase();
    if (key === "b" && !e.shiftKey) return toggleWrap(value, start, end, "**");
    if (key === "i" && !e.shiftKey) return toggleWrap(value, start, end, "*");
    if (key === "s" && e.shiftKey) return toggleWrap(value, start, end, "~~");
    if (key === "e" && !e.shiftKey) return toggleWrap(value, start, end, "`");
    if (key === "k" && !e.shiftKey) return link(value, start, end);
    return null;
  }
  if (e.key === "Enter" && !e.shiftKey && !e.altKey) return continueList(value, start, end);
  if (e.key === "Tab") return indentList(value, start, end, e.shiftKey);
  return null;
}

function AutoTextarea({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const fit = (el: HTMLTextAreaElement) => {
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, 96)}px`;
  };
  return (
    <textarea
      ref={(el) => {
        if (el) fit(el);
      }}
      className="block-text"
      value={value}
      onKeyDown={(e) => {
        const edit = shortcut(e);
        if (!edit) return;
        e.preventDefault();
        applyEdit(e.currentTarget, edit, onChange);
      }}
      placeholder={"공지 내용을 적어 보세요… 노션처럼 Cmd/Ctrl+B 굵게, I 기울임, K 링크, - 목록, 1. 번호, # 제목, > 인용, - [ ] 체크박스를 쓸 수 있어요"}
      onChange={(e) => {
        onChange(e.target.value);
        fit(e.target);
      }}
    />
  );
}

function ImageBlockEditor({
  block,
  remaining,
  uploading,
  onLayout,
  onImages,
  onUpload,
}: {
  block: Extract<Block, { type: "IMAGES" }>;
  remaining: number;
  uploading: boolean;
  onLayout: (l: BlockLayout) => void;
  onImages: (images: string[], captions: string[]) => void;
  onUpload: (files: FileList) => Promise<string[]>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const images = block.images;
  const captions = images.map((_, i) => block.captions?.[i] ?? "");

  return (
    <div className="stack">
      <div className="radio-row">
        {(
          [
            ["CAROUSEL", "슬라이드 (옆으로 넘기기)"],
            ["STACK", "세로 나열"],
          ] as const
        ).map(([value, label]) => (
          <label key={value}>
            <input type="radio" checked={block.layout === value} onChange={() => onLayout(value)} /> {label}
          </label>
        ))}
      </div>

      {images.length > 0 && (
        <div className="upload-grid">
          {images.map((url, i) => (
            // 순서를 바꿔도 같은 사진은 같은 key를 유지함. 같은 사진이 여러 장이면 몇 번째인지로 구분함
            <div className="upload-item" key={`${url}#${images.slice(0, i).filter((u) => u === url).length}`}>
              <img src={assetUrl(url)} alt={`이미지 ${i + 1}`} />
              <div className="ops">
                <button
                  type="button"
                  aria-label="앞으로"
                  disabled={i === 0}
                  onClick={() => onImages(move(images, i, i - 1), move(captions, i, i - 1))}
                >
                  ←
                </button>
                <button
                  type="button"
                  aria-label="이미지 삭제"
                  onClick={() => onImages(without(images, i), without(captions, i))}
                >
                  삭제
                </button>
                <button
                  type="button"
                  aria-label="뒤로"
                  disabled={i === images.length - 1}
                  onClick={() => onImages(move(images, i, i + 1), move(captions, i, i + 1))}
                >
                  →
                </button>
              </div>
              <label className="image-caption-label">
                사진 {i + 1} 설명 (선택)
                <input
                  className="image-caption-input"
                  value={captions[i]}
                  maxLength={300}
                  placeholder="사진 설명을 입력하세요"
                  onChange={(e) => onImages(images, captions.map((c, j) => (j === i ? e.target.value : c)))}
                />
              </label>
            </div>
          ))}
        </div>
      )}

      <div>
        <button type="button" className="secondary" disabled={uploading || remaining <= 0} onClick={() => input.current?.click()}>
          {uploading ? "업로드 중…" : "+ 사진 추가"}
        </button>
        <input
          ref={input}
          type="file"
          className="sr-only"
          accept="image/jpeg,image/png,image/webp"
          multiple
          aria-label="사진 파일 선택"
          onChange={async (e) => {
            const files = e.target.files;
            if (!files?.length) return;
            const urls = await onUpload(files);
            if (urls.length) onImages([...images, ...urls], [...captions, ...urls.map(() => "")]);
            e.target.value = "";
          }}
        />
      </div>

      {images.length > 0 && (
        <div className="block-preview">
          <span className="hint">학생에게 이렇게 보여요</span>
          <ImageGroup images={images} layout={block.layout} captions={captions} />
        </div>
      )}
    </div>
  );
}
