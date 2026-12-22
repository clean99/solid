---
"@solidjs/signals": patch
---

A signal write in an action now commits after `refresh()` when one render effect reads a memo over the written signal and a keyed projection of the refreshed memo beside a sibling memo of the same answer. Before, the projection's propagated pending stayed on the effect after the memo recovered, so the hold never landed (#5547).
