# AMS engineering instructions

Read the [product specification](docs/PRODUCT_SPECIFICATION.md), [design system](docs/DESIGN_SYSTEM.md), [interaction guide](docs/UI_UX_GUIDELINES.md) and [acceptance checks](docs/ACCEPTANCE_CRITERIA.md) before implementing UI. Read the related workflow, permissions, data and migration guides linked in the specification before changing behavior. These documents define targets. Inspect current code and schema before claiming a feature exists.

## Priorities
1. Make daily work clear and efficient. Preserve context and minimize visible controls.
2. Treat authorization, confidentiality, data integrity and existing behavior as release gates.
3. Reuse components and tokens across modules. Support EN and ID, keyboard, mobile and both themes.
4. Keep one Document Register. Reject duplicate document numbers per workspace across every write path. Use documentKey from src/features/documents/identity.ts. Renumber in place by ID. Never silently merge, overwrite or remove data.
5. Work on staging. No production deployment, main push, unrelated database changes, paid services or real company data in testing. Never commit credentials.
6. Audit before refactoring. Preserve UNA, templates, audit, mapping, files and legacy backups. Use reversible migrations and test restoration.
7. Run npm run typecheck, npm run lint, npm test and both builds with repository regression checks. Inspect rendered screens, role restrictions, themes, languages and responsive states. Verify Pages publishes the intended SHA.
8. Report actual tests, deployment, limitations and owner verification separately. Never infer visual quality or private access enforcement from compilation.
