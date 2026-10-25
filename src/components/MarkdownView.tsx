import type { ComponentProps } from "react";
import { Square, SquareCheck } from "lucide-react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Element, Root } from "hast";

/**
 * Renders card descriptions. react-markdown builds React elements and never sets raw HTML,
 * and `skipHtml` drops any HTML typed into the text. Only http(s), mailto and tel links are
 * kept (its default URL filter already removes `javascript:` and friends). Images are shown
 * as links so opening a card never makes a request to some other site.
 */

const SAFE_PROTOCOL = /^(https?:|mailto:|tel:)/i;

/**
 * Headings typed into a description sit below the drawer's "Description" heading (an h3), so
 * they become h4–h6, and never skip a level (a lone "###" becomes h4, not h6). The outline
 * stays valid whatever was typed.
 */
function nestHeadings() {
  return (tree: Root) => {
    let prevDepth = 0;
    let prevLevel = 3;
    const visit = (node: Root | Element) => {
      for (const child of node.children) {
        if (child.type !== "element") continue;
        const match = /^h([1-6])$/.exec(child.tagName);
        if (match) {
          const depth = Number(match[1]);
          const level =
            prevDepth === 0 ? 4 : depth > prevDepth ? Math.min(prevLevel + 1, 6) : Math.max(4, prevLevel - (prevDepth - depth));
          child.tagName = `h${level}`;
          prevDepth = depth;
          prevLevel = level;
        }
        visit(child);
      }
    };
    visit(tree);
  };
}

const heading = (Tag: "h4" | "h5" | "h6", size: string) =>
  function Heading({ children }: ComponentProps<"h4">) {
    return <Tag className={`mt-3 mb-1 font-semibold text-ink ${size}`}>{children}</Tag>;
  };

const components: Components = {
  h4: heading("h4", "text-[14px]"),
  h5: heading("h5", "text-[13px]"),
  h6: heading("h6", "text-[12px]"),
  p: ({ children }) => <p className="my-1.5">{children}</p>,
  a: ({ href, children }) =>
    href && SAFE_PROTOCOL.test(href) ? (
      <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-link underline underline-offset-2">
        {children}
      </a>
    ) : (
      <span>{children}</span>
    ),
  img: ({ src, alt }) =>
    src && SAFE_PROTOCOL.test(src) ? (
      <a href={src} target="_blank" rel="noopener noreferrer nofollow" className="text-link underline underline-offset-2">
        {alt || "Image"} (opens in a new tab)
      </a>
    ) : (
      <span>{alt || "Image"}</span>
    ),
  ul: ({ children, className }) => (
    <ul className={`my-1.5 pl-5 ${className?.includes("contains-task-list") ? "list-none pl-0" : "list-disc"}`}>{children}</ul>
  ),
  ol: ({ children }) => <ol className="my-1.5 list-decimal pl-5">{children}</ol>,
  li: ({ children }) => <li className="my-0.5">{children}</li>,
  // A read-only checkbox has no label of its own here, so draw it as an icon plus a spoken word.
  input: ({ checked }) => (
    <span className="mr-1.5 inline-block align-[-2px]">
      {checked ? <SquareCheck size={13} aria-hidden="true" /> : <Square size={13} aria-hidden="true" />}
      <span className="sr-only">{checked ? "Done: " : "To do: "}</span>
    </span>
  ),
  blockquote: ({ children }) => (
    <blockquote className="my-1.5 border-l-2 border-line-strong pl-3 text-muted">{children}</blockquote>
  ),
  code: ({ children, className }) =>
    className ? (
      <code className={className}>{children}</code>
    ) : (
      <code className="rounded bg-surface-2 px-1 py-px font-mono text-[11px]">{children}</code>
    ),
  pre: ({ children }) => (
    <pre className="my-1.5 overflow-x-auto rounded-[5px] bg-surface-2 p-2 font-mono text-[11px] leading-snug">{children}</pre>
  ),
  hr: () => <hr className="my-3 border-0 border-t border-line" />,
  table: ({ children }) => (
    <div className="my-1.5 overflow-x-auto">
      <table className="border-collapse text-[11px]">{children}</table>
    </div>
  ),
  th: ({ children }) => <th className="border border-line bg-surface-2 px-2 py-1 text-left font-semibold">{children}</th>,
  td: ({ children }) => <td className="border border-line px-2 py-1">{children}</td>,
};

export default function MarkdownView({ source }: { source: string }) {
  return (
    <div className="text-[11.5px] leading-relaxed break-words text-ink-2">
      <Markdown remarkPlugins={[remarkGfm]} rehypePlugins={[nestHeadings]} skipHtml components={components}>
        {source}
      </Markdown>
    </div>
  );
}
