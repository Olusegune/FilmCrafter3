"""Keep the shared set code the same in FilmCrafter and PulseFrame.

  python scripts/setkit_sync.py                      write this copy's fingerprint (after a change)
  python scripts/setkit_sync.py <other repository>   the same, then copy the folder there
  python scripts/setkit_sync.py <other repository> --check   only say whether the two are the same
"""
import hashlib
import re
import sys
from pathlib import Path

ENGINES = ("filmcrafter_engine", "pulseframe_analysis")


def folder(repo: Path) -> Path:
    for name in ENGINES:
        if (repo / "analysis" / name).is_dir():
            return repo / "analysis" / name / "setkit"
    raise SystemExit(f"{repo} is neither FilmCrafter nor PulseFrame.")


def fingerprint(kit: Path) -> str:
    """Of every file but the one that holds it, whatever the line endings."""
    h = hashlib.sha256()
    for f in sorted(kit.glob("*.py")):
        if f.name != "__init__.py":
            h.update(f.name.encode() + b"\0" + f.read_bytes().replace(b"\r\n", b"\n") + b"\0")
    return h.hexdigest()[:16]


def stamp(kit: Path) -> None:
    init = kit / "__init__.py"
    init.write_text(re.sub(r'FINGERPRINT = "[^"]*"', f'FINGERPRINT = "{fingerprint(kit)}"', init.read_text(encoding="utf-8")), encoding="utf-8", newline="\n")


def main(argv: list[str]) -> int:
    here = folder(Path(__file__).resolve().parent.parent)
    others = [a for a in argv if not a.startswith("--")]
    if "--check" in argv:
        same = fingerprint(here) == fingerprint(folder(Path(others[0])))
        print("The two copies are the same." if same else "The two copies differ.")
        return 0 if same else 1
    stamp(here)
    if others:
        there = folder(Path(others[0]))
        there.mkdir(exist_ok=True)
        names = {f.name for f in here.glob("*.py")}
        extra = sorted(f.name for f in there.glob("*.py") if f.name not in names)
        if extra:
            raise SystemExit(f"{there} has files this copy does not: {', '.join(extra)}. Move or remove them first.")
        for f in here.glob("*.py"):
            (there / f.name).write_bytes(f.read_bytes().replace(b"\r\n", b"\n"))
        print(f"Copied to {there}")
    print(f"Fingerprint {fingerprint(here)}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
