"""Editorial validation for the twenty-document research batch."""
import importlib.util
import json
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("publish_research", HERE / "publish-research.py")
if spec is None or spec.loader is None:
    raise RuntimeError("Research publisher could not be loaded")
publisher = importlib.util.module_from_spec(spec)
spec.loader.exec_module(publisher)


class EditorialRules(unittest.TestCase):
    def test_twenty_new_documents(self):
        catalog = json.loads((HERE.parent / "public/canton/research/library-2026.json").read_text())
        self.assertEqual(len(catalog), 20)
        self.assertEqual(len({a["id"] for a in catalog}), 20)

    def test_each_document_has_one_thousand_narrative_words(self):
        # Count the underlying editorial text, not rendered markup or footer copy.
        articles = json.loads((HERE.parent / "public/canton/research/editorial-2026.json").read_text())
        for article in articles:
            with self.subTest(article=article["id"]):
                self.assertEqual(publisher.word_count(article["sections"]), 1000)


if __name__ == "__main__":
    unittest.main()