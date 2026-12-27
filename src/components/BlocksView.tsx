import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import ImageGroup from "@/components/ImageGroup";
import type { Block } from "@/types";

// 노션과 같은 문법: GFM(표, 취소선, 체크박스, 자동 링크) + 엔터 한 번 줄바꿈
const PLUGINS = [remarkGfm, remarkBreaks];

/**
 * Renders a blog-style notice body in the order the author arranged it. Text blocks are Markdown
 * (Notion-style). Raw HTML is never rendered and unsafe link schemes are dropped by react-markdown.
 */
export default function BlocksView({ blocks }: { blocks: Block[] }) {
  return (
    <div className="blocks-view">
      {blocks.map((b, i) =>
        b.type === "TEXT" ? (
          <div key={i} className="blk-text md">
            <ReactMarkdown
              remarkPlugins={PLUGINS}
              components={{
                // 앱 안 경로(/로 시작)는 같은 창에서 버튼처럼, 외부 주소는 새 창으로 엶
                a: ({ node: _node, href, children, ...props }) =>
                  href?.startsWith("/") && !href.startsWith("//") ? (
                    <Link href={href} className="md-action">{children}</Link>
                  ) : (
                    <a {...props} href={href} target="_blank" rel="noopener noreferrer">{children}</a>
                  ),
              }}
            >
              {b.text}
            </ReactMarkdown>
          </div>
        ) : (
          <ImageGroup key={i} images={b.images} layout={b.layout} captions={b.captions} />
        ),
      )}
    </div>
  );
}
