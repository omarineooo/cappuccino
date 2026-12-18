import type { Language } from "@/lib/types";

export const LANGUAGES: { id: Language; label: string; judge0Id: number }[] = [
  // judge0Id: language ids of Judge0 CE, used when the real judge is connected
  { id: "cpp", label: "C++ 17", judge0Id: 54 },
  { id: "python", label: "Python 3", judge0Id: 71 },
  { id: "java", label: "Java", judge0Id: 62 },
];

export const STARTER: Record<Language, string> = {
  cpp: `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    // TODO: read the input and print the answer

    return 0;
}
`,
  python: `import sys

def main():
    data = sys.stdin.read().split()
    # TODO: read the input and print the answer

main()
`,
  java: `import java.util.*;
import java.io.*;

public class Main {
    public static void main(String[] args) throws IOException {
        BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
        // TODO: read the input and print the answer
    }
}
`,
};
