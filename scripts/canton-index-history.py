"""Snapshot daily USD price history for Canton Index candidates into
public/canton/data/canton-index-history.json (paced for CoinGecko's free limit).
The live /api/public/canton-index endpoint adds today's prices on top."""
import json, re, time, urllib.request
src = open('src/research/canton-index.server.ts').read()
ids = re.findall(r'\{ id: "([^"]+)"', src)
out = {"generated": time.strftime('%Y-%m-%d'), "prices": {}}
for i in ids:
    for a in range(6):
        try:
            with urllib.request.urlopen(f"https://api.coingecko.com/api/v3/coins/{i}/market_chart?vs_currency=usd&days=180&interval=daily", timeout=30) as r:
                out["prices"][i] = [[t, p] for t, p in json.load(r)["prices"]]; break
        except Exception as e:
            print(i, 'retry', e); time.sleep(15 * (a + 1))
    print(i, len(out["prices"].get(i, []))); time.sleep(6)
json.dump(out, open('public/canton/data/canton-index-history.json', 'w'), separators=(',', ':'))
