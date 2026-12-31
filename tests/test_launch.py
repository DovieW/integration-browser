import runpy
from pathlib import Path
import tempfile
import unittest

SCRIPTS = Path(__file__).resolve().parents[1]


class BrowserTests(unittest.TestCase):
    def test_extensions_are_independent_and_urls_are_not_forced(self):
        command = runpy.run_path(str(SCRIPTS/"launch"))["command"]
        with tempfile.TemporaryDirectory() as directory:
            base = Path(directory)
            (base/"chrome").touch()
            (base/"profile").mkdir()
            links = base/"extensions"
            links.mkdir()
            self.assertFalse(any(x.startswith("--load-extension") for x in command(base,False)))
            for name in ["first","second"]:
                (base/name).mkdir()
                (base/name/"manifest.json").write_text("{}")
                (links/name).symlink_to(base/name)
            args = command(base,True)
            self.assertIn(f"--load-extension={base}/first,{base}/second",args)
            self.assertIn("--restore-last-session",args)
            self.assertFalse(any("https://" in x or "remote-debugging" in x for x in args))
            (links/"first").unlink()
            self.assertIn(f"--load-extension={base}/second",command(base,False))
