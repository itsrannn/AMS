# Migration and recovery

Preserve original browser vault, protected backups, manual cloud copies and separate UNA data. Test with synthetic fixtures. Never auto-upload user data. Verify target workspace, owner authorization and environment.

1. Validate version, structure, references, file integrity and permissions.
2. Preview counts by entity, duplicate normalized numbers, missing departments and unresolved IDs. Block unresolved identity conflicts. Never auto-merge records.
3. Confirm field mapping and destination. Preserve IDs or maintain stable old-to-new maps. Import masters, documents, versions, links, review and audit records, CAPA, attachments, templates and history in dependency order.
4. Use a migration identifier, transactions and staged files. Retry idempotently. Roll back failed batches and reconcile staged objects.
5. Compare counts, hashes, revision text, relationships and audit references. Verify restore into an isolated new workspace and report skipped records, errors and recovery steps. Preserve sources.
