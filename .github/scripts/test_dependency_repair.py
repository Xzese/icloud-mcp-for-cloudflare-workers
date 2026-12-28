import unittest
from unittest.mock import Mock
from dependency_repair import diagnostics, make_patch


class DependencyRepair(unittest.TestCase):
    def setUp(self):
        self.api = Mock(repo="owner/repo")
        self.event = {"repository": {"private": False}, "pull_request": {
            "number": 42, "state": "open", "draft": False,
            "user": {"login": "dependabot[bot]"}, "base": {"ref": "main"},
            "head": {"repo": {"full_name": self.api.repo}, "ref": "dependabot/npm_and_yarn/tool-2"}}}
        self.files = [{"filename": "package.json", "status": "modified"}]
        self.jobs = [{"id": 1, "name": "Sites Worker", "conclusion": "failure"}]
        self.api.pages.side_effect = lambda path, *args: self.files if path.startswith("pulls/") else self.jobs
        self.api.command.return_value = "irrelevant\nMiniflareCoreError [ERR_VALIDATION]: Unexpected options"

    def test_matching_error(self):
        self.assertEqual(diagnostics(self.api, self.event, 7),
                         "MiniflareCoreError [ERR_VALIDATION]: Unexpected options")
        self.api.command.return_value = "Error: read ECONNRESET"
        self.assertEqual(diagnostics(self.api, self.event, 7), "")

    def test_private_fork_and_non_manifest_changes_are_ignored(self):
        self.event["repository"]["private"] = True
        self.assertFalse(diagnostics(self.api, self.event, 7))
        self.event["repository"]["private"] = False
        self.event["pull_request"]["head"]["repo"]["full_name"] = "fork/repo"
        self.assertFalse(diagnostics(self.api, self.event, 7))
        self.event["pull_request"]["head"]["repo"]["full_name"] = self.api.repo
        self.files.append({"filename": "vite.config.ts", "status": "modified"})
        self.assertFalse(diagnostics(self.api, self.event, 7))
        self.api.command.assert_not_called()

    def test_patch_is_one_unique_adapter_edit(self):
        sources = {"vite.config.ts": "old option\nold path\n"}
        edit = {"file": "vite.config.ts", "before": "old option", "after": "new option"}
        self.assertIn("-old option\n+new option", make_patch(edit, sources))
        for changes in [{"file": "tests/a.ts"}, {"file": ".github/workflows/ci.yml"},
                        {"before": "old"}, {"before": "absent"}, {"after": "old option"},
                        {"after": ""}, {"after": "x" * 1601}]:
            with self.assertRaises(ValueError):
                make_patch({**edit, **changes}, sources)
