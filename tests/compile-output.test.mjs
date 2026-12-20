// node --test tests/
import assert from "node:assert/strict";
import { test } from "node:test";
import { cleanCompileOutput } from "../src/lib/server/compile-output.ts";

test("files of the judge machine are never shown", () => {
  for (const text of [
    "In file included from main.c:1:\n/etc/passwd:1:5: error: expected '='\n    1 | root:x:0:0:root:/root:/bin/bash",
    "main.cpp:1:\n../../etc/passwd:1:5: error\n 1 | root:x:0",
    "error: expected one of `!`\n --> /etc/passwd:1:5\n  |\n1 | root:x:0:0",
    "/usr/../etc/passwd:1:5: error: x\n 1 | root:x:0",
    "/usr/lib/os-release:1:1: error: unknown type name 'PRETTY_NAME'",
    "/etc/os-release:1:1: error: unknown type name 'PRETTY_NAME'",
  ]) {
    const shown = cleanCompileOutput(text);
    assert.ok(!/root:x|PRETTY_NAME|\/etc/.test(shown), shown);
  }
});

test("the student's own errors stay readable", () => {
  const own = "main.cpp:1:9: error: expected ';'\n    1 | int a = b / c:2;\n      |         ^";
  assert.equal(cleanCompileOutput(own), own);
  assert.equal(cleanCompileOutput("# command-line-arguments\n./main.go:2:14: undefined: x\n"), "# command-line-arguments\n./main.go:2:14: undefined: x\n");
  assert.equal(cleanCompileOutput("Main.cs(0,253): error CS1525"), "Main.cs(0,253): error CS1525");
  assert.equal(cleanCompileOutput(""), "Compilation failed.");
});

test("compiler versions in install paths are cut", () => {
  const shown = cleanCompileOutput("In file included from /usr/local/gcc-9.2.0/include/c++/9.2.0/algorithm:62,\n                 from main.cpp:1:\n/usr/local/gcc-9.2.0/include/c++/9.2.0/bits/stl_algo.h:1969:22: error: no match for 'operator-'");
  assert.ok(!/9\.2\.0|\/usr/.test(shown), shown);
  assert.match(shown, /stl_algo\.h:1969:22: error: no match/);
  assert.equal(cleanCompileOutput("error: x\n --> /rustc/73528e339aae/src/libcore/macros.rs:12:4"), "error: x\n --> macros.rs:12:4");
  assert.equal(cleanCompileOutput("OpenJDK 64-Bit Server VM warning: Options -Xverify:none\nMain.kt:1:10: error: expecting ')'"), "Main.kt:1:10: error: expecting ')'");
});

test("a huge message is handled quickly", () => {
  const started = performance.now();
  for (const unit of ["/", "../", " /a", "/usr/", "/usr/a/ ", "a:1"]) cleanCompileOutput(unit.repeat(400_000));
  assert.ok(performance.now() - started < 1000);
});

test("a message full of slashes is read in linear time", () => {
  for (const unit of ["/", "./", "../", "//:", "'/", "/a", "/ "]) {
    const text = `main.cpp:1:2: error: #error ${unit.repeat(20_000 / unit.length)}`;
    const started = performance.now();
    cleanCompileOutput(text);
    const took = performance.now() - started;
    assert.ok(took < 50, `${took}ms for ${unit}`);
  }
});

test("files outside the student's folder stay hidden, however they are written", () => {
  for (const file of ["/etc/passwd", "//etc/passwd", "/./etc/passwd", "../../x", "./../x", "..//x", "/usr/../etc/passwd", "/usr/include/../../etc/passwd"]) {
    for (const line of [`${file}:1:5: error: secret`, `In file included from ${file}:3,`, `  --> ${file}:1:1`, `${file}(3): secret`]) {
      assert.match(cleanCompileOutput(line), /outside its own folder/, line);
    }
  }
});
