# Internal Audit • staging implementation

## Assessment and deployment

AMS is a static React/Vite application with hash routes, bilingual workspace controls, a date-only UNA calculation engine and browser-local planning data. Production Pages runs from main. Staging builds from staging to a separate host repository. The internal audit route and navigation are enabled only in staging mode. The UNA module reads an unlocked internal schedule projection for its calendar. Holiday conflict warnings read UNA's current site calendar. The modules retain separate persistence.

Use Node 22.13+ and run `npm ci` followed by `npm run dev -- --mode staging`. Visit the URL printed by Vite with `/AMS-staging/#/internal`. No audit database or storage credentials are needed for the development adapter. The separate staging hosting secret is documented under Staging hosting in the project README.

Create the local administrator passphrase (12 or more characters). Load synthetic data in an empty workspace, or create plants, departments, personnel and standards first. Create a program, add groups, register findings, then record CAPA and verification. Opening and closing attendance are PDF slots on the program detail. Each finding has separate information, CAPA, evidence and verification tabs. Reopen a closed finding by selecting In Progress and saving. Readiness lists the actions required to finalize. Download the signable copy of each required section, sign externally and upload its PDF against that section. A name entered in a form is a recorded participant, not a digital signature.

## Source assessment and mapping

Reviewed the eight document sources and the 40-page acceptance PDF in private scratch. The master DOC/XLS files contain personal names and completed audit data. The Word and Excel exports are rebuilt using reusable layouts, not binary copies. The separator PDF contains only the neutral attachment heading and is embedded directly. Preserve source ambiguities for administrator review. Examples include statuses inconsistent with counts, historical standards/plant values in the schedule, and differences between combined and detailed corrective-action columns. Do not infer a corrected clause or copy approvals from these sources.

| Section and source | Static fields / reference layout | Dynamic fields and repeated units |
| --- | --- | --- |
| 01 Cover, Word | Portrait, title, signature area | Company from plant, program title, period, standard/version, lead, team, MR and manager |
| 02 Pemberitahuan, Word | IFR-MRV-010-01, portrait notice | Program period, issuing place/date, lead, MR and recipients per scheduled group |
| 03 Jadwal, Excel | IFR-MRV-011-01, landscape grid | One ordered schedule row per group; number, departments, auditors, time, date, procedures, named approval |
| 04 Summary, Excel | Classification counts and graph | Per group, count NCR and observations. Closed is an exact state. All other states contribute to the open count. Graph uses the same findings |
| 05 Hasil gabungan, Word | Landscape, repeated table header | Ordered groups and finding sequence; description, class, cause, correction/action, actual close date. Completed groups without findings have a row |
| 06 Separasi, PDF | One static portrait page | Copied as PDF page in the prescribed position |
| 07 Laporan temuan, Word | IFR-MRV-014-05, portrait, verification, retention and signature fields | One form per group, registered standards, participants, numbered findings and targets, verification, latest close date if applicable |
| 08 CAPA, Excel | Source uses a landscape B2:O27 print area, 22 merged areas on the first sheet and dedicated evidence regions. Staging uses a reusable dynamically paginated layout | One record per applicable finding. Responsible department, PIC, cause, correction, corrective action, effective verification and close date. Before/after, supporting and verification evidence follow the owning finding. Editable Excel includes image evidence worksheets |

The acceptance PDF places the schedule before the recap, then the combined finding table, separator, group forms and interleaved CAPA documents. Opening and closing attendance finish the package. Drafts list Office attachments waiting for PDF rendering. Finals require a corresponding PDF. Originals are retained. The published synthetic sample paginates independently of the source. Editable DOCX/XLSX provide mapped data for editing; corporate fonts, graphical marks, exact cell merges and page breaks require visual sign-off. A signed section is treated as the administrator's replacement PDF, not as a cryptographically validated signature.

## Architecture and data relationships

| Parent | Children / relationship |
| --- | --- |
| Workspace and users | Membership binds a user to an administrator or read role |
| Plant | Departments, personnel via department, audit programs |
| Standards | Versioned standard and clause records, program-to-standard membership |
| Program | Ordered audit groups, opening and closing attendance, signed sections, report versions |
| Group | Schedule, audited departments, staff assignments, findings, group verification |
| Finding | One responsible department in its group, CAPA and verification, ordered evidence and optional PDF renditions |
| Report version | Independent finalized PDF, serialized report data, template metadata, signed references and bytes, reason, timestamp, operator |

The staging model uses UUIDs and validated references. The development adapter persists one authenticated encrypted snapshot with IndexedDB compare-and-swap writes. The final archive contains immutable PDF bytes. Subsequent revisions append archive versions. Changes to the source fingerprint invalidate signed replacements for the whole program. The audit log and the data update are committed together. Synthetic approval PDFs in the test dataset are explicitly labeled.

**Private backend blueprint:** `db/migrations/001_internal_audit.sql` creates the normalized PostgreSQL baseline with composite foreign keys, scoped memberships, row policies and audit triggers. The migration has not been applied to a company database. Shared storage, delegated identities and server-side action transitions need an approved private backend before company use. Do not expose SQL credentials or a service-role key in Vite. A trusted API must authenticate the user, bind the transaction identity, enforce closure/readiness and issue short-lived private object URLs. Use a non-owner database role without BYPASSRLS; grant only required table privileges. Keep membership provisioning, storage credentials, roles, retention and backups outside the browser.

## Attachments, security and recovery

The single-admin browser vault derives its AES-GCM key from a passphrase with PBKDF2-SHA256 (600,000 iterations), random salt and a fresh nonce per save. Refresh, explicit lock or inactivity removes access to the in-memory session. Lock the workspace on shared devices. A local vault does not provide enterprise identity, tamper-proof auditing, malware scanning, centrally managed access, or backups across devices. User with the passphrase can read the vault. Only synthetic data is authorized in this deployment.

Accepted uploads are checked by type, extension, parsed PDF/image content or Office container structure; limit 15 MiB per file. Store files in an approved private storage backend before rolling out to company records. Export the encrypted backup from module settings; retain the passphrase separately. Restore in an empty browser profile. The vault rewrites a single encrypted dataset per mutation, so available browser quota and memory limit practical upload volume. Keep downloadable reports and decrypted ZIP exports private.

## Verification and release review

- Unit/integration tests cover sample counts, closure checks, unmatched approvals, overdue and reopened records, unexecuted groups, absent attendance/evidence, source changes, duplication and actual PDF assembly.
- Browser check covers creation, authentication, locked access, live monitoring, report download, immutable archived version, reopen, finalization block, and mobile layout.
- Review sample report and eight mapped sections with document control, including signature spaces, current codes, retention and approval policy.
- Confirm observation follow-up policy, current standards and synthetic-only scope. Validate restore on a second browser profile.
- Approve a private backend, complete integration, server-side authorization testing, file scanning, quota/retention and disaster recovery before using real company records.
- Verify staging Pages, UNA regression checks and both build modes. Obtain explicit owner approval before any release to main.
