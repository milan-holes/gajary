---
title: "Source: dialect of Záhorie"
type: source
summary: "Word lists behind Záhoráčtina: which were read, which words they confirm, what is only derived, and what could not be read."
updated: 2026-12-30
tracks: [src/zahoractina.ts]
---

# Source: dialect of Záhorie

`src/zahoractina.ts` turns the Slovak texts into the dialect with pairs of words, a few phrases and sound rules. There is no official spelling, and **no native speaker has read it**.

| Source | Read | Used for |
|---|---|---|
| [Glossary of Malacky, Malacké pohľady](https://malackepohlady.sk/?page_id=10117) | 2026-12-27 | dojde, ít, rači, kerý, nekerý, není, pondzelí, furt, enem, tady, fčil |
| [Pernek, language and glossary](https://www.pernek.sk/obec/zakladne-informacie/historia-1/jazyk-a-zahoracky-slovnik/) | 2026-12-27 | biu, išeu, povidaua, vyprávjat, čovjek: hard `l` written `u`, soft `dz` |
| Gajarské noviny, texts of the wedding and the carnival ([website](municipality-website.md)) | 2026-12-25 | How Gajary itself writes it |

Malacky and Pernek are neighbours, not Gajary. Where they differ, the game follows Malacky for words and Pernek for sounds. **Most pairs are not in either list:** they are formed by the same sound changes and are estimated.
A dictionary by Palkovič exists only in library catalogues. A blog, pastekar.blogspot.com, could not be read.

`tests/unit/dialect.test.ts` finds every word of the game that sounds different and has no pair, also at the start of a sentence. It cannot tell whether a pair is right.
