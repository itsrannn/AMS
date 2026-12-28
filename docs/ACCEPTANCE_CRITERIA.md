# Release checks

Record SHA, environment, evidence, failures and untested cases. Run typecheck, lint, unit tests, both builds, repository Chrome regressions and staging verification. Owner UAT before release.

- Inspect 1920×1080, 1440×900, 1366×768, 1280×800, 1024×768, 768×1024, 390×844 and 360×800. Check EN/ID, both themes, keyboard, focus return, contrast, long titles, overflow, popup clipping, drawer close and retained filters.
- Exercise empty, no results, slow, offline, error, conflict, denied, retry and success states.
- Reject case/space variants on create, edit, same-file duplicates, existing numbers, obsolete rows and concurrent writes. Keep self-edits, leading zeros and independent workspaces valid. Confirm no partial writes or lost links.
- Test Excel ABBR, ambiguous departments, revisions, attachments, bulk selection and paste. Verify direct, reverse, indirect and cyclic graph paths, review status, revision assessment and matrix exports.
- Test all permission boundaries through API and UI, revocation, legacy restores, audit reports, templates, CAPA and UNA calculations.
- Measure with synthetic 100, 1k, 5k and 10k documents and tens of thousands of edges. Record device, network and cache. Target LCP ≤2.5s, INP ≤200ms, CLS ≤0.1, local search ≤150ms, dropdown ≤150ms, drawer 150–250ms and default graph ≤1s. No full reload on pagination.
