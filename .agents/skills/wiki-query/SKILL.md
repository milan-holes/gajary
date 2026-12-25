---
name: wiki-query
description: Answers questions about this project or the village of Gajary from the project wiki, with links to the pages used, and files lasting answers back into it. Use for "how does X work", "why did we", "what is real and what is guessed", "what is still missing". Don't use for adding new sources (wiki-ingest).
---

# Answer from the wiki

1. Read `wiki/index.md` (unless the session already shows it) or run `python3 scripts/wiki.py search <words>`; accents do not matter.
2. Read the matching pages and follow their links. Check the facts the answer rests on in the code or data when the page is
   listed as STALE by `python3 scripts/wiki.py check`, or when being wrong would be costly.
3. Answer with links to the pages. Keep measured, observed, estimated and guessed apart, as the pages do. If the wiki does not
   know, say so, then look in the code or the sources.
4. File the result back when it took real work and will be needed again: extend the right page, or add one. Correct any page
   that turned out to be wrong. Skip this for small look-ups.
5. If you wrote something: `python3 scripts/wiki.py stamp <pages>`, `python3 scripts/wiki.py log query "The question" "The short answer."`,
   `python3 scripts/wiki.py check`.
