# Access boundaries

Staging and public demo accept synthetic data only. Separate demo storage from private data and historical browser vaults. Private production requires organizational approval. No sample fixtures derived from company records.

| Capability | Viewer | Admin | Owner |
|---|---|---|---|
| Allowed metadata, graph and matrix | Read | Edit | Edit |
| Files, exports, reviews, impact, audit, master data | Denied | Allowed | Allowed |
| Invite Viewer | Denied | If delegated | Allowed |
| Manage admins, ownership, workspace, backup/restore | Denied | Denied | Allowed |

Public has demo only. No implicit platform-wide access. Role follows workspace membership. Use trusted Owner bootstrap and invitations before disabling public signup. Require MFA for sensitive Admin and Owner access. Enforce membership and authorization at every API and storage boundary. Restrict read projections to prevent leakage of internal notes, evidence, files, account data, logs, confidential records and graph edges or counts involving forbidden nodes. Never send restricted fields to the browser.

Use RLS on exposed tables, private buckets, scoped signed access and server-side administrative functions. Prevent self-escalation and loss of the last owner. Record sensitive changes. Check revocation, clear state on switch or logout and deny stale sessions. Test API calls independently of UI. Current demo backups do not establish these production guarantees.
