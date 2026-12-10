"""Build the public Python reference from the installed PyPI wheel."""
from importlib.metadata import version
from pathlib import Path
import subprocess
import sys
import tempfile

templates = Path(__file__).resolve().parent
destination = templates.parents[1] / "frontend/public/docs/python/seiza.html"
release = version("seiza")
with tempfile.TemporaryDirectory() as output:
    subprocess.run([
        sys.executable, "-m", "pdoc", "--docformat", "markdown",
        "--no-search", "--no-show-source", "--footer-text", f"seiza {release}",
        "--template-directory", str(templates), "--output-directory", output, "seiza",
    ], check=True)
    html = (Path(output) / "seiza.html").read_text(encoding="utf-8")
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text("\n".join(line.rstrip() for line in html.splitlines()) + "\n", encoding="utf-8")
