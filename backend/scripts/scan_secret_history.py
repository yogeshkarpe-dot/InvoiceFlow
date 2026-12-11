"""Local, redacted secret audit; never emits matched values."""
import argparse
import io
import json
import re
import subprocess
import sys
from pathlib import Path

from dotenv import dotenv_values

root = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(root / "backend"))


def git(*args):
    return subprocess.run(["git", *args], cwd=root, capture_output=True, check=True).stdout


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output-dir", type=Path, default=root / "docs/qa/step9")
    args = parser.parse_args()
    from sqlalchemy.engine import make_url

    from app.core.config import get_settings

    settings = get_settings()
    key = settings.GEMINI_API_KEY.strip().encode()
    commits = git("log", "--all", "--format=%H", "--", "backend/.env.example").decode().splitlines()
    versions = []
    for commit in commits:
        content = git("show", f"{commit}:backend/.env.example")
        value = dotenv_values(stream=io.StringIO(content.decode())).get("GEMINI_API_KEY") or ""
        versions.append({"commit": commit, "current_key_present": bool(key) and key in content,
                         "non_placeholder_key": bool(value.strip()) and not any(
                             word in value.lower() for word in
                             ("your", "placeholder", "example", "replace", "change", "<", "mock"))})

    objects = {}
    for line in git("rev-list", "--objects", "--all").decode().splitlines():
        oid, _, name = line.partition(" ")
        if name and (Path(name).suffix.lower() in {
            ".py", ".ts", ".tsx", ".js", ".mjs", ".cjs", ".md", ".json", ".yml", ".yaml",
            ".toml", ".ini", ".txt", ".example", ".env", ".sql", ""}):
            objects[oid] = name
    batch = subprocess.run(
        ["git", "cat-file", "--batch"], input=("\n".join(objects) + "\n").encode(),
        cwd=root, capture_output=True, check=True).stdout
    cursor = 0
    matches = []
    for oid, name in objects.items():
        end = batch.index(b"\n", cursor)
        header = batch[cursor:end].split()
        size = int(header[2])
        content = batch[end + 1:end + 1 + size]
        if header[1] == b"blob" and key and key in content:
            matches.append({"path": name, "blob": oid})
        cursor = end + size + 2

    candidates = {
        "GEMINI_API_KEY": settings.GEMINI_API_KEY,
        "AUTH_SECRET": settings.AUTH_SECRET,
        "PROXY_SHARED_SECRET": settings.PROXY_SHARED_SECRET,
        "SMTP_PASSWORD": settings.SMTP_PASSWORD,
        "database_password": make_url(settings.DATABASE_URL).password or "",
    }
    known = {name: value.encode() for name, value in candidates.items()
             if len(value) >= 12 and not any(word in value.lower() for word in
                 ("dev-only", "replace", "placeholder", "your_", "synthetic"))}
    patterns = {
        "Google_API_key_format": re.compile(rb"AIza[0-9A-Za-z_-]{35}"),
        "AWS_access_key_format": re.compile(rb"AKIA[A-Z0-9]{16}"),
        "private_key_marker": re.compile(rb"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----"),
    }
    worktree_matches = []
    files = git("ls-files", "--cached", "--others", "--exclude-standard").decode().splitlines()
    for name in files:
        file = root / name
        if not file.is_file():
            continue
        content = file.read_bytes()
        for label, secret in known.items():
            if secret in content:
                worktree_matches.append({"path": name, "rule": "configured_" + label})
        for label, pattern in patterns.items():
            if pattern.search(content):
                worktree_matches.append({"path": name, "rule": label})

    report = {
        "revision": git("rev-parse", "HEAD").decode().strip(),
        "current_key_loaded": bool(key),
        "history_scope": "All locally reachable refs, unique text/config blobs",
        "template_versions": versions, "text_objects_scanned": len(objects),
        "known_current_key_history_matches": matches,
        "worktree_files_scanned": len(files), "worktree_secret_matches": worktree_matches,
        "tracked_environment_files": [name for name in git("ls-files").decode().splitlines()
                                      if Path(name).name == ".env"],
        "key_ignored": subprocess.run(["git", "check-ignore", "-q", "backend/.env"],
                                       cwd=root).returncode == 0,
    }
    out = args.output_dir
    out.mkdir(parents=True, exist_ok=True)
    (out / "secret-history-scan.json").write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps({
        "history_text_objects": len(objects), "known_key_history_matches": len(matches),
        "template_versions": len(versions), "secret_env_ignored": report["key_ignored"],
        "worktree_secret_matches": len(worktree_matches),
    }))
    if (matches or worktree_matches or report["tracked_environment_files"]
            or any(version["non_placeholder_key"] for version in versions)):
        raise SystemExit(1)


if __name__ == "__main__":
    main()
