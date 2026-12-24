#!/usr/bin/env python3
"""Re-compresses Showcase card summaries that need more than three card lines.

Each over-long summary is rewritten to its own measured character budget so the
card never truncates with an ellipsis. Run after showcase-summary.py:
    python3 scripts/showcase-refit.py /tmp/browser/showcase-card/fit260.json
"""
import importlib.util, json, os, re, sys, threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public/canton/research/spotlights.json"
spec = importlib.util.spec_from_file_location("cs", ROOT / "scripts/showcase-summary.py")
cs = importlib.util.module_from_spec(spec); spec.loader.exec_module(cs)
from openai_call import ask

BATCH = 12
WORKERS = 4

def compress(items):
    """items: list of (idx, desc, budget). Returns {idx: summary}."""
    lines = "\n".join(f"{n + 1}. (max {b} characters) {d}" for n, (idx, d, b) in enumerate(items))
    prompt = (
        "You compress company descriptions for a card layout. For each numbered description write ONE "
        "complete sentence that states the company's most important fact and does not exceed its stated "
        "character maximum. Use only facts present in the description; add nothing, no marketing spin, no "
        "ellipsis, no quotes. End with a period. Output one line per number in the form 'N. <sentence>' "
        "and nothing else.\n\n" + lines
    )
    raw = ask(prompt)
    got = {}
    for line in raw.splitlines():
        m = re.match(r"^\s*(\d+)\s*[.:]\s*(.+)$", line.strip())
        if m:
            got[int(m.group(1))] = m.group(2).strip()
    out = {}
    for n, (idx, d, b) in enumerate(items):
        s = re.sub(r"\s+", " ", got.get(n + 1, "")).strip().strip('"')
        if not cs.valid(s, d) or len(s) > b:
            s = cs.hard_fit(d, b) or cs.hard_fit(d) or s
        out[idx] = s
    return out

def main():
    fit_path = Path(sys.argv[1])
    rows = json.loads(fit_path.read_text())
    spots = json.loads(SRC.read_text())
    todo = [(r["i"], spots[r["i"]]["desc"], min(r["fit"], 116)) for r in rows if r["fit"] < r["len"]]
    print(f"{len(todo)} summaries to re-cut", flush=True)
    lock = threading.Lock(); done = [0]
    def work(chunk):
        res = compress(chunk)
        with lock:
            for idx, s in res.items():
                spots[idx]["summary"] = s
            done[0] += len(chunk)
            print(f"  {done[0]}/{len(todo)}", flush=True)
    chunks = [todo[i:i + BATCH] for i in range(0, len(todo), BATCH)]
    with ThreadPoolExecutor(max_workers=WORKERS) as ex:
        list(ex.map(work, chunks))
    SRC.write_text(json.dumps(spots, ensure_ascii=False, indent=1) + "\n")
    over = [spots[r["i"]]["id"] for r in rows if len(spots[r["i"]]["summary"]) > min(r["fit"], 116)]
    print("still over budget:", len(over), over[:10])

if __name__ == "__main__":
    main()
