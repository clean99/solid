---
"@solidjs/signals": patch
---

Avoid remounting a child under an inlined condition that writes an async memo's dependency during error recovery when the memo starts a new request on every pass.
