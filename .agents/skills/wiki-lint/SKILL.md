---
name: wiki-lint
description: Health check of the project wiki. Finds and repairs broken links, orphans, stale pages, contradictions, gaps and files no page covers. Use when the user asks to lint, clean up or check the wiki, or after large code changes. Don't use for linting source code.
---

# Check the wiki

1. Run `python3 scripts/wiki.py check`.
   - `ERROR`: repair it (broken link, orphan, frontmatter, index).
   - `STALE`: read the page and the file named, correct the page, then `stamp` it. Never stamp unread pages to silence the list.
   - `BARE`: a file no page tracks. Add it to the page it belongs to and describe it there, or write a page.
2. Read what the script cannot judge, starting with the overview pages:
   - claims that contradict each other, or that a newer source has overtaken;
   - "missing" things in `wiki/open-gaps.md` that exist by now, and the other way round;
   - subjects mentioned on several pages that have no page; pages that should link to each other and do not;
   - guesses written as facts.
3. Repair what is clear. Collect what needs the user's knowledge as questions.
4. `python3 scripts/wiki.py log lint "Health check" "What was repaired, what is open."` and `check` again.
5. Report: repaired, open questions, and one or two sources worth adding next.
