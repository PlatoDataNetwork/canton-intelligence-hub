/**
 * Ready-to-run code samples for the public API, one set per language.
 * Everything site-specific lives in API_SITE, so another network's site only changes that block.
 */
export const API_SITE = {
  base: "https://canton.w3ai.io/api/public/v2",
  keyEnv: "CANTON_API_KEY",
  keyPrefix: "csk_",
  file: "canton-signals",
  search: "wallet",
} as const;

export const LANGS = [
  ["curl", "cURL"],
  ["node", "Node.js"],
  ["python", "Python"],
  ["php", "PHP"],
  ["csharp", "C#"],
  ["go", "Go"],
] as const;
export type Lang = (typeof LANGS)[number][0];

export const SAMPLE_SECTIONS = [
  ["setup", "Set up", "Keep the key in an environment variable on your server, never in browser code. The health check needs no key."],
  ["export", "Download your export", "The same request the export page builds from your selection: datasets, format, page and limit."],
  ["projects", "Search the project registry", "Filter with q and category, page with page and limit. The response carries data, page, limit and total."],
  ["signal", "Read one signal", "Signal ids come from /signals or /signals/sync. An unknown id answers 404 with error.code not_found."],
  ["sync", "Keep a local copy in sync", "Page through /signals/sync with a cursor. Save next_cursor after each page and start the next run from it: edits to older rows come through too."],
  ["errors", "Handle errors and rate limits", "Every response reports the calls left this minute and today. A 429 carries Retry-After in seconds; other errors carry error.code and error.message."],
] as const;
export type SampleSection = (typeof SAMPLE_SECTIONS)[number][0];

/** Splits a site path such as /api/public/v2/export/data.json?silos=signals into its parts. */
export function parseRequest(path: string) {
  const rel = path.replace(/^.*\/api\/public\/v2/, "");
  const [pathname = "", query = ""] = rel.split("?");
  const params = [...new URLSearchParams(query).entries()];
  const ext = pathname.match(/\.(\w+)$/)?.[1] ?? "json";
  return { pathname, params, ext, rel: query ? `${pathname}?${query}` : pathname };
}

const DEFAULT_EXPORT = "/api/public/v2/export/data.json?silos=signals&page=1&limit=100";

export function codeSamples(lang: Lang, exportPath = DEFAULT_EXPORT): Record<SampleSection, string> {
  const { base, keyEnv, keyPrefix, file, search } = API_SITE;
  const req = parseRequest(exportPath);
  const out = `${file}.${req.ext}`;
  const q = (pairs: [string, string][], sep: string, fmt: (k: string, v: string) => string) => pairs.map(([k, v]) => fmt(k, v)).join(sep);

  if (lang === "curl") return {
    setup: `# Once per shell session
export ${keyEnv}="${keyPrefix}your_key"
BASE="${base}"

# Health check (no key needed)
curl -sS "$BASE/health"`,
    export: `curl -sS --fail-with-body "$BASE${req.rel}" \\
  -H "x-api-key: $${keyEnv}" \\
  -o ${out}`,
    projects: `curl -sS "$BASE/projects?q=${search}&page=1&limit=25" \\
  -H "x-api-key: $${keyEnv}"`,
    signal: `SIGNAL_ID="paste-an-id-from-signals-sync"
curl -sS "$BASE/signals/$SIGNAL_ID" \\
  -H "x-api-key: $${keyEnv}"`,
    sync: `# Needs jq. Writes one signal per line to signals.ndjson.
URL="$BASE/signals/sync?limit=500"
while true; do
  PAGE=$(curl -sS --fail-with-body "$URL" -H "x-api-key: $${keyEnv}") || exit 1
  echo "$PAGE" | jq -c '.data[]' >> signals.ndjson
  if [ "$(echo "$PAGE" | jq '.next_cursor != null')" = "true" ]; then
    echo "$PAGE" | jq -c '.next_cursor' > cursor.json   # resume point for the next run
  fi
  [ "$(echo "$PAGE" | jq -r '.has_more')" = "true" ] || break
  SINCE=$(jq -r '.since | @uri' cursor.json)
  AFTER=$(jq -r '.after | @uri' cursor.json)
  URL="$BASE/signals/sync?limit=500&since=$SINCE&after=$AFTER"
done`,
    errors: `# -i prints the status line and headers
curl -sS -i "$BASE/projects?limit=1" -H "x-api-key: $${keyEnv}"

# HTTP/2 200
# x-ratelimit-remaining-minute: 59
# x-ratelimit-remaining-day: 4999
#
# A 429 adds "retry-after: 60". Every error body looks like:
# {"error":{"code":"rate_limited_minute","message":"..."}}

# Let curl wait and retry on 429 and 5xx by itself:
curl -sS --retry 3 --retry-delay 60 "$BASE/projects?limit=1" -H "x-api-key: $${keyEnv}"`,
  };

  if (lang === "node") return {
    setup: `// Node.js 18 or newer: fetch is built in, nothing to install.
// Run with: ${keyEnv}=${keyPrefix}your_key node app.mjs
const BASE = "${base}";
const headers = { "x-api-key": process.env.${keyEnv} };

const health = await fetch(\`\${BASE}/health\`);
console.log(await health.json());`,
    export: `import { writeFile } from "node:fs/promises";

const url = \`\${BASE}${req.rel}\`;
const res = await fetch(url, { headers });
if (!res.ok) throw new Error(\`\${res.status} \${await res.text()}\`);
await writeFile("${out}", await res.text());`,
    projects: `const url = new URL(\`\${BASE}/projects\`);
url.search = new URLSearchParams({ q: "${search}", page: "1", limit: "25" }).toString();

const res = await fetch(url, { headers });
const { data, total } = await res.json();
for (const p of data) console.log(p.project_id, p.name);
console.log(\`\${data.length} of \${total}\`);`,
    signal: `const id = "paste-an-id-from-signals-sync";
const res = await fetch(\`\${BASE}/signals/\${encodeURIComponent(id)}\`, { headers });
if (res.status === 404) {
  console.log("No signal with that id");
} else {
  const { data } = await res.json();
  console.log(data.title, data.url, data.published_at);
}`,
    sync: `// loadCursor / saveCursor / saveRows are yours: a file, KV or database.
let cursor = await loadCursor(); // { since, after } from the last run, or null
let more = true;
while (more) {
  const url = new URL(\`\${BASE}/signals/sync\`);
  url.searchParams.set("limit", "500");
  if (cursor) {
    url.searchParams.set("since", cursor.since);
    url.searchParams.set("after", cursor.after);
  }
  const res = await fetch(url, { headers });
  if (!res.ok) throw new Error(\`\${res.status} \${await res.text()}\`);
  const page = await res.json(); // { data, has_more, next_cursor }
  await saveRows(page.data);
  if (page.next_cursor) await saveCursor((cursor = page.next_cursor));
  more = page.has_more;
}`,
    errors: `async function call(path, tries = 3) {
  for (let i = 0; i < tries; i++) {
    const res = await fetch(BASE + path, { headers });
    if (res.status === 429) {
      const wait = Number(res.headers.get("retry-after") ?? 60);
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue;
    }
    if (!res.ok) {
      const { error } = await res.json();
      throw new Error(\`\${res.status} \${error.code}: \${error.message}\`);
    }
    console.log("Calls left this minute:", res.headers.get("x-ratelimit-remaining-minute"));
    return res.json();
  }
  throw new Error("Still rate limited after retries");
}

const projects = await call("/projects?limit=5");`,
  };

  if (lang === "python") {
    const params = req.params.length ? `\n    params={\n${q(req.params, ",\n", (k, v) => `        "${k}": "${v}"`)},\n    },\n    ` : "";
    return {
      setup: `# pip install requests
import os
import requests

BASE = "${base}"
session = requests.Session()
session.headers["x-api-key"] = os.environ["${keyEnv}"]

print(requests.get(f"{BASE}/health", timeout=30).json())`,
      export: `r = session.get(f"{BASE}${req.pathname}",${params || " "}timeout=120${params ? ",\n" : ""})
r.raise_for_status()
with open("${out}", "wb") as f:
    f.write(r.content)`,
      projects: `r = session.get(f"{BASE}/projects", params={"q": "${search}", "page": 1, "limit": 25}, timeout=30)
r.raise_for_status()
body = r.json()
for p in body["data"]:
    print(p["project_id"], p["name"])
print(f'{len(body["data"])} of {body["total"]}')`,
      signal: `from urllib.parse import quote

signal_id = "paste-an-id-from-signals-sync"
r = session.get(f"{BASE}/signals/{quote(signal_id, safe='')}", timeout=30)
if r.status_code == 404:
    print("No signal with that id")
else:
    r.raise_for_status()
    s = r.json()["data"]
    print(s["title"], s["url"], s["published_at"])`,
      sync: `import json, pathlib

state = pathlib.Path("cursor.json")
cursor = json.loads(state.read_text()) if state.exists() else None

while True:
    params = {"limit": 500}
    if cursor:
        params.update(since=cursor["since"], after=cursor["after"])
    r = session.get(f"{BASE}/signals/sync", params=params, timeout=60)
    r.raise_for_status()
    page = r.json()  # {"data": [...], "has_more": bool, "next_cursor": {...} | None}
    save_rows(page["data"])  # yours: a file or database
    if page["next_cursor"]:
        cursor = page["next_cursor"]
        state.write_text(json.dumps(cursor))
    if not page["has_more"]:
        break`,
      errors: `import time

def call(path, params=None, tries=3):
    for _ in range(tries):
        r = session.get(f"{BASE}{path}", params=params, timeout=60)
        if r.status_code == 429:
            time.sleep(int(r.headers.get("retry-after", 60)))
            continue
        if not r.ok:
            err = r.json()["error"]
            raise RuntimeError(f'{r.status_code} {err["code"]}: {err["message"]}')
        print("Calls left this minute:", r.headers.get("x-ratelimit-remaining-minute"))
        return r.json()
    raise RuntimeError("Still rate limited after retries")

projects = call("/projects", {"limit": 5})`,
    };
  }

  if (lang === "php") {
    const query = req.params.length ? `'?' . http_build_query([\n${q(req.params, ",\n", (k, v) => `    '${k}' => '${v}'`)},\n])` : "''";
    return {
      setup: `<?php
// PHP 8 with the curl extension, nothing else to install.
const BASE = '${base}';

function api_get(string $path): array
{
    $headers = [];
    $ch = curl_init(BASE . $path);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 120,
        CURLOPT_HTTPHEADER => ['x-api-key: ' . getenv('${keyEnv}')],
        CURLOPT_HEADERFUNCTION => function ($ch, $line) use (&$headers) {
            $parts = explode(':', $line, 2);
            if (count($parts) === 2) $headers[strtolower(trim($parts[0]))] = trim($parts[1]);
            return strlen($line);
        },
    ]);
    $body = curl_exec($ch);
    if ($body === false) throw new RuntimeException(curl_error($ch));
    $status = curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    return ['status' => $status, 'headers' => $headers, 'body' => $body];
}

echo api_get('/health')['body'];`,
      export: `$res = api_get('${req.pathname}' . ${query});
if ($res['status'] !== 200) throw new RuntimeException($res['body']);
file_put_contents('${out}', $res['body']);`,
      projects: `$res = api_get('/projects?' . http_build_query(['q' => '${search}', 'page' => 1, 'limit' => 25]));
$body = json_decode($res['body'], true);
foreach ($body['data'] as $p) {
    echo $p['project_id'], ' ', $p['name'], PHP_EOL;
}
echo count($body['data']), ' of ', $body['total'], PHP_EOL;`,
      signal: `$id = 'paste-an-id-from-signals-sync';
$res = api_get('/signals/' . rawurlencode($id));
if ($res['status'] === 404) {
    echo "No signal with that id\\n";
} else {
    $s = json_decode($res['body'], true)['data'];
    echo $s['title'], ' ', $s['url'], PHP_EOL;
}`,
      sync: `$cursor = is_file('cursor.json') ? json_decode(file_get_contents('cursor.json'), true) : null;
do {
    $params = ['limit' => 500];
    if ($cursor) $params += ['since' => $cursor['since'], 'after' => $cursor['after']];
    $res = api_get('/signals/sync?' . http_build_query($params));
    if ($res['status'] !== 200) throw new RuntimeException($res['body']);
    $page = json_decode($res['body'], true); // data, has_more, next_cursor
    save_rows($page['data']); // yours: a file or database
    if ($page['next_cursor']) {
        $cursor = $page['next_cursor'];
        file_put_contents('cursor.json', json_encode($cursor));
    }
} while ($page['has_more']);`,
      errors: `function api_call(string $path, int $tries = 3): array
{
    for ($i = 0; $i < $tries; $i++) {
        $res = api_get($path);
        if ($res['status'] === 429) {
            sleep((int) ($res['headers']['retry-after'] ?? 60));
            continue;
        }
        $body = json_decode($res['body'], true);
        if ($res['status'] >= 400) {
            throw new RuntimeException("{$res['status']} {$body['error']['code']}: {$body['error']['message']}");
        }
        echo 'Calls left this minute: ', $res['headers']['x-ratelimit-remaining-minute'] ?? '?', PHP_EOL;
        return $body;
    }
    throw new RuntimeException('Still rate limited after retries');
}

$projects = api_call('/projects?limit=5');`,
    };
  }

  if (lang === "csharp") {
    const rel = req.rel.replace(/^\//, "");
    return {
      setup: `// .NET 6 or newer, nothing to install.
using System.Text.Json;

var http = new HttpClient { BaseAddress = new Uri("${base}/") };
http.DefaultRequestHeaders.Add("x-api-key", Environment.GetEnvironmentVariable("${keyEnv}"));

// Paths below have no leading slash, so they add to BaseAddress.
Console.WriteLine(await http.GetStringAsync("health"));`,
      export: `var bytes = await http.GetByteArrayAsync("${rel}");
await File.WriteAllBytesAsync("${out}", bytes);`,
      projects: `using var doc = JsonDocument.Parse(await http.GetStringAsync("projects?q=${search}&page=1&limit=25"));
var data = doc.RootElement.GetProperty("data");
foreach (var p in data.EnumerateArray())
    Console.WriteLine($"{p.GetProperty("project_id")} {p.GetProperty("name")}");
Console.WriteLine($"{data.GetArrayLength()} of {doc.RootElement.GetProperty("total")}");`,
      signal: `var id = "paste-an-id-from-signals-sync";
using var res = await http.GetAsync($"signals/{Uri.EscapeDataString(id)}");
if (res.StatusCode == System.Net.HttpStatusCode.NotFound)
{
    Console.WriteLine("No signal with that id");
}
else
{
    res.EnsureSuccessStatusCode();
    using var doc = JsonDocument.Parse(await res.Content.ReadAsStringAsync());
    var s = doc.RootElement.GetProperty("data");
    Console.WriteLine($"{s.GetProperty("title")} {s.GetProperty("url")}");
}`,
      sync: `string? since = null, after = null; // load these from your last run
bool more = true;
while (more)
{
    var path = "signals/sync?limit=500";
    if (since != null) path += $"&since={Uri.EscapeDataString(since)}&after={Uri.EscapeDataString(after!)}";
    using var doc = JsonDocument.Parse(await http.GetStringAsync(path));
    var root = doc.RootElement;
    SaveRows(root.GetProperty("data")); // yours: a file or database
    var next = root.GetProperty("next_cursor");
    if (next.ValueKind == JsonValueKind.Object)
    {
        since = next.GetProperty("since").GetString();
        after = next.GetProperty("after").GetString();
        // save since and after: the next run starts here
    }
    more = root.GetProperty("has_more").GetBoolean();
}`,
      errors: `async Task<JsonDocument> Call(string path, int tries = 3)
{
    for (var i = 0; i < tries; i++)
    {
        using var res = await http.GetAsync(path);
        var text = await res.Content.ReadAsStringAsync();
        if ((int)res.StatusCode == 429)
        {
            await Task.Delay(res.Headers.RetryAfter?.Delta ?? TimeSpan.FromSeconds(60));
            continue;
        }
        if (!res.IsSuccessStatusCode)
        {
            var err = JsonDocument.Parse(text).RootElement.GetProperty("error");
            throw new HttpRequestException($"{(int)res.StatusCode} {err.GetProperty("code")}: {err.GetProperty("message")}");
        }
        if (res.Headers.TryGetValues("x-ratelimit-remaining-minute", out var left))
            Console.WriteLine($"Calls left this minute: {left.First()}");
        return JsonDocument.Parse(text);
    }
    throw new HttpRequestException("Still rate limited after retries");
}

using var projects = await Call("projects?limit=5");`,
    };
  }

  // Go
  return {
    setup: `// Go 1.21 or newer, standard library only.
package main

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"time"
)

const base = "${base}"

func get(path string) (*http.Response, []byte, error) {
	req, err := http.NewRequest("GET", base+path, nil)
	if err != nil {
		return nil, nil, err
	}
	req.Header.Set("x-api-key", os.Getenv("${keyEnv}"))
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return nil, nil, err
	}
	defer res.Body.Close()
	body, err := io.ReadAll(res.Body)
	return res, body, err
}

func main() {
	_, body, err := get("/health")
	if err != nil {
		panic(err)
	}
	fmt.Println(string(body))
}`,
    export: `res, body, err := get("${req.rel}")
if err != nil {
	panic(err)
}
if res.StatusCode != 200 {
	panic(fmt.Sprintf("HTTP %d: %s", res.StatusCode, body))
}
if err := os.WriteFile("${out}", body, 0o644); err != nil {
	panic(err)
}`,
    projects: `q := url.Values{"q": {"${search}"}, "page": {"1"}, "limit": {"25"}}
_, body, err := get("/projects?" + q.Encode())
if err != nil {
	panic(err)
}
var page struct {
	Data []struct {
		ProjectID string \`json:"project_id"\`
		Name      string \`json:"name"\`
	} \`json:"data"\`
	Total int \`json:"total"\`
}
if err := json.Unmarshal(body, &page); err != nil {
	panic(err)
}
for _, p := range page.Data {
	fmt.Println(p.ProjectID, p.Name)
}
fmt.Printf("%d of %d\\n", len(page.Data), page.Total)`,
    signal: `id := "paste-an-id-from-signals-sync"
res, body, err := get("/signals/" + url.PathEscape(id))
if err != nil {
	panic(err)
}
if res.StatusCode == 404 {
	fmt.Println("No signal with that id")
	return
}
var s struct {
	Data struct {
		Title string \`json:"title"\`
		URL   string \`json:"url"\`
	} \`json:"data"\`
}
if err := json.Unmarshal(body, &s); err != nil {
	panic(err)
}
fmt.Println(s.Data.Title, s.Data.URL)`,
    sync: `type Cursor struct {
	Since string \`json:"since"\`
	After string \`json:"after"\`
}
var cursor *Cursor // load from your last run
for {
	q := url.Values{"limit": {"500"}}
	if cursor != nil {
		q.Set("since", cursor.Since)
		q.Set("after", cursor.After)
	}
	res, body, err := get("/signals/sync?" + q.Encode())
	if err != nil {
		panic(err)
	}
	if res.StatusCode != 200 {
		panic(fmt.Sprintf("HTTP %d: %s", res.StatusCode, body))
	}
	var page struct {
		Data       []json.RawMessage \`json:"data"\`
		HasMore    bool              \`json:"has_more"\`
		NextCursor *Cursor           \`json:"next_cursor"\`
	}
	if err := json.Unmarshal(body, &page); err != nil {
		panic(err)
	}
	saveRows(page.Data) // yours: a file or database
	if page.NextCursor != nil {
		cursor = page.NextCursor // save it: the next run starts here
	}
	if !page.HasMore {
		break
	}
}`,
    errors: `func call(path string, tries int) ([]byte, error) {
	for i := 0; i < tries; i++ {
		res, body, err := get(path)
		if err != nil {
			return nil, err
		}
		if res.StatusCode == 429 {
			wait, _ := strconv.Atoi(res.Header.Get("Retry-After"))
			if wait == 0 {
				wait = 60
			}
			time.Sleep(time.Duration(wait) * time.Second)
			continue
		}
		if res.StatusCode >= 400 {
			var e struct {
				Error struct{ Code, Message string } \`json:"error"\`
			}
			json.Unmarshal(body, &e)
			return nil, fmt.Errorf("%d %s: %s", res.StatusCode, e.Error.Code, e.Error.Message)
		}
		fmt.Println("Calls left this minute:", res.Header.Get("X-RateLimit-Remaining-Minute"))
		return body, nil
	}
	return nil, fmt.Errorf("still rate limited after retries")
}`,
  };
}
