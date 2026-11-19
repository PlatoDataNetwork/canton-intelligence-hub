#!/usr/bin/env python3
"""Adds card fields to the Showcase list: a one-line company name (`org`), the
headline without the "Showcase:" prefix (`sub`) and a summary short enough to
read in three card lines without an ellipsis (`summary`).

Run after regenerating spotlights.json:  python3 scripts/showcase-summary.py
"""
import json, os, re, sys, threading, urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public/canton/research/spotlights.json"
GATEWAY = "https://ai.gateway.lovable.dev/v1/responses"
MODEL = "openai/gpt-6-astra"
LIMIT = 116          # widest text that still fits three card lines at the narrowest card
BATCH = 20
WORKERS = 4

def norm(t): return re.sub(r"[^a-z0-9]", "", t.lower())

def split_title(x):
    """Return the headline without the 'Showcase: <name> — ' prefix."""
    t = x["title"]
    t = re.sub(r"^Showcase:\s*", "", t)
    if " — " in t:
        left, right = t.split(" — ", 1)
        if right.strip():
            return right.strip()
    return t

def pick_org(x, sub):
    """One-line company name: the registry name, or the headline's own name when shorter."""
    name = x["name"].strip().rstrip(".")
    left = re.sub(r"^Showcase:\s*", "", x["title"]).split(" — ")[0].strip().rstrip(".")
    if len(name) > 30 and left and len(left) < len(name) and norm(left) and (norm(left) in norm(name) or norm(name) in norm(left)):
        return left
    return name

DANGLING = r"\s+(and|or|but|for|with|that|which|to|of|in|a|an|the|is|are|as|on|by|from|at|million|billion|its|their|this|these)$"

def _tidy(s):
    s = s.strip().rstrip(",;:")
    for _ in range(3):
        s = re.sub(DANGLING, "", s, flags=re.I)
    return s

def hard_fit(text, limit=LIMIT):
    """Deterministic fallback: keep the longest clause that reads as a complete sentence."""
    t = text.strip()
    if len(t) <= limit and re.search(r"[.!?]$", t):
        return t
    first = re.split(r"(?<=[.!?])\s+", t)[0].strip()
    if len(first) <= limit and re.search(r"[.!?]$", first):
        return first
    comma = None
    for i, c in enumerate(t):
        if c == "," and i <= limit:
            comma = i
    cands = []
    for cut in (comma, t.rfind(" ", 0, limit + 1)):
        if cut and cut > 20:
            out = _tidy(t[:cut])
            if len(out) > 20:
                cands.append(out.rstrip(".") + ".")
    return max(cands, key=len) if cands else None

def call_ai(prompt):
    key = os.environ["LOVABLE_API_KEY"]
    body = {"model": MODEL, "input": prompt, "stream": False, "max_output_tokens": 6000}
    req = urllib.request.Request(GATEWAY, data=json.dumps(body).encode(),
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {key}", "Lovable-API-Key": key},
        method="POST")
    with urllib.request.urlopen(req, timeout=300) as r:
        j = json.load(r)
    if j.get("status") != "completed":
        raise RuntimeError(f"gateway status {j.get('status')} {j.get('error')}")
    out = []
    for it in j.get("output", []):
        if it.get("type") == "message":
            for c in it.get("content", []):
                if c.get("type") == "output_text":
                    out.append(c.get("text", ""))
    return "\n".join(out)

INSTRUCTIONS = (
    "You compress company descriptions for a card layout. For each numbered description write ONE "
    f"complete sentence of at most {LIMIT} characters that keeps the most important facts. "
    "Use only facts present in the description; add nothing, no marketing spin, no ellipsis, no quotes. "
    "End with a period. Output one line per number in the form 'N. <sentence>' and nothing else."
)

def compress_batch(items):
    """items: list of (index, name, desc). Returns {index: summary}."""
    prompt = INSTRUCTIONS + "\n\n" + "\n".join(f"{i + 1}. {d}" for i, (idx, nm, d) in enumerate(items))
    raw = call_ai(prompt)
    got = {}
    for line in raw.splitlines():
        m = re.match(r"^\s*(\d+)\s*[.:]\s*(.+)$", line.strip())
        if m:
            got[int(m.group(1))] = m.group(2).strip()
    out = {}
    for n, (idx, nm, d) in enumerate(items):
        s = got.get(n + 1, "")
        s = s.strip().strip('"').strip()
        s = re.sub(r"\s+", " ", s)
        if not valid(s, d):
            s = hard_fit(d)
        out[idx] = s
    return out

def valid(s, src):
    if not s or len(s) > LIMIT: return False
    if "..." in s or not re.search(r"[.!?]$", s): return False
    body = s[:-1]
    if re.search(r"[.!?]\s+[A-Z]", body): return False           # more than one sentence
    if re.search(r"\b(and|or|to|of|for|with|the|a|an|in|is|are|that|which)\s*$", body, re.I): return False
    for tok in re.findall(r"\b[A-Z][A-Za-z0-9&.-]{2,}\b", s[1:]):
        if tok not in src and tok.lower() not in src.lower():
            return False                                          # invented proper noun
    return True

def main():
    spots = json.loads(SRC.read_text())
    todo = [i for i, x in enumerate(spots) if not x.get("summary") or not x.get("sub")]
    print(f"{len(spots)} showcases, {len(todo)} to write", flush=True)
    lock = threading.Lock()
    done = [0]
    def work(chunk):
        res = compress_batch(chunk)
        with lock:
            for idx, s in res.items():
                spots[idx]["summary"] = s
            done[0] += len(chunk)
            print(f"  {done[0]}/{len(todo)}", flush=True)
    chunks = [todo[i:i + BATCH] for i in range(0, len(todo), BATCH)]
    with ThreadPoolExecutor(max_workers=WORKERS) as ex:
        list(ex.map(lambda ch: work([(i, spots[i]["name"], spots[i]["desc"]) for i in ch]), chunks))
    for x in spots:
        x["sub"] = split_title(x)
        x["org"] = pick_org(x, x["sub"])
        if not x.get("summary"):
            x["summary"] = hard_fit(x["desc"]) or x["desc"]
    bad = [x["id"] for x in spots if len(x["summary"]) > LIMIT or not re.search(r"[.!?]$", x["summary"])]
    long_org = [(x["org"], len(x["org"])) for x in spots if len(x["org"]) > 30]
    print("over-limit or unterminated summaries:", len(bad), bad[:10])
    print("org names over 30 chars:", long_org)
    SRC.write_text(json.dumps(spots, ensure_ascii=False, indent=1) + "\n")
    print("wrote", SRC)

if __name__ == "__main__":
    main()
