# AMS • Product specification v1

AMS supports internal auditors, management representatives, document controllers and department personnel. A reviewer should find a form, trace the work instruction and governing procedure, assess the impact of a revision and resume the queue without re-entering document identifiers.

## Scope and navigation
- Dashboard prioritizes due work, recent changes and progress. Show at most four top KPIs. Viewer starts with search and recently viewed permitted documents.
- Audit Management retains Internal Audit (Program, Execution, Findings & CAPA, Monitoring, Reports, Archives) and External Audit / UNA. Preserve calculations, blackout days, shutdowns, schedules, evidence and editable templates.
- Document Management contains Register, Mapping, Review Projects and Revision Impact. Register owns document metadata. Redirect legacy document routes after field and import parity is proven.
- Administration contains Plants, Departments, Personnel, Standards & Clauses, Template Library, User Management and Workspace Settings. Show only authorized destinations.
- Keep workspace selector and account preferences reachable. Scope role, results, dashboard counts and history to the active workspace.
- Public visitors get a fictional company with resettable synthetic records. Private work requires invitation and membership. Never show company names or statistics in the portfolio.

## Identity invariant
Every new document requires a number and title. Within one workspace a number is reserved across all departments, types, statuses and revisions including obsolete documents. Ignore whitespace and case. Preserve punctuation and leading zeros. Similar search results do not imply equal identifiers. Allow the same code in another workspace. Keep stable IDs when changing title, revision or number. Do not allocate a new record for a revision. Reject conflicting changes with an actionable error, keep the draft and never silently overwrite a record. Preserve historical inconsistencies for explicit repair.

## Guides
- [DESIGN SYSTEM](DESIGN_SYSTEM.md)
- [UI UX GUIDELINES](UI_UX_GUIDELINES.md)
- [USER FLOWS](USER_FLOWS.md)
- [DATABASE ARCHITECTURE](DATABASE_ARCHITECTURE.md)
- [SECURITY AND PERMISSIONS](SECURITY_AND_PERMISSIONS.md)
- [DATA MIGRATION](DATA_MIGRATION.md)
- [ACCEPTANCE CRITERIA](ACCEPTANCE_CRITERIA.md)
- [DEVELOPMENT ROADMAP](DEVELOPMENT_ROADMAP.md)
