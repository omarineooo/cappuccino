"use client";

import { useCallback, useMemo } from "react";
import CodeMirror, { ExternalChange, type ViewUpdate } from "@uiw/react-codemirror";
import { EditorView } from "@codemirror/view";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";
import { cpp } from "@codemirror/lang-cpp";
import { python } from "@codemirror/lang-python";
import { java } from "@codemirror/lang-java";
import { javascript } from "@codemirror/lang-javascript";
import { rust } from "@codemirror/lang-rust";
import { StreamLanguage } from "@codemirror/language";
import type { Extension } from "@codemirror/state";
import { go } from "@codemirror/legacy-modes/mode/go";
import { c as cMode, csharp, kotlin } from "@codemirror/legacy-modes/mode/clike";
import type { JournalOp } from "@/lib/solve-journal";
import type { Language } from "@/lib/types";

/** Night editor theme built from the brand palette. */
const theme = EditorView.theme(
  {
    "&": { backgroundColor: "#1e1714", color: "#f5efe6", height: "100%" },
    ".cm-content": { caretColor: "#d5aa83", padding: "14px 0" },
    ".cm-cursor, .cm-dropCursor": { borderLeftColor: "#d5aa83", borderLeftWidth: "2px" },
    "&.cm-focused .cm-selectionBackground, .cm-selectionBackground, ::selection": { backgroundColor: "rgb(213 170 131 / 0.25) !important" },
    ".cm-activeLine": { backgroundColor: "rgb(245 239 230 / 0.04)" },
    ".cm-gutters": { backgroundColor: "#1e1714", color: "rgb(245 239 230 / 0.28)", border: "none" },
    ".cm-activeLineGutter": { backgroundColor: "transparent", color: "#d5aa83" },
    ".cm-lineNumbers .cm-gutterElement": { padding: "0 12px 0 16px" },
    ".cm-matchingBracket": { backgroundColor: "rgb(213 170 131 / 0.2)", outline: "none" },
    ".cm-tooltip": { backgroundColor: "#2a201b", border: "1px solid #3a2c25", color: "#f5efe6" },
    ".cm-tooltip-autocomplete ul li[aria-selected]": { backgroundColor: "#3a2c25", color: "#f5efe6" },
  },
  { dark: true },
);

const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.moduleKeyword], color: "#e3b465" },
  { tag: [t.typeName, t.className, t.standard(t.typeName)], color: "#86b4d4" },
  { tag: [t.number, t.bool, t.null], color: "#e58a80" },
  { tag: [t.string, t.special(t.string)], color: "#9fd0a9" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "#8f7d70", fontStyle: "italic" },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: "#f0d2b3" },
  { tag: [t.operator, t.punctuation, t.bracket], color: "#cdbcae" },
  { tag: [t.processingInstruction, t.meta], color: "#d5aa83" },
]);

function languageSupport(language: Language): Extension {
  switch (language) {
    case "python":
      return python();
    case "java":
      return java();
    case "javascript":
      return javascript();
    case "rust":
      return rust();
    case "go":
      return StreamLanguage.define(go);
    case "c":
      return StreamLanguage.define(cMode);
    case "kotlin":
      return StreamLanguage.define(kotlin);
    case "csharp":
      return StreamLanguage.define(csharp);
    default:
      return cpp();
  }
}

export default function CodeEditor({
  value,
  onChange,
  language,
  blockPaste = false,
  onBlockedAction,
  onEdits,
  ariaLabel,
}: {
  value: string;
  onChange: (v: string) => void;
  language: Language;
  blockPaste?: boolean;
  onBlockedAction?: (type: "copy" | "paste" | "cut") => void;
  /** Every change the student makes, in order. Text set by the page itself is left out. */
  onEdits?: (ops: JournalOp[]) => void;
  ariaLabel: string;
}) {
  const onUpdate = useCallback(
    (update: ViewUpdate) => {
      if (!update.docChanged || !onEdits) return;
      const ops: JournalOp[] = [];
      for (const transaction of update.transactions) {
        if (!transaction.docChanged || transaction.annotation(ExternalChange)) continue;
        // Positions after the earlier parts of the same change, so that they apply one by one.
        transaction.changes.iterChanges((fromA, toA, fromB, _toB, text) => ops.push([fromB, fromB + toA - fromA, text.toString()]));
      }
      if (ops.length) onEdits(ops);
    },
    [onEdits],
  );

  const extensions = useMemo(() => {
    const lang = languageSupport(language);
    const ext = [lang, theme, syntaxHighlighting(highlight), EditorView.lineWrapping, EditorView.contentAttributes.of({ "aria-label": ariaLabel })];
    if (blockPaste) {
      ext.push(
        EditorView.domEventHandlers({
          paste: (e) => {
            e.preventDefault();
            onBlockedAction?.("paste");
            return true;
          },
          copy: (e) => {
            e.preventDefault();
            onBlockedAction?.("copy");
            return true;
          },
          cut: (e) => {
            e.preventDefault();
            onBlockedAction?.("cut");
            return true;
          },
          drop: (e) => {
            e.preventDefault();
            return true;
          },
        }),
      );
    }
    return ext;
  }, [language, blockPaste, onBlockedAction, ariaLabel]);

  return (
    <CodeMirror
      value={value}
      onChange={onChange}
      onUpdate={onUpdate}
      extensions={extensions}
      theme="none"
      height="100%"
      basicSetup={{ foldGutter: false, highlightActiveLineGutter: true, autocompletion: true, searchKeymap: false }}
      className="h-full"
      dir="ltr"
    />
  );
}
