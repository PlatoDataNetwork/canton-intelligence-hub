"""python3 -m unittest scripts/test_developers_match.py"""
import os, sys, unittest
sys.path.insert(0, os.path.dirname(__file__))
from developers_match import match_accounts

EXISTING = [
    {'id': 'a1', 'name': 'Jane Doe', 'aka': ['jdoe'], 'commits': 50, 'repos': [['org/one', 50]]},
    {'id': 'b2', 'name': 'octocat', 'aka': [], 'commits': 10, 'repos': [['org/two', 10]]},
    {'id': 'c3', 'name': 'Sam Lee', 'aka': [], 'commits': 5, 'repos': [['org/three', 5]]},
]


def acct(login, name=None, repos=(), contributions=0):
    return {'github_login': login, 'name': name, 'repos': list(repos), 'contributions': contributions}


class MatchTest(unittest.TestCase):
    def test_login_equals_name_or_aka_case_insensitive(self):
        enrich, matched, new = match_accounts(EXISTING, [acct('OctoCat'), acct('JDOE')])
        self.assertEqual(matched, {'octocat': 'b2', 'jdoe': 'a1'})
        self.assertEqual(new, [])
        self.assertEqual(enrich['b2']['github_login'], 'OctoCat')

    def test_display_name_needs_a_shared_repo(self):
        enrich, matched, new = match_accounts(EXISTING, [acct('slee', 'Sam Lee', ['ORG/three']), acct('other-sam', 'Sam Lee', ['org/elsewhere'])])
        self.assertEqual(matched, {'slee': 'c3'})
        self.assertEqual([a['github_login'] for a in new], ['other-sam'])

    def test_no_duplicates_and_login_match_wins(self):
        accounts = [acct('jane-d', 'Jane Doe', ['org/one'], 900), acct('jdoe', None, [], 1)]
        enrich, matched, new = match_accounts(EXISTING, accounts)
        self.assertEqual(set(matched), {'jane-d', 'jdoe'})
        self.assertEqual(new, [])
        self.assertEqual(enrich['a1']['github_login'], 'jdoe')

    def test_unmatched_accounts_are_new(self):
        _, matched, new = match_accounts(EXISTING, [acct('newbie', 'New Person', ['org/one'])])
        self.assertEqual(matched, {})
        self.assertEqual(len(new), 1)


if __name__ == '__main__':
    unittest.main()
