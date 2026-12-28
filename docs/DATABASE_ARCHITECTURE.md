# Data architecture

Current baseline uses browser vaults and optional owner-private manual Supabase snapshots. Preserve ams_workspaces and private backup bucket. A snapshot is not a shared operational database. UNA persistence has separate legacy state.

Target Supabase Auth, PostgreSQL, private Storage and server-side privileged operations. Inspect schema before versioned migrations. Use profiles, workspaces, workspace_members, invitations, plants, departments, personnel, standards, standard_clauses, documents, document_types, document_versions, document_relationships, mapping_verifications, document_attachments, review_projects, review_items, review_decisions, impact_assessments, impact_items, audit_programs, audit_groups, audit_schedules, findings, corrective_actions, verifications, external_audits, una_plans, blackout_days, templates, template_versions, audit_logs, import_jobs and import_errors as candidate entities.

Use UUIDs, workspace keys, timestamps and actor IDs. Enforce same-workspace foreign keys. Derive nonempty normalized document numbers server-side using behavior tested against documentKey. Require a unique constraint on (workspace_id, normalized_number) including obsolete rows. Validate before import and handle concurrent uniqueness failures in the UI. Preserve revision strings. Department abbreviations unique within configured scope. Index foreign keys and search keys. Reject duplicate edges, self-links and invalid parent cycles.

Save related changes transactionally with expected revision. Surface conflicts and retry without overwriting newer edits. Archive referenced records. Fetch files on demand. Paginate server-side where appropriate. Scope cache keys and activity logs by membership.
