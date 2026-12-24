"""One OpenAI call for the hand-run writing scripts. Needs OPENAI_API_KEY in the environment."""
import json, os, urllib.request

def ask(prompt, instructions=None, as_json=False, timeout=300):
    body = {"model": "gpt-6.1-terra", "store": False, "reasoning": {"effort": "low"}, "input": prompt}
    if instructions: body["instructions"] = instructions
    if as_json: body["text"] = {"format": {"type": "json_object"}}
    req = urllib.request.Request("https://api.openai.com/v1/responses", json.dumps(body).encode(),
        {"Authorization": "Bearer " + os.environ["OPENAI_API_KEY"], "Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        reply = json.load(r)
    if reply.get("status") != "completed":
        raise RuntimeError(f"OpenAI status {reply.get('status')} {reply.get('error')}")
    text = "".join(c.get("text", "") for o in reply.get("output", []) if o.get("type") == "message"
                   for c in o.get("content", []) if c.get("type") == "output_text")
    return json.loads(text) if as_json else text
