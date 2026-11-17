#!/usr/bin/env python3
"""Assign each registry project a one-word industry focus (e.g. Lending) via Lovable AI.
Writes public/canton/data/focus.json {id: word}. Re-run after registry refresh; existing ids are kept."""
import json, os, sys, urllib.request, concurrent.futures as cf
REG = "public/canton/data/registry.json"; OUT = "public/canton/data/focus.json"
reg = json.load(open(REG))["projects"]
done = json.load(open(OUT)) if os.path.exists(OUT) and "--all" not in sys.argv else {}
todo = [p for p in reg if p["id"] not in done]
def blurb(p):
    d = " ".join(x.get("text", "")[:400] for x in p.get("descriptions", [])[:2])
    t = (p.get("tagline") or {}).get("text", "")
    return f'{p["id"]} | {p["name"]} | {t} | cats={p.get("categories")} utils={p.get("utilities")} | {d}'[:900]
SYS = ("You label companies in the Canton Network ecosystem with ONE word naming the industry segment they focus on. "
       "Be specific, e.g. Lending, Custody, Exchange, Stablecoin, Payments, Wallet, Validator, Tokenization, Bridge, Compliance, "
       "Analytics, Security, Infrastructure, Consulting, Trading, Settlement, Treasury, Identity, Oracle, Staking, Insurance, Banking, Research, Media, Gaming. "
       "Reuse the same word for similar companies. Each word must be a single capitalized word, no spaces. "
       'Reply ONLY JSON: {"<id>": "<Word>", ...}')
def run(batch):
    body = {"model": "google/gemini-3.8-flash", "messages": [{"role": "system", "content": SYS},
            {"role": "user", "content": "\n".join(blurb(p) for p in batch)}], "response_format": {"type": "json_object"}}
    req = urllib.request.Request("https://ai.gateway.lovable.dev/v1/chat/completions", json.dumps(body).encode(),
        {"Authorization": "Bearer " + os.environ["LOVABLE_API_KEY"], "Content-Type": "application/json"})
    r = json.load(urllib.request.urlopen(req, timeout=120))
    return json.loads(r["choices"][0]["message"]["content"])
batches = [todo[i:i+25] for i in range(0, len(todo), 25)]
with cf.ThreadPoolExecutor(6) as ex:
    for res in ex.map(run, batches):
        for k, v in res.items():
            if k in {p["id"] for p in reg}: done[k] = str(v).split()[0].strip(".,").capitalize()
json.dump(dict(sorted(done.items())), open(OUT, "w"), indent=0)
print(len(done), "of", len(reg))
