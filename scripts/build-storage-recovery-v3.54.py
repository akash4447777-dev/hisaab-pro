#!/usr/bin/env python3
"""Build v3.54 from immutable v3.53 with local IndexedDB recovery fallback."""
from pathlib import Path
import argparse
import hashlib
import re

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / "Hisaab-Pro-v3.53.html"
PATCH = ROOT / "scripts" / "storage-recovery-v3.54.patch"
ARCHIVE = ROOT / "Hisaab-Pro-v3.54.html"
CANONICAL = ROOT / "hisaab_v3.html"
BASE_SHA = "a6fbd517992fcf4186b29c8b5e13c722247809c189230b28e4deaf062903334f"


def apply_unified_patch(source: str, patch: str) -> str:
    """Apply the checked-in unified diff with exact context and no fuzz."""
    source_lines = source.splitlines(keepends=True)
    patch_lines = patch.splitlines(keepends=True)
    output = []
    cursor = 0
    index = 0
    while index < len(patch_lines):
        line = patch_lines[index]
        if line.startswith("--- ") or line.startswith("+++ "):
            index += 1
            continue
        if not line.startswith("@@ "):
            raise ValueError(f"unexpected patch line: {line[:120]!r}")
        match = re.match(r"@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@", line)
        if not match:
            raise ValueError(f"invalid hunk header: {line!r}")
        old_start = int(match.group(1))
        old_count = int(match.group(2) or 1)
        new_count = int(match.group(4) or 1)
        target = old_start - 1
        if target < cursor:
            raise ValueError("overlapping / out-of-order patch hunk")
        output.extend(source_lines[cursor:target])
        cursor = target
        consumed = produced = 0
        index += 1
        while index < len(patch_lines) and not patch_lines[index].startswith("@@ "):
            change = patch_lines[index]
            if change.startswith(" "):
                expected = change[1:]
                if cursor >= len(source_lines) or source_lines[cursor] != expected:
                    raise ValueError(f"patch context mismatch at source line {cursor + 1}")
                output.append(source_lines[cursor])
                cursor += 1
                consumed += 1
                produced += 1
            elif change.startswith("-"):
                expected = change[1:]
                if cursor >= len(source_lines) or source_lines[cursor] != expected:
                    raise ValueError(f"patch removal mismatch at source line {cursor + 1}")
                cursor += 1
                consumed += 1
            elif change.startswith("+"):
                output.append(change[1:])
                produced += 1
            elif change.startswith("\\"):
                # The usual "No newline at end of file" marker is metadata.
                pass
            else:
                raise ValueError(f"invalid hunk line: {change[:120]!r}")
            index += 1
        if consumed != old_count or produced != new_count:
            raise ValueError(f"hunk size mismatch: expected -{old_count}/+{new_count}, got -{consumed}/+{produced}")
    output.extend(source_lines[cursor:])
    return "".join(output)


def build() -> bytes:
    source = BASE.read_bytes()
    actual = hashlib.sha256(source).hexdigest()
    assert actual == BASE_SHA, f"immutable v3.53 base changed: {actual}"
    generated = apply_unified_patch(source.decode("utf-8"), PATCH.read_text(encoding="utf-8"))
    assert generated.count('const APP_VERSION = "3.54";') == 1
    assert "saveWithRecovery(silent, options)" in generated
    assert "localCaptureAttempted" in generated
    assert "Recovery.captureAsync(snapshot, \"Local restore/delete se pehle\", scope, true)" in generated
    return generated.encode("utf-8")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="verify archive and canonical match reproducible output")
    parser.add_argument("--check-archive", action="store_true", help="verify the immutable v3.54 archive after a newer canonical release exists")
    args = parser.parse_args()
    generated = build()
    if args.check or args.check_archive:
        assert ARCHIVE.exists() and ARCHIVE.read_bytes() == generated, "v3.54 archive differs from reproducible build"
        if args.check:
            assert CANONICAL.read_bytes() == generated, "canonical app differs from reproducible v3.54 build"
            print("v3.54 archive and canonical app match the immutable v3.53 base + checked patch")
        else:
            print("v3.54 archive matches the immutable v3.53 base + checked patch")
        return
    ARCHIVE.write_bytes(generated)
    CANONICAL.write_bytes(generated)
    print(f"Built {ARCHIVE.name} and {CANONICAL.name} ({len(generated)} bytes)")


if __name__ == "__main__":
    main()
