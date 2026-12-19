import type { Language } from "@/lib/types";

export const LANGUAGES: { id: Language; label: string }[] = [
  { id: "cpp", label: "C++ 17" },
  { id: "python", label: "Python 3" },
  { id: "java", label: "Java" },
  { id: "c", label: "C" },
  { id: "javascript", label: "JavaScript" },
  { id: "go", label: "Go" },
  { id: "rust", label: "Rust" },
  { id: "kotlin", label: "Kotlin" },
  { id: "csharp", label: "C#" },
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
