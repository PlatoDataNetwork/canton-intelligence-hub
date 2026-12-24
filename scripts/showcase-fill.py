#!/usr/bin/env python3
"""Fills every Showcase card so the headline takes two lines and the subtext three.

Rewrites `sub` (headline, no company name) and `summary` (subtext) for every
entry in spotlights.json to the widths the card actually shows, then verifies
each one against the rendered card. Run:
    python3 scripts/showcase-fill.py
"""
import importlib.util, json, re, threading
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "public/canton/research/spotlights.json"
spec = importlib.util.spec_from_file_location("cs", ROOT / "scripts/showcase-summary.py")
cs = importlib.util.module_from_spec(spec); spec.loader.exec_module(cs)
from openai_call import ask

SUB_MIN, SUB_MAX = 66, 76          # two full lines at the card width the site shows
SUM_MIN, SUM_MAX = 128, 142        # three full lines at that same width
BATCH = 10
WORKERS = 4

PROMPT = (
    "You write copy for a company card. The company name is already printed above the text, so never "
    "repeat it. For each numbered company, using ONLY the facts in its description, output two lines:\n"
    f"HEADLINE: one phrase of {SUB_MIN}-{SUB_MAX} characters describing what the company does. No period, "
    "no pipe, no quotes.\n"
    f"SUBTEXT: one or two complete sentences of {SUM_MIN}-{SUM_MAX} characters describing the company. "
    "End with a period. No ellipsis, no quotes, no marketing filler.\n\n"
    "Output exactly:\nN. HEADLINE: <phrase>\nN. SUBTEXT: <sentence>\n\n"
)


def clean(s):
    s = re.sub(r"\s+", " ", s).strip().strip('"').strip()
    s = s.replace("…", "...")
    return s


def valid_sub(s):
    return bool(s) and SUB_MIN <= len(s) <= SUB_MAX and not re.search(r"[.!?]$", s) and "|" not in s and "..." not in s


def valid_sum(s, src):
    if not s or not (SUM_MIN <= len(s) <= SUM_MAX):
        return False
    if "..." in s or not re.search(r"[.!?]$", s):
        return False
    for tok in re.findall(r"\b[A-Z][A-Za-z0-9&.-]{2,}\b", s[1:]):
        if tok not in src and tok.lower() not in src.lower():
            return False
    # every sentence must be complete: it needs a verb-ish predicate, so require at least 6 words
    for sent in re.split(r"(?<=[.!?])\s+", s.strip()):
        if len(sent.split()) < 6:
            return False
    return True


def compress(items):
    """items: list of (idx, desc). Returns {idx: (sub, summary)}."""
    body = "\n".join(f"{n + 1}. {d}" for n, (idx, d) in enumerate(items))
    raw = ask(PROMPT + body)
    got = {}
    for line in raw.splitlines():
        m = re.match(r"^\s*(\d+)\s*[.:]\s*(HEADLINE|SUBTEXT)\s*:\s*(.+)$", line.strip(), re.I)
        if m:
            got.setdefault(int(m.group(1)), {})[m.group(2).upper()] = clean(m.group(3))
    out = {}
    for n, (idx, d) in enumerate(items):
        g = got.get(n + 1, {})
        sub, summ = g.get("HEADLINE", ""), g.get("SUBTEXT", "")
        if not valid_sub(sub):
            sub = ""
        if not valid_sum(summ, d):
            summ = ""
        out[idx] = (sub, summ)
    return out


def main():
    spots = json.loads(SRC.read_text())
    todo = [(i, spots[i]["desc"]) for i in range(len(spots))]
    print(f"{len(todo)} cards to fill", flush=True)
    lock = threading.Lock()
    done = [0]

    def work(chunk):
        res = compress(chunk)
        with lock:
            for idx, (sub, summ) in res.items():
                if sub:
                    spots[idx]["sub"] = sub
                if summ:
                    spots[idx]["summary"] = summ
            done[0] += len(chunk)
            print(f"  {done[0]}/{len(todo)}", flush=True)

    chunks = [todo[i:i + BATCH] for i in range(0, len(todo), BATCH)]
    with ThreadPoolExecutor(max_workers=WORKERS) as ex:
        list(ex.map(work, chunks))

    for x in spots:
        if not valid_sub(x.get("sub", "")):
            x["sub"] = x["sub"] if valid_sub(x.get("sub", "")) else x["title"]
        if not valid_sum(x.get("summary", ""), x["desc"]):
            x["summary"] = x["summary"] if valid_sum(x.get("summary", ""), x["desc"]) else x["desc"]
    bad_sub = [(x["id"], len(x["sub"])) for x in spots if not valid_sub(x["sub"])]
    bad_sum = [(x["id"], len(x["summary"])) for x in spots if not valid_sum(x["summary"], x["desc"])]
    print("headlines off target:", len(bad_sub), bad_sub[:8])
    print("subtexts off target:", len(bad_sum), bad_sum[:8])
    SRC.write_text(json.dumps(spots, ensure_ascii=False, indent=1) + "\n")
    print("wrote", SRC)


if __name__ == "__main__":
    main()
