#!/usr/bin/env python3
"""Write public/canton/data/card-copy.json {id: {blurb, tags[3]}} for Registry cards via Lovable AI.
Blurb fills exactly two card lines (~80-92 chars, ends with a period); tags follow the company's focus. Re-run after registry refresh."""
import json, os, sys, urllib.request, concurrent.futures as cf
REG="public/canton/data/registry.json"; OUT="public/canton/data/card-copy.json"; FOC="public/canton/data/focus.json"
reg=json.load(open(REG))["projects"]; foc=json.load(open(FOC))
done=json.load(open(OUT)) if os.path.exists(OUT) and "--all" not in sys.argv else {}
def blurb(p):
    d=" ".join(x.get("text","")[:400] for x in p.get("descriptions",[])[:2]); t=(p.get("tagline") or {}).get("text","")
    return f'{p["id"]} | {p["name"]} | focus={foc.get(p["id"])} | {t} | cats={p.get("categories")} utils={p.get("utilities")} | {d}'[:900]
SYS=("For each Canton Network ecosystem company write: blurb = one or two complete sentences, 80 to 92 characters total including spaces, "
     "ending with a period, plain factual, do not start with the company name; tags = exactly 3 short tags (1-2 words, Title Case) describing "
     "the company's focus area, not repeating the focus word itself. Reply ONLY JSON: {\"<id>\": {\"blurb\": \"...\", \"tags\": [\"..\",\"..\",\"..\"]}}")
def run(batch):
    body={"model":"google/gemini-3-flash-preview","messages":[{"role":"system","content":SYS},{"role":"user","content":"\n".join(blurb(p) for p in batch)}],"response_format":{"type":"json_object"}}
    req=urllib.request.Request("https://ai.gateway.lovable.dev/v1/chat/completions",json.dumps(body).encode(),{"Authorization":"Bearer "+os.environ["LOVABLE_API_KEY"],"Content-Type":"application/json"})
    try: return json.loads(json.load(urllib.request.urlopen(req,timeout=150))["choices"][0]["message"]["content"])
    except Exception as e: print("batch failed",e); return {}
ids={p["id"] for p in reg}
for _ in range(3):
    todo=[p for p in reg if p["id"] not in done]
    if not todo: break
    with cf.ThreadPoolExecutor(8) as ex:
        for res in ex.map(run,[todo[i:i+20] for i in range(0,len(todo),20)]):
            for k,v in res.items():
                b=str(v.get("blurb","")).strip(); tg=[str(t).strip() for t in v.get("tags",[])][:3]
                if k in ids and 60<=len(b)<=100 and len(tg)==3:
                    done[k]={"blurb":b if b.endswith(".") else b.rstrip(".")+".","tags":tg}
json.dump(dict(sorted(done.items())),open(OUT,"w"),indent=0)
print(len(done),"of",len(reg))
