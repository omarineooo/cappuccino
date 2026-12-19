#!/usr/bin/env python3
"""Checks a running Judge0: it judges correctly, and its locks are on.

    JUDGE0_URL=http://127.0.0.1:2358 JUDGE0_AUTH_TOKEN=<AUTHN_TOKEN> python3 check.py
"""
import base64
import json
import os
import sys
import time
import urllib.error
import urllib.request

URL = os.environ.get("JUDGE0_URL", "http://127.0.0.1:2358").rstrip("/")
TOKEN = os.environ["JUDGE0_AUTH_TOKEN"]
failures = 0


def call(method, path, body=None, token=TOKEN):
    headers = {"content-type": "application/json", "user-agent": "cappuccino-check"}
    if token:
        headers["X-Auth-Token"] = token
    data = json.dumps(body).encode() if body is not None else None
    request = urllib.request.Request(URL + path, data, headers, method=method)
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            status, raw = response.status, response.read()
    except urllib.error.HTTPError as error:
        status, raw = error.code, error.read()
    try:
        return status, json.loads(raw)
    except ValueError:
        return status, raw.decode(errors="replace")


def b64(text):
    return base64.b64encode(text.encode()).decode()


def submission(code, language, stdin="", expected="", **extra):
    return {"source_code": b64(code), "language_id": language, "stdin": b64(stdin), "expected_output": b64(expected), **extra}


def run(*args, **kwargs):
    status, created = call("POST", "/submissions?base64_encoded=true&wait=false", submission(*args, **kwargs))
    if status != 201:
        return {"status": {"id": 0, "description": f"HTTP {status} {created}"}}
    for _ in range(150):
        time.sleep(0.3)
        _, result = call("GET", f"/submissions/{created['token']}?base64_encoded=true&fields=status,stdout,message,time,memory")
        if result["status"]["id"] > 2:
            result["stdout"] = base64.b64decode(result.get("stdout") or "").decode(errors="replace")
            return result
    return {"status": {"id": 0, "description": "timed out"}}


def check(name, ok, detail=""):
    global failures
    failures += not ok
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f"  ({detail})" if detail else ""))


# Access
check("no token is refused", call("GET", "/about", token=None)[0] == 401)
check("wrong token is refused", call("GET", "/about", token="x" * 64)[0] == 401)
check("right token is accepted", call("GET", "/about")[0] == 200)

# The three languages of the site: read two numbers, print the sum
CPP = "#include <iostream>\nint main(){long long a,b;std::cin>>a>>b;std::cout<<a+b;}"
JAVA = "import java.util.*;public class Main{public static void main(String[] x){Scanner s=new Scanner(System.in);System.out.print(s.nextLong()+s.nextLong());}}"
for name, language, code in (("C++", 54, CPP), ("Python", 71, "print(sum(map(int,input().split())))"), ("Java", 62, JAVA)):
    result = run(code, language, "2 3", "5", memory_limit=256000)
    check(f"{name} accepted", result["status"]["id"] == 3, f"{result['status']['description']}, {result.get('time')} s, {result.get('memory')} KB")
check("wrong answer detected", run("print(6)", 71, "", "5")["status"]["id"] == 4)

# Limits
check("time limit enforced", run("while True: pass", 71, cpu_time_limit=1, wall_time_limit=5)["status"]["id"] == 5)
result = run("x = bytearray(300 * 1024 * 1024)\nprint(len(x))", 71, memory_limit=64000)
check("memory limit enforced", result["status"]["id"] not in (0, 3, 4, 13) and not result["stdout"], result["status"]["description"])

# No network inside the sandbox
NET = "import socket\ntry:\n    socket.create_connection(('1.1.1.1', 443), 3)\n    print('open')\nexcept OSError:\n    print('closed')"
check("submitted code has no network", run(NET, 71, "", "closed")["status"]["id"] == 3)

# Switched-off features
for name, query, extra in (
    ("network cannot be requested", "wait=false", {"enable_network": True}),
    ("wait=true is off", "wait=true", {}),
    ("compiler options are off", "wait=false", {"compiler_options": "-O2"}),
    ("command line arguments are off", "wait=false", {"command_line_arguments": "a"}),
    ("callbacks are off", "wait=false", {"callback_url": "http://127.0.0.1/"}),
    ("too much memory is refused", "wait=false", {"memory_limit": 600000}),
):
    status, _ = call("POST", f"/submissions?base64_encoded=true&{query}", submission(CPP, 54, "2 3", "5", **extra))
    check(name, 400 <= status < 500, f"HTTP {status}")
status, _ = call("POST", "/submissions/batch?base64_encoded=true", {"submissions": [submission(CPP, 54)]})
check("batches are off", 400 <= status < 500, f"HTTP {status}")

print("ALL PASS" if not failures else f"{failures} FAILED")
sys.exit(1 if failures else 0)
