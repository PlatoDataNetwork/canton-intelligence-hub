"""Build compact shared website counts from the refreshed source snapshots."""
import json
from pathlib import Path

data = Path(__file__).resolve().parent.parent / "public/canton/data"
registry = json.loads((data / "registry.json").read_text())
developers = json.loads((data / "developers-summary.json").read_text())
stats = {
    "generated": developers["generated"],
    "projects": len(registry["projects"]),
    "repositories": developers["tracked_repos"],
    "developers": developers["developers"],
    "analysedRepositories": developers["repos"],
}
(data / "site-stats.json").write_text(json.dumps(stats, separators=(",", ":")))
print(stats)