---
"torph": patch
---

Letters keep the font's kerning and ligatures.

#### Fixed

- Letters animated one by one keep the spacing the font sets between pairs, so text like "AV" or "T." no longer looks loosely spaced next to static text.
- Ligatures and contextual alternates, like `fi` or a font's `->` arrow, form while text animates letter by letter.
- Text no longer shifts slightly as a morph settles after a comma or other kerned punctuation.
