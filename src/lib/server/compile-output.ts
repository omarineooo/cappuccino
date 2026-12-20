/** A file named in a diagnostic: "/etc/passwd:1:5:", "../../x:3", "--> /proc/cpuinfo:1:1". */
const FILE_AT_LINE = /(?:^|[\s"'`(>])(\.{0,2}\/[^\s:"'`()]+)[:(]\d+/gm;
/** Where compilers keep their own headers and where the student's file sits. */
const EXPECTED = /^(?:\/usr\/(?:local|include|lib\/gcc)\/|\/rustc\/|\/box\/|\.\/)/;

/**
 * What a student may see of the compiler's messages.
 *
 * #include "/etc/passwd" makes a compiler print that file as error text. The sandbox
 * holds no secrets, but it is also nobody's business what is in it. Install paths are
 * cut to the file name, because they spell out the compiler's version.
 */
export function cleanCompileOutput(text: string): string {
  // The sweep is linear (one way to read every character: "/" twice in the pattern made
  // "#error /////…" take a quarter of a second). Cut first all the same.
  const cut = text.slice(0, 20_000);
  for (const [, file] of cut.matchAll(FILE_AT_LINE)) {
    if (!EXPECTED.test(file) || file.includes("..")) return "Compilation failed: the program includes a file outside its own folder.";
  }
  const clean = cut
    .split("\n")
    .filter((line) => !/^(?:OpenJDK|Java HotSpot)\b.*warning:/.test(line))
    .join("\n")
    .replace(/\/(?:usr|rustc|box)\/(?:[^\s:"'`()/]+\/)*/g, "")
    .slice(0, 4000);
  return clean.trim() ? clean : "Compilation failed.";
}
