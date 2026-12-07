#!/usr/bin/env python3
"""Env precedence for scripts/import-catalogue.py. Temp files and dummy values only."""

import importlib.util
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("import_catalogue", ROOT / "import-catalogue.py")
import_catalogue = importlib.util.module_from_spec(spec)
spec.loader.exec_module(import_catalogue)

NAME = "SAMPLE_CATALOGUE_FLAG"


class EnvPrecedenceTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        root = Path(self.tmp.name)
        self.root_env = root / ".env"
        self.api_env = root / "api.env"
        self.files = (self.root_env, self.api_env)

    def tearDown(self):
        self.tmp.cleanup()

    def resolve(self, process: str | None) -> str:
        env = {key: value for key, value in os.environ.items() if key not in {NAME, "REONIX_USER_AGENT"}}
        if process is not None:
            env[NAME] = process
        with patch.dict(os.environ, env, clear=True), patch.object(import_catalogue, "ENV_FILES", self.files):
            return import_catalogue.env_value(NAME)

    def test_process_env_wins_over_files(self):
        self.root_env.write_text(f'{NAME}=from-root\n', encoding="utf-8")
        self.api_env.write_text(f'{NAME}=from-api\n', encoding="utf-8")
        self.assertEqual(self.resolve("from-process"), "from-process")

    def test_later_empty_does_not_clobber_earlier_value(self):
        self.root_env.write_text(f'{NAME}="from-root"\n', encoding="utf-8")
        self.api_env.write_text(f"{NAME}=\n", encoding="utf-8")
        self.assertEqual(self.resolve(None), "from-root")

    def test_later_non_empty_fills_an_empty_earlier_value(self):
        self.root_env.write_text(f"{NAME}=\n", encoding="utf-8")
        self.api_env.write_text(f"{NAME}=from-api\n", encoding="utf-8")
        self.assertEqual(self.resolve(""), "from-api")

    def test_later_non_empty_replaces_an_earlier_non_empty_value(self):
        self.root_env.write_text(f"{NAME}=from-root\n", encoding="utf-8")
        self.api_env.write_text(f"{NAME}=from-api\n", encoding="utf-8")
        self.assertEqual(self.resolve(None), "from-api")

    def test_missing_files_stay_empty(self):
        self.assertEqual(self.resolve(None), "")

    def test_user_agent_uses_the_same_rule_and_defaults(self):
        captured = []

        class FakeResponse:
            def __enter__(self):
                return self

            def __exit__(self, *args):
                return False

            def read(self):
                return b"{}"

        def fake_urlopen(req, timeout=90):
            captured.append(req)
            return FakeResponse()

        self.root_env.write_text("REONIX_USER_AGENT=\n", encoding="utf-8")
        self.api_env.write_text("REONIX_USER_AGENT=DeskAgent/2\n", encoding="utf-8")
        env = {key: value for key, value in os.environ.items() if key != "REONIX_USER_AGENT"}
        with patch.dict(os.environ, env, clear=True), patch.object(import_catalogue, "ENV_FILES", self.files), patch.object(
            import_catalogue.urllib.request, "urlopen", fake_urlopen
        ):
            self.assertEqual(import_catalogue.reonix_user_agent(), "DeskAgent/2")
            import_catalogue.request("POST", "https://example.invalid/import", "key", {})
        self.assertEqual(captured[0].get_header("User-agent"), "DeskAgent/2")

        with patch.dict(os.environ, env, clear=True), patch.object(import_catalogue, "ENV_FILES", ()):
            self.assertEqual(import_catalogue.reonix_user_agent(), "StartKey/1.0")


if __name__ == "__main__":
    unittest.main()
