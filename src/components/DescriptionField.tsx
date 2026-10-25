import { lazy, Suspense, useState } from "react";

// The renderer is only needed once someone previews, so it loads as a separate chunk.
const MarkdownView = lazy(() => import("./MarkdownView"));

interface Props {
  value: string;
  onChange: (value: string) => void;
}

/** Plain-text editor with a Markdown preview. Opens in preview when there is already text. */
export function DescriptionField({ value, onChange }: Props) {
  const [mode, setMode] = useState<"write" | "preview">(value.trim() ? "preview" : "write");

  const tab = (m: "write" | "preview", label: string) => (
    <button
      type="button"
      aria-pressed={mode === m}
      onClick={() => setMode(m)}
      className={`h-6 rounded-[5px] px-2 text-[11px] font-semibold pointer-coarse:h-9 ${
        mode === m ? "bg-surface-2 text-ink" : "text-muted hover:text-ink"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div>
      <div className="mb-1.5 flex items-center gap-1">
        <h3 className="m-0 mr-auto text-[10px] font-bold tracking-wider text-muted uppercase">Description</h3>
        <div role="group" aria-label="Description mode" className="flex gap-0.5">
          {tab("write", "Write")}
          {tab("preview", "Preview")}
        </div>
      </div>

      {mode === "write" ? (
        <>
          <textarea
            aria-label="Description"
            value={value}
            placeholder="Add a description…"
            onChange={(e) => onChange(e.target.value)}
            className="min-h-[96px] w-full resize-y rounded-[5px] border border-line p-2 text-[11.5px] leading-relaxed outline-none focus:border-primary"
          />
          <p className="m-0 mt-1 text-[11px] text-muted">
            Markdown works: **bold**, *italic*, - lists, [links](https://…), `code`, and - [ ] task lists.
          </p>
        </>
      ) : value.trim() ? (
        <div className="min-h-[40px] rounded-[5px] border border-transparent p-1" data-testid="description-preview">
          <Suspense fallback={<p className="m-0 text-[11px] text-muted">Loading preview…</p>}>
            <MarkdownView source={value} />
          </Suspense>
        </div>
      ) : (
        <p className="m-0 text-[11.5px] text-muted">Nothing to preview yet. Switch to Write to add a description.</p>
      )}
    </div>
  );
}
