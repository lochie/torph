---
"torph": minor
---

Letters move together in a flock.

#### New

- `flock()` staggers takeoffs, steers around nearby letters and lets resting ones spring back.
- Flock varies its routes on replay and accepts a fixed `seed`.
- Plugins can coordinate moves with `plan()` using Torph's existing measurements.
- Plugins can move adjacent segments independently with `joinRuns: false`.
