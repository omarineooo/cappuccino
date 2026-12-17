// judge0Id is the language id in Judge0. Recheck the numbers if the server changes.
export const LANGUAGES = [
  {
    id: 'cpp',
    label: 'C++ 17',
    judge0Id: 54,
    codeMirrorName: 'cpp',
    starter: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    // read the input here

    return 0;
}
`,
  },
  {
    id: 'python',
    label: 'Python 3',
    judge0Id: 71,
    codeMirrorName: 'python',
    starter: `import sys

def solve():
    data = sys.stdin.read().split()
    # write your solution here
    print()

if __name__ == "__main__":
    solve()
`,
  },
  {
    id: 'javascript',
    label: 'JavaScript',
    judge0Id: 63,
    codeMirrorName: 'javascript',
    starter: `const data = require('fs').readFileSync(0, 'utf8').trim().split(/\\s+/);

// write your solution here

console.log();
`,
  },
];

export const DEFAULT_LANGUAGE = 'cpp';

export function getLanguage(id) {
  return LANGUAGES.find((language) => language.id === id) || LANGUAGES[0];
}
