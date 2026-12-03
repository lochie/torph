---
"torph": patch
---

Letters keep the font's kerning and ligatures.

#### Fixed

- Letters animated one by one keep the spacing the font sets between pairs, so text like "AV" or "T." no longer looks loosely spaced next to static text.
- Ligatures and contextual alternates, like `fi` or a font's `->` arrow, form while text animates letter by letter.
- Text that stays put no longer shifts by a fraction of a pixel as a morph comes to rest.
