"""Build compact shared website counts from the refreshed source snapshots."""
import json
from pathlib import Path

data = Path(__file__).resolve().parent.parent / "public/canton/data"
registry = json.loads((data / "registry.json").read_text())
developers = json.loads((data / "developers-summary.json").read_text())
github = json.loads((data / "github.json").read_text())
stats = {
    "generated": developers["generated"],
    "projects": len(registry["projects"]),
    "repositories": developers["tracked_repos"],
    # The Developers page's own count: people with Canton work or from a Registry company. The directory also holds
    # accounts merely seen in the feed; adding those would inflate the public figure about fivefold.
    "developers": developers["canton_developers"],
    "analysedRepositories": sum(1 for r in github["repos"] if r.get("analysis")),
}
(data / "site-stats.json").write_text(json.dumps(stats, separators=(",", ":")))
print(stats)

import runpy  # noqa: E402  the Analyst page's company list follows the same snapshots
runpy.run_path(str(Path(__file__).resolve().parent / "analyst-cards.py"), run_name="__main__")
