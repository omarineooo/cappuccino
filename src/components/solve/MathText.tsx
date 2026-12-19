"use client";

import katex from "katex";
import "katex/dist/katex.min.css";
import { Fragment, useMemo } from "react";

/**
 * Codeforces statements carry TeX in three shapes: $$$x$$$ inline (the form the
 * archive actually uses), $$...$$ display, and plain $...$. This renders those
 * with KaTeX and leaves everything else exactly as written.
 *
 * A bad expression never takes the page down: that node falls back to the raw
 * text the author typed and the rest still renders.
 *
 * Statements may also carry <img src="..."> (the importer keeps images and makes
 * their URLs absolute). Only http(s) images are drawn, and only src and alt are
 * read from the tag, so nothing else in it can survive.
 */

type Segment = { kind: "text"; value: string } | { kind: "math"; value: string; display: boolean };

/** Splits on $$$…$$$, then $$…$$, then $…$, so the longest delimiter wins. */
export function splitMath(input: string): Segment[] {
  const segments: Segment[] = [];
  let buffer = "";
  let i = 0;

  const flush = () => {
    if (buffer) segments.push({ kind: "text", value: buffer });
    buffer = "";
  };

  const takeMath = (delimiter: string, display: boolean) => {
    const start = i + delimiter.length;
    const end = input.indexOf(delimiter, start);
    if (end === -1 || end === start) return false;
    flush();
    segments.push({ kind: "math", value: input.slice(start, end), display });
    i = end + delimiter.length;
    return true;
  };

  while (i < input.length) {
    if (input.startsWith("$$$", i) && takeMath("$$$", false)) continue;
    if (input.startsWith("$$", i) && takeMath("$$", true)) continue;
    if (input[i] === "$" && takeMath("$", false)) continue;
    buffer += input[i];
    i += 1;
  }

  flush();
  return segments;
}

function MathNode({ value, display }: { value: string; display: boolean }) {
  const html = useMemo(() => {
    try {
      return katex.renderToString(value, {
        displayMode: display,
        throwOnError: true,
        strict: false,
        trust: false,
        output: "html",
      });
    } catch {
      return null;
    }
  }, [value, display]);

  if (!html) {
    const raw = display ? `$$${value}$$` : value.includes("$") ? value : `$${value}$`;
    return <span className="code text-[0.95em]">{raw}</span>;
  }

  return (
    <span
      className={display ? "my-2 block overflow-x-auto" : "inline-block align-middle"}
      // KaTeX output is generated from the expression and escapes its input.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/** A statement image: only http(s), only src and alt, opened full size in a new tab. */
function ImageNode({ src, alt }: { src: string; alt: string }) {
  return (
    <a
      href={src}
      target="_blank"
      rel="noreferrer noopener"
      className="my-3 block w-fit max-w-full"
      title={alt || undefined}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} loading="lazy" className="max-h-[420px] w-auto max-w-full rounded-lg bg-white shadow-[inset_0_0_0_1px_rgb(53_37_31/0.08)]" />
    </a>
  );
}

const IMG_RE = /<img\b([^>]*)>/gi;

function attr(attrs: string, name: string) {
  const match = new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, "i").exec(attrs);
  return match ? match[1].replace(/&quot;/g, '"').trim() : "";
}

/** Text with <img> nodes pulled out of it. */
function TextNode({ value }: { value: string }) {
  const parts = useMemo(() => {
    const nodes: { kind: "text" | "img"; value: string; alt?: string }[] = [];
    let last = 0;
    for (const match of value.matchAll(IMG_RE)) {
      const index = match.index ?? 0;
      if (index > last) nodes.push({ kind: "text", value: value.slice(last, index) });
      const src = attr(match[1], "src");
      if (/^https?:\/\//i.test(src)) nodes.push({ kind: "img", value: src, alt: attr(match[1], "alt") });
      last = index + match[0].length;
    }
    if (last < value.length) nodes.push({ kind: "text", value: value.slice(last) });
    return nodes;
  }, [value]);

  return (
    <>
      {parts.map((part, index) =>
        part.kind === "img" ? (
          <ImageNode key={index} src={part.value} alt={part.alt ?? ""} />
        ) : (
          <Fragment key={index}>{part.value}</Fragment>
        ),
      )}
    </>
  );
}

/**
 * Some statements store line breaks as the two characters backslash + n instead
 * of a real newline, which printed as a literal "\n". Only text is rewritten:
 * inside math "\n" is a LaTeX command (nu) and must be left alone.
 */
export function normalizeBreaks(value: string) {
  return value
    .replace(/\\r\\n/g, "\n")
    .replace(/\\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n");
}

export function MathText({ text, className }: { text: string; className?: string }) {
  const segments = useMemo(() => splitMath(text ?? ""), [text]);
  return (
    <span className={className}>
      {segments.map((segment, index) =>
        segment.kind === "text" ? (
          <TextNode key={index} value={normalizeBreaks(segment.value)} />
        ) : (
          <MathNode key={index} value={segment.value} display={segment.display} />
        ),
      )}
    </span>
  );
}
