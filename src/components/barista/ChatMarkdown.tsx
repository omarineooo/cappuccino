import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The small slice of Markdown Barista writes: paragraphs, - and 1. lists,
 * # headings, **bold**, `code` and fenced code blocks. Text is never parsed as
 * HTML, so a model answer cannot inject markup. Stray LaTeX ($10^{18}$,
 * \times) is turned into plain text.
 */
export function ChatMarkdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const lines = text.replace(/\r/g, "").split("\n");
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    const fence = line.match(/^\s*```(\S*)/);
    if (fence) {
      const body: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```/.test(lines[i])) body.push(lines[i++]);
      i++;
      blocks.push(
        <pre key={key++} dir="ltr" className="code my-2 overflow-x-auto rounded-xl bg-night px-3 py-2 text-[0.8rem] leading-relaxed text-crema">
          <code>{body.join("\n")}</code>
        </pre>,
      );
      continue;
    }

    if (/^\s*([-*•]|\d+[.)])\s+/.test(line)) {
      const ordered = /^\s*\d+[.)]/.test(line);
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*•]|\d+[.)])\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*([-*•]|\d+[.)])\s+/, ""));
        i++;
      }
      const List = ordered ? "ol" : "ul";
      blocks.push(
        <List key={key++} className={cn("my-1.5 space-y-1 ps-5", ordered ? "list-decimal" : "list-disc")}>
          {items.map((item, n) => (
            <li key={n}>{inline(item)}</li>
          ))}
        </List>,
      );
      continue;
    }

    const heading = line.match(/^\s*#{1,6}\s+(.*)/);
    if (heading) {
      blocks.push(
        <p key={key++} className="mt-2 font-bold first:mt-0">
          {inline(heading[1])}
        </p>,
      );
      i++;
      continue;
    }

    if (!line.trim()) {
      i++;
      continue;
    }

    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^\s*(```|[-*•]\s|\d+[.)]\s|#{1,6}\s)/.test(lines[i])) para.push(lines[i++]);
    blocks.push(
      <p key={key++} className="my-1 first:mt-0 last:mb-0">
        {inline(para.join("\n"))}
      </p>,
    );
  }

  return <>{blocks}</>;
}

const LATEX: [RegExp, string][] = [
  [/\\times/g, "×"],
  [/\\cdot/g, "·"],
  [/\\le(q)?/g, "≤"],
  [/\\ge(q)?/g, "≥"],
  [/\\ne(q)?/g, "≠"],
  [/\\approx/g, "≈"],
  [/\\sum/g, "Σ"],
  [/\\log/g, "log"],
  [/\\(left|right)/g, ""],
  [/\^\{([^}]*)\}/g, "^$1"],
  [/_\{([^}]*)\}/g, "_$1"],
  [/\\[a-zA-Z]+/g, ""],
];

function plainMath(s: string): string {
  return s.replace(/\$\$?([^$]+)\$\$?/g, (_, body: string) => LATEX.reduce((acc, [re, to]) => acc.replace(re, to), body).trim());
}

function inline(source: string): ReactNode[] {
  const out: ReactNode[] = [];
  // `code` first so nothing inside it is touched, then **bold**.
  const parts = source.split(/(`[^`\n]+`)/g);
  parts.forEach((part, n) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      out.push(
        <code key={n} dir="ltr" className="code rounded-md bg-espresso/8 px-1.5 py-0.5 text-[0.85em]">
          {part.slice(1, -1)}
        </code>,
      );
      return;
    }
    plainMath(part)
      .split(/(\*\*[^*]+\*\*|(?<![\w*])\*[^*\s](?:[^*\n]*[^*\s])?\*(?![\w*]))/g)
      .forEach((bit, m) => {
        if (bit.startsWith("**") && bit.endsWith("**") && bit.length > 4) out.push(<strong key={`${n}-${m}`}>{bit.slice(2, -2)}</strong>);
        else if (/^\*[^*].*\*$/.test(bit)) out.push(<em key={`${n}-${m}`}>{bit.slice(1, -1)}</em>);
        else if (bit) out.push(<Fragment key={`${n}-${m}`}>{links(bit)}</Fragment>);
      });
  });
  return out;
}

/** Bare https addresses (Barista's reading list) become links that open in a new tab. */
function links(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(/https:\/\/[^\s<>"'`]+/g)) {
    let url = match[0];
    // Sentence punctuation after the address, and a closing bracket that is not part of it.
    for (;;) {
      if (/[.,،:;!?'"]$/.test(url)) url = url.slice(0, -1);
      else if (url.endsWith(")") && (url.match(/\(/g)?.length ?? 0) < (url.match(/\)/g)?.length ?? 0)) url = url.slice(0, -1);
      else break;
    }
    const at = match.index;
    out.push(text.slice(last, at));
    out.push(
      <a key={at} href={url} target="_blank" rel="noreferrer nofollow" dir="ltr" className="break-all text-mocha underline decoration-mocha/40 underline-offset-2 hover:text-espresso">
        {url.replace(/^https:\/\/(www\.)?/, "")}
      </a>,
    );
    last = at + url.length;
  }
  out.push(text.slice(last));
  return out;
}
