#!/usr/bin/env python3
"""
Bookkeeping for the project wiki in wiki/ (rules: AGENTS.md). Standard library only.

  python3 scripts/wiki.py check              find broken links, orphans, stale pages, files no page covers
  python3 scripts/wiki.py index              rebuild wiki/index.md from the pages' frontmatter
  python3 scripts/wiki.py stamp PAGE...      page was checked against the files it tracks: store their hashes, set the date
  python3 scripts/wiki.py log KIND "TITLE" ["TEXT"]    append to wiki/log.md (KIND: ingest, query, lint, code, decision)
  python3 scripts/wiki.py search WORDS...    rank pages; accents and case do not matter
  python3 scripts/wiki.py hook               entry point for the hooks of Claude Code, Codex and Antigravity

A page lists the files it describes in `tracks`. When one of them changes, the page counts as stale until
somebody has checked it and run `stamp`. Set WIKI_HOOKS=off to silence the hooks.
"""
import datetime
import glob
import hashlib
import json
import os
import re
import sys
import tempfile
import unicodedata

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WIKI = os.path.join(ROOT, "wiki")
INDEX = os.path.join(WIKI, "index.md")
LOG = os.path.join(WIKI, "log.md")
HASHES = os.path.join(WIKI, ".tracked.json")
RAW = os.path.join(ROOT, "raw")

TYPES = [("overview", "Start here"), ("architecture", "How the game works"), ("data", "Map data"),
         ("place", "Places in Gajary"), ("guide", "How to"), ("source", "Sources")]
KINDS = ("ingest", "query", "lint", "code", "decision")
# Every one of these files should be tracked by at least one page
COVERED = ["src/**/*.ts", "src/*.ts", "scripts/*.py", "scripts/*.mjs", "raw/**/*"]
UNCOVERED_OK = {"raw/README.md"}
LINK = re.compile(r"(?<!!)\[[^\]]*\]\(([^)\s]+)\)")
ENTRY = re.compile(r"^## \[\d{4}-\d{2}-\d{2}\] (\w+) \| .+")


def rel(path):
    return os.path.relpath(path, ROOT).replace(os.sep, "/")


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def write(path, text):
    """Replace a file in one step, so that a second agent never reads half of it."""
    tmp = f"{path}.{os.getpid()}.tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(text)
    os.replace(tmp, path)


def value(raw):
    raw = raw.strip()
    if raw.startswith("[") and raw.endswith("]"):
        return [v.strip().strip("\"'") for v in raw[1:-1].split(",") if v.strip()]
    if len(raw) > 1 and raw[0] == raw[-1] and raw[0] in "\"'":
        return raw[1:-1]
    return raw


def pages():
    """{path in the repository: {title, type, summary, updated, tracks, body}}"""
    out = {}
    for path in sorted(glob.glob(os.path.join(WIKI, "**", "*.md"), recursive=True)):
        if path in (INDEX, LOG):
            continue
        text, meta = read(path), {}
        m = re.match(r"---\n(.*?)\n---\n", text, re.S)
        if m:
            for line in m.group(1).splitlines():
                k, sep, v = line.partition(":")
                if sep and not line.startswith((" ", "#")):
                    meta[k.strip()] = value(v)
        tracks = meta.get("tracks") or []
        meta["tracks"] = tracks if isinstance(tracks, list) else [tracks]
        meta["body"] = text[m.end():] if m else text
        out[rel(path)] = meta
    return out


def files(patterns):
    out = []
    for p in patterns:
        found = [f for f in glob.glob(os.path.join(ROOT, p), recursive=True) if os.path.isfile(f)]
        out += [rel(f) for f in sorted(found)] or [p]
    return list(dict.fromkeys(out))


def digest(path):
    try:
        with open(os.path.join(ROOT, path), "rb") as f:
            return hashlib.sha256(f.read()).hexdigest()[:16]
    except OSError:
        return None


def stored():
    try:
        return json.loads(read(HASHES))
    except (OSError, ValueError):
        return {}


def stale(all_pages):
    """[(page, file, what happened)] for tracked files that differ from the last stamp."""
    known, out = stored(), []
    for page, meta in all_pages.items():
        old, now = known.get(page, {}), files(meta["tracks"])
        for f in now:
            h = digest(f)
            if h is None:
                out.append((page, f, "is gone"))
            elif f not in old:
                out.append((page, f, "was never checked"))
            elif old[f] != h:
                out.append((page, f, "changed"))
        out += [(page, f, "is gone") for f in old if f not in now and digest(f) is None]
    return out


def uncovered(all_pages):
    tracked = {f for meta in all_pages.values() for f in files(meta["tracks"])}
    return [f for f in files(COVERED) if f not in tracked and f not in UNCOVERED_OK and "*" not in f]


def index_text(all_pages):
    lines = ["# Wiki index", "",
             "Made by `python3 scripts/wiki.py index` from the frontmatter of the pages; do not edit by hand.",
             "Rules: [AGENTS.md](../AGENTS.md). History: [log.md](log.md).", ""]
    for kind, heading in TYPES:
        group = [(p, m) for p, m in all_pages.items() if m.get("type") == kind]
        if not group:
            continue
        lines += [f"## {heading}", ""]
        lines += [f"- [{m.get('title', p)}]({p[len('wiki/'):]}): {m.get('summary', '')}" for p, m in group]
        lines.append("")
    return "\n".join(lines)


def problems(all_pages):
    """Mistakes in the wiki itself, as (page, text)."""
    out, linked = [], set()
    names = {k for k, _ in TYPES}
    everything = {p: m["body"] for p, m in all_pages.items()}
    if os.path.exists(LOG):
        everything[rel(LOG)] = read(LOG)
    for page, body in everything.items():
        body = re.sub(r"```.*?```|`[^`\n]*`", "", body, flags=re.S)
        for target in LINK.findall(body):
            if re.match(r"[a-z][a-z0-9+.-]*:|#", target):
                continue
            path = os.path.normpath(os.path.join(ROOT, os.path.dirname(page), target.split("#")[0]))
            if not os.path.exists(path):
                out.append((page, f"broken link: {target}"))
            elif rel(path) != page and page != rel(LOG):
                linked.add(rel(path))
    for page, meta in all_pages.items():
        missing = [k for k in ("title", "type", "summary", "updated") if not meta.get(k)]
        if missing:
            out.append((page, "frontmatter lacks " + ", ".join(missing)))
        elif meta["type"] not in names:
            out.append((page, f"unknown type {meta['type']} (use: {', '.join(k for k, _ in TYPES)})"))
        if page not in linked:
            out.append((page, "orphan: no other page links here"))
    if not os.path.exists(INDEX) or read(INDEX) != index_text(all_pages):
        out.append((rel(INDEX), "out of date: run `python3 scripts/wiki.py index`"))
    for line in read(LOG).splitlines() if os.path.exists(LOG) else []:
        m = ENTRY.match(line)
        if line.startswith("## ") and (not m or m.group(1) not in KINDS):
            out.append((rel(LOG), f"bad entry heading: {line}"))
    return out


def cmd_check(_):
    p = pages()
    bad, old, bare = problems(p), stale(p), uncovered(p)
    for page, text in bad:
        print(f"ERROR  {page}: {text}")
    for page, f, what in old:
        print(f"STALE  {page}: {f} {what}")
    for f in bare:
        print(f"BARE   {f}: no page tracks it")
    print(f"{len(p)} pages, {len(bad)} errors, {len(old)} stale, {len(bare)} files without a page")
    return 1 if bad or old or bare else 0


def cmd_index(_):
    write(INDEX, index_text(pages()))
    print("wrote wiki/index.md")
    return 0


def cmd_stamp(args):
    if not args:
        print("Name the pages you have checked, e.g. stamp wiki/overview.md", file=sys.stderr)
        return 2
    chosen = [rel(os.path.abspath(a)) for a in args]
    known = pages()
    unknown = [c for c in chosen if c not in known]
    if unknown:
        print("Not a wiki page: " + ", ".join(unknown), file=sys.stderr)
        return 2
    today = datetime.date.today().isoformat()
    for c in chosen:
        path = os.path.join(ROOT, c)
        text = read(path)
        write(path, re.sub(r"(?m)^updated:.*$", f"updated: {today}", text, count=1))
    table = {k: v for k, v in stored().items() if k in known}
    for c in chosen:
        hashes = {f: digest(f) for f in files(known[c]["tracks"])}
        table[c] = {f: h for f, h in hashes.items() if h}
    write(HASHES, json.dumps(table, indent=1, sort_keys=True, ensure_ascii=False) + "\n")
    write(INDEX, index_text(pages()))
    print("stamped " + ", ".join(chosen))
    return 0


def cmd_log(args):
    if len(args) < 2 or args[0] not in KINDS:
        print(f'Usage: log {"|".join(KINDS)} "title" ["text"]', file=sys.stderr)
        return 2
    title = " ".join(args[1].split())
    entry = f"\n## [{datetime.date.today().isoformat()}] {args[0]} | {title}\n"
    if len(args) > 2:
        entry += "\n" + "\n".join(args[2:]).strip() + "\n"
    with open(LOG, "a", encoding="utf-8") as f:
        f.write(entry)
    print("logged")
    return 0


def plain(text):
    return "".join(c for c in unicodedata.normalize("NFKD", text.lower()) if not unicodedata.combining(c))


def cmd_search(args):
    words = [w for a in args for w in plain(a).split()]
    hits = []
    for page, meta in pages().items():
        head, body = plain(f"{page} {meta.get('title', '')} {meta.get('summary', '')}"), plain(meta["body"])
        found = [w for w in words if w in head or w in body]
        if found:
            hits.append((len(found), sum(5 * head.count(w) + min(body.count(w), 10) for w in found), page, meta))
    if not hits:
        print("no page matches")
        return 1
    for _, _, page, meta in sorted(hits, key=lambda h: (-h[0], -h[1], h[2]))[:10]:
        print(f"{page}: {meta.get('summary', '')}")
        lines = [line.strip() for line in meta["body"].splitlines() if any(w in plain(line) for w in words)]
        for line in sorted(lines, key=lambda s: -sum(w in plain(s) for w in words))[:2]:
            print(f"    {line[:200]}")
    return 0


# ---------------------------------------------------------------- hooks
# Claude Code and Codex send the same field names and take the same answers. Antigravity uses camelCase.

def session_file(data):
    key = str(data.get("session_id") or data.get("conversationId") or "none") + ROOT
    folder = os.path.join(tempfile.gettempdir(), f"wiki-hook-{os.getuid() if hasattr(os, 'getuid') else 'user'}")
    os.makedirs(folder, mode=0o700, exist_ok=True)
    return os.path.join(folder, hashlib.sha256(key.encode()).hexdigest()[:24] + ".json")


def open_points():
    p = pages()
    return ([f"{page}: {f} {what}" for page, f, what in stale(p)] +
            [f"{f}: no page tracks it" for f in uncovered(p)] +
            [f"{page}: {text}" for page, text in problems(p)])


def on_session_start(data):
    state = session_file(data)
    points = open_points()
    if not os.path.exists(state):
        write(state, json.dumps(points))
    body = read(INDEX).split("\n## ", 1)
    entries = [line[3:] for line in read(LOG).splitlines() if ENTRY.match(line)][-5:]
    text = ("Project wiki (wiki/): read the pages that fit the task before exploring the code. Rules are in AGENTS.md.\n\n## "
            + body[-1].strip() + "\n\nLast log entries:\n" + "\n".join(f"- {e}" for e in entries))
    if points:
        text += f"\n\n{len(points)} open points in the wiki; `python3 scripts/wiki.py check` lists them."
    return text


def on_stop(data):
    """Ask once for wiki upkeep, and only for what went stale during this session."""
    if data.get("stop_hook_active") or data.get("continuationActive"):
        return None
    if data.get("terminationReason", "NO_TOOL_CALL") != "NO_TOOL_CALL" or data.get("fullyIdle") is False:
        return None
    if data.get("rootConversationId", data.get("conversationId")) != data.get("conversationId"):
        return None
    state, points = session_file(data), open_points()
    try:
        seen = json.loads(read(state))
    except (OSError, ValueError):
        seen = points
    new = [x for x in points if x not in seen]
    write(state, json.dumps(points))  # a solved point may come up again, an open one is not repeated
    if not new:
        return None
    more = f"\n- and {len(new) - 12} more" if len(new) > 12 else ""
    return ("Wiki upkeep (scripts/wiki.py). New since this session began:\n- " + "\n- ".join(new[:12]) + more +
            "\n\nFor changes you made: correct what the page now says wrong, run `python3 scripts/wiki.py stamp PAGE`, and add a "
            "log entry if the change is worth remembering. If nothing on the page is affected, only stamp it. If the work is not "
            "finished yet, or another agent or the user made the change, leave it and just say so.")


def on_pre_tool(data):
    """Sources in raw/ are never changed once they are there. New files may be added."""
    call = data.get("toolCall") or {}
    args = data.get("tool_input") or call.get("args") or {}
    if not isinstance(args, dict):
        return None
    paths = [args[k] for k in ("file_path", "notebook_path", "Path", "TargetFile") if isinstance(args.get(k), str)]
    if (data.get("tool_name") or "") == "apply_patch":
        patch = args.get("command") or args.get("input") or ""
        patch = patch if isinstance(patch, str) else "\n".join(map(str, patch))
        paths += re.findall(r"(?m)^\*\*\* (?:Add|Update|Delete) File: (.+?)\s*$", patch)
    base = data.get("cwd") or ROOT
    for p in paths:
        full = os.path.realpath(os.path.join(base, os.path.expanduser(p)))
        inside = full.startswith(os.path.realpath(RAW) + os.sep)
        if inside and os.path.exists(full) and os.path.basename(full) != "README.md":
            return (f"{rel(full)} is a raw source and stays as it is. Write what you learned into wiki/ instead; "
                    "add a newer version of the source as a new file.")
    return None


def cmd_hook(_):
    if os.environ.get("WIKI_HOOKS", "").lower() in ("off", "0", "false"):
        return 0
    try:
        data = json.load(sys.stdin)
        camel = "hookEventName" in data
        event = data.get("hookEventName") or data.get("hook_event_name")
        out = None
        if event == "SessionStart":
            text = on_session_start(data)
            out = ({"injectSteps": [{"systemMessage": {"systemMessage": text}}]} if camel else
                   {"hookSpecificOutput": {"hookEventName": event, "additionalContext": text}})
        elif event == "Stop":
            text = on_stop(data)
            if text:
                out = {"decision": "continue" if camel else "block", "reason": text}
            elif camel:
                out = {"decision": ""}
        elif event == "PreToolUse":
            text = on_pre_tool(data)
            if text:
                out = ({"decision": "deny", "reason": text} if camel else
                       {"hookSpecificOutput": {"hookEventName": event, "permissionDecision": "deny", "permissionDecisionReason": text}})
        if out is None and camel:
            out = {}
        if out is not None:
            print(json.dumps(out, ensure_ascii=False))
    except Exception as e:  # a broken wiki must never stop the work on the game
        print(f"wiki hook: {type(e).__name__}: {e}", file=sys.stderr)
    return 0


COMMANDS = {"check": cmd_check, "index": cmd_index, "stamp": cmd_stamp, "log": cmd_log, "search": cmd_search, "hook": cmd_hook}

if __name__ == "__main__":
    if len(sys.argv) < 2 or sys.argv[1] not in COMMANDS:
        print(__doc__.strip())
        sys.exit(0 if sys.argv[1:] in ([], ["-h"], ["--help"]) else 2)
    sys.exit(COMMANDS[sys.argv[1]](sys.argv[2:]))
