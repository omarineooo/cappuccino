import type { Language } from "@/lib/types";

export const LANGUAGES: { id: Language; label: string; judge0Id: number }[] = [
  // judge0Id: language ids of Judge0 CE, used when the real judge is connected
  { id: "cpp", label: "C++ 17", judge0Id: 54 },
  { id: "python", label: "Python 3", judge0Id: 71 },
  { id: "java", label: "Java", judge0Id: 62 },
  { id: "c", label: "C", judge0Id: 50 },
  { id: "javascript", label: "JavaScript", judge0Id: 63 },
  { id: "go", label: "Go", judge0Id: 60 },
  { id: "rust", label: "Rust", judge0Id: 73 },
  { id: "kotlin", label: "Kotlin", judge0Id: 78 },
  { id: "csharp", label: "C#", judge0Id: 51 },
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
  c: `#include <stdio.h>

int main(void) {
    // TODO: read the input and print the answer
    return 0;
}
`,
  javascript: `const data = require("fs").readFileSync(0, "utf8").trim().split(/\\s+/);
// TODO: read the input and print the answer
`,
  go: `package main

import (
	"bufio"
	"fmt"
	"os"
)

func main() {
	in := bufio.NewReader(os.Stdin)
	out := bufio.NewWriter(os.Stdout)
	defer out.Flush()
	_ = in
	fmt.Fprintln(out) // TODO: read the input and print the answer
}
`,
  rust: `use std::io::{self, Read};

fn main() {
    let mut input = String::new();
    io::stdin().read_to_string(&mut input).unwrap();
    // TODO: read the input and print the answer
}
`,
  kotlin: `fun main() {
    val line = readLine()!!
    // TODO: read the input and print the answer
}
`,
  csharp: `using System;

public class Program {
    public static void Main() {
        var line = Console.ReadLine();
        // TODO: read the input and print the answer
    }
}
`,
};
