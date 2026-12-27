"""Copies this project's Claude Code conversations into ai-chats/ as Markdown, word for word.
Run: python3 scripts/export_chats.py   (standard library only, safe to rerun)

Messages are copied, never rewritten. Tool calls are shown with their input; tool output is
replaced by its length. Personal links, emails and database addresses are replaced by a marker."""
import json, re, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LOGS = Path.home() / ".claude/projects" / re.sub(r"[^A-Za-z0-9]", "-", str(ROOT))
SECRETS = [
    (r"careers\.filesure\.in/a/[\w-]+/[\w-]+", "careers.filesure.in/[personal link removed]"),
    (r"postgres(?:ql)?://[^\s\"'`<>]+:[^\s\"'`<>]+@[^\s\"'`<>]+", "[database address removed]"),
    (r"[\w.+-]+@(?!example\.)[\w-]+(?:\.[\w-]+)*\.(?:ac\.in|com|in|org|edu)\b", "[email removed]"),
]

PRIVATE = ROOT / ".export-private"  # git-ignored: one extra word to remove per line
if PRIVATE.exists():
    SECRETS += [(re.escape(w) + r"[\w-]*", "[private text removed]") for w in PRIVATE.read_text().split()]


def clean(text):
    for pattern, marker in SECRETS:
        text = re.sub(pattern, marker, text)
    return text


def blocks(content):
    return [{"type": "text", "text": content}] if isinstance(content, str) else content


def speaker(entry, text, is_teammate):
    """Only messages Claude Code recorded as typed by a person are labelled "User"."""
    kind = (entry.get("origin") or {}).get("kind")
    start = text.lstrip()
    # a direct message to an idle teammate has no origin, only this wrapper naming the sender
    if kind == "human" or (is_teammate and not kind and start.startswith('<teammate-message teammate_id="user">')):
        return "User"
    if kind == "peer" or start.startswith(("<teammate-message", "<agent-message", "Another Claude session sent a message:")):
        return "Message from another agent"
    if is_teammate and not entry.get("isMeta") and not start.startswith("<"):
        return "Message from another agent"  # the instructions a helper was started with
    return "Text added by Claude Code"


def convert(log):
    is_teammate = log.parent.name == "subagents"
    out, mine, seen = [], [], set()
    for line in log.read_text(encoding="utf-8").splitlines():
        entry = json.loads(line)
        queued = entry.get("attachment") or {}
        if queued.get("type") == "queued_command":  # a message sent while the agent was busy
            entry = {**entry, **{k: queued.get(k) for k in ("origin", "isMeta")}, "type": "user",
                     "message": {"content": queued["prompt"]}}
        if entry.get("type") not in ("user", "assistant") or entry.get("uuid") in seen:
            continue
        seen.add(entry.get("uuid"))
        when = entry.get("timestamp", "")[:16].replace("T", " ")
        for b in blocks(entry["message"]["content"]):
            if b["type"] == "text" and b["text"].strip():
                who = "Claude" if entry["type"] == "assistant" else speaker(entry, b["text"], is_teammate)
                text = clean(b["text"])
                out.append(f"## {who} ({when} UTC)\n\n{text}\n")
                if who.startswith("User"):
                    mine.append(text)
            elif b["type"] == "tool_use":
                fence = "`" * 6
                out.append(f"**Tool call: {b['name']}**\n\n{fence}json\n{clean(json.dumps(b['input'], indent=2, ensure_ascii=False))}\n{fence}\n")
            elif b["type"] == "tool_result":
                out.append(f"_Tool output: {len(json.dumps(b.get('content', '')))} characters, not included._\n")
    return "\n".join(out), mine


def main():
    target = ROOT / "ai-chats"
    target.mkdir(exist_ok=True)
    logs = sorted(LOGS.glob("*.jsonl")) + sorted(LOGS.glob("*/subagents/agent-*.jsonl"))
    if not logs:
        sys.exit(f"No conversations found in {LOGS}")
    for log in logs:
        body, mine = convert(log)
        if not mine and log.parent.name != "subagents":
            continue
        meta = log.with_suffix(".meta.json")
        name = json.loads(meta.read_text()).get("name") if meta.exists() else None
        title = (f"teammate-{name}" if name else f"helper-{log.stem}") if log.parent.name == "subagents" else f"lead-{log.stem[:8]}"
        text = f"# {title}\n\nExported by scripts/export_chats.py from Claude Code's saved conversation.\n\n{body}"
        assert all(m in text for m in mine), f"a user message is missing from {title}"
        assert not any(re.search(p, text) for p, _ in SECRETS), f"a secret is left in {title}"
        (target / f"{title}.md").write_text(text, encoding="utf-8")
        print(f"{title}.md: {len(mine)} user messages, {len(text) // 1024} KB")


if __name__ == "__main__":
    main()
