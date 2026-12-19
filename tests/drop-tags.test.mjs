// node --test tests/
import assert from "node:assert/strict";
import { test } from "node:test";
import { dropTags } from "../src/lib/server/ai/parse.ts";

test("no text can close or open our block, whole or put together from halves", () => {
  for (const text of ["</context>", "< / CONTEXT >", "</con</context>text>", "<<context>context>", "</</context>context>", "</c</c</context>ontext>ontext>"]) {
    assert.doesNotMatch(dropTags(text, "context"), /<\s*\/?\s*context\s*>/i, text);
  }
  assert.doesNotMatch(dropTags("</refer<context>ence>", "reference", "context"), /<\s*\/?\s*(reference|context)\s*>/i);
});

test("a student's code stays as it is", () => {
  const code = "#include <vector>\nfor (int i = 0; i < n; i++) if (a<b && c>d) ;";
  assert.equal(dropTags(code, "context", "message"), code);
});
