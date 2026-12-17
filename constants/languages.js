// judge0Id هو رقم اللغة في Judge0. لو غيّرت السيرفر راجع الأرقام عندهم.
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

    // اقرأ الـinput هنا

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
    # اكتب حلك هنا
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

// اكتب حلك هنا

console.log();
`,
  },
];

export const DEFAULT_LANGUAGE = 'cpp';

export function getLanguage(id) {
  return LANGUAGES.find((language) => language.id === id) || LANGUAGES[0];
}
