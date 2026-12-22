# AMS — Integrated Management System Platform

A browser-based planning workspace for an internal manufacturing auditor. Phase 1 covers the interactive unannounced audit (UNA) planner. The initial screen shows a **sample plan** with an audit on 23–24 November 2026. Use **Settings → Reset planning** to start a site plan. The sample contains fictional exclusions and no company records.

![UNA calendar showing the sample May–August 2027 window, allocation and June maintenance shutdown](docs/una-planning.png)

## Using the planner

1. Open **UNA Planning → Configure audit**. Enter the site, audit cycle, previous audit dates, scheduling rule, and the official due date if available.
2. Open **Operating schedule** to set normal working days, hours, shifts and notes. A new plan starts with Monday–Friday operating.
3. Select a calendar mode and click a day, or use **Date range**. Both range boundaries are included. Use **Remove classification** to remove the selected category from a date or interval. Removing part of a shutdown can split one period into two.
4. Record blackout justifications and approval status. Enter genuine shutdowns using start plus duration or start plus end. **Holidays and additional closures** accepts manual dates and CSV holiday imports. Enter the operating status of each holiday.
5. Switch **Proposed / Confirmed** to compare scenarios. Open **Cycle analysis** or **Dashboard** for the audit cycle, historical/current windows, monthly totals, date breakdown and allocation balance.
6. Use **SGS submission** to edit arrival instructions, site contact and PPE. The copyable working text includes Saturday–Friday shifts, blackout dates, shutdowns and closures. Transfer it into the certification body's current form.
7. Use **Present** for management review, **Print** for an A4 landscape summary or Save as PDF, and **Settings** for CSV and JSON exports. Enable background graphics in the browser print dialog for calendar colors.

Theme and English/Bahasa Indonesia preferences are saved with the plan. Audit Findings, Corrective Actions and Audit Reports are reserved for later phases.

## Scheduling assumptions

The presets implement the supplied SGS materials. Confirm the applicable instructions and the official due date with the certification body for the site.

| Input or preset | Calculation |
| --- | --- |
| Estimated due date | Previous audit **end** plus 12 calendar months |
| Official next due date | Manually entered date takes precedence over the estimate for the current preset |
| Current SGS preset | Effective due date minus 6 calendar months through due date minus 3 calendar months |
| Previous SGS preset | Previous audit end plus 8 through 12 calendar months |
| Total window | Calendar-day difference plus one, including both boundaries |

| Previous audit end | Estimated due | Current window | Inclusive days |
| --- | --- | --- | ---: |
| 24 October 2026 | 24 October 2027 | 24 April – 24 July 2027 | 92 |
| 24 November 2026 | 24 November 2027 | 24 May – 24 August 2027 | 93 |

For the October example, the previous preset yields 24 June – 24 October 2027 (123 days). Month arithmetic clamps to the last available day of the target month. The planner stores calendar values as YYYY-MM-DD and calculates differences in local calendar days. It flags any window reaching outside the year following the previous audit and preserves the original dates for manual confirmation. The planner includes a reminder for the three-year UNA requirement. It does not verify multi-year certification history or predict the audit date.

## Date classification and allocation

- **Normal operations** counts scheduled weekdays before date-specific overrides. A holiday explicitly marked operating can open an otherwise closed weekday. A holiday marked non-operating closes that date. An additional closure or applicable shutdown takes precedence.
- **Blackout allocation** has a 15-day maximum. The material supplied specifies days. The default operating-day interpretation is a planning assumption to confirm with SGS. Calendar-day mode also allows explicitly selected regular days off to consume allocation. Actual shutdowns, additional closures and non-operating holidays remain ineligible in both modes. An invalid date rejects the whole new range.
- **Retained conflicts** stay in the register after the configuration or schedule changes. A conflict consumes no allocation. If previously invalid dates become eligible beyond the cap, the earliest 15 eligible dates in that scenario count and the rest require review.
- **Shutdowns** are separate from blackout allocation. The new-period default of 30 inclusive days is an editable example. Overlapping periods count once. The planner separately reports declared calendar days, days inside the window and otherwise operating days affected.
- **Proposed** applies eligible proposed, submitted and confirmed records for internal planning. **Confirmed** applies only blackout and shutdown records marked confirmed by SGS. Both scenarios include the documented schedule, holidays and other closures. Registers retain individual approval status in both views.
- **Calendar display priority** is outside window → applicable shutdown → additional closure → closed holiday → valid blackout → regular non-operating day → operating holiday → potential UNA day. Holidays carry a red underline when another category takes priority. The window breakdown follows the single displayed category. An operating holiday can still be a potential audit day. A tooltip shows operating status, notes and inclusion.
- **Sample result** with 67 normally operating days, three proposed eligible blackouts, and the bundled Tanggalans.id 2027 calendar (18 national holidays and 8 collective leave dates), and the 1–30 June shutdown gives 41 potential days in the proposed scenario and 65 in the confirmed scenario. New and existing plans receive the calendar automatically. Site-specific holiday overrides are preserved.

## Data, storage and privacy

React, strict TypeScript, Vite, Tailwind CSS, Lucide React and date-fns run entirely in the browser. Zod validates records and Papa Parse handles quoted UTF-8 CSV fields. The app requires no credentials, backend or holiday API.

- The adapter uses the versioned key `ams.una.v1`. The JSON backup includes the schema version, configuration, schedule, all records, submission fields and preferences. Imports are validated before replacing the current plan. Settings asks for confirmation before replacement, reset or clearing.
- The workspace is specific to the browser profile and origin. Clearing browser data can remove the plan. Each browser manages its own data. Concurrent editing and multi-user synchronization are outside Phase 1.
- Anyone with access to that profile or an exported backup may see site contacts, notes and other fields. Keep site backups in an approved location. Only generic sample data belongs in this public repository. The app has no telemetry, server upload or authentication.
- CSV planning export includes configuration, shifts, daily classifications, scenario inclusion, exception records and submission information. Formula-like cells are escaped. JSON is the full-fidelity restore format.
- Holiday imports require the following columns, a valid ISO date, a nonempty name, and explicit `true` or `false`. Duplicate holiday dates or invalid rows reject the entire import. A manual record reflects what the site has entered.

```csv
date,name,reason,operating
2027-07-01,Sample site holiday,Illustrative date only,false
```

## Development

Use Node.js 22.13+ or a compatible newer LTS release and npm.

```sh
npm ci
npm run dev
```

Use the local URL printed by Vite, including `/AMS/`.

| Command | Purpose |
| --- | --- |
| `npm run typecheck` | Strict TypeScript checks |
| `npm run lint` | ESLint and React Hooks rules |
| `npm test` | Vitest scheduling, classifications, persistence and import/export tests |
| `TZ=America/New_York npm test` | Run tests with a daylight-saving timezone (POSIX shell) |
| `npm run build` | Type-check and create the production bundle in `dist/` |
| `npm run preview` | Serve the compiled bundle locally |

## Repository structure

| Path | Responsibility |
| --- | --- |
| `src/app/` | Navigation, application state, locale, theme, settings and backup controls |
| `src/components/` | Shared form, dialog and status components |
| `src/features/una-planning/model.ts` | Versioned data model, validation, fresh and demonstration plans |
| `src/features/una-planning/engine.ts` | Pure scheduling and date-level calculation engine |
| `src/features/una-planning/data.ts` | Storage adapter, CSV/JSON and SGS working-copy formatting |
| `src/features/una-planning/*.tsx` | Calendar, configuration, schedule, exclusion registers, submission and charts |
| `src/features/una-planning/*.test.ts` | Unit and boundary tests |
| `src/styles/` | Responsive dashboard, presentation and print styles |
| `.github/workflows/pages.yml` | CI and Pages deployment |

## GitHub Pages

1. In the repository, enable **Settings → Actions → General** if Actions is disabled. Allow the official GitHub Actions used in the workflow.
2. Open **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**.
3. A push to `main` runs `npm ci`, type checking, linting, unit tests and the production build. Pull requests run the same verification without deploying. On main, only a successful verification job uploads the Pages artifact and allows the deployment job to run.
4. To publish after changing the Pages settings, use **Actions → Verify and deploy AMS → Run workflow** on `main`. Open the environment URL shown by the successful deploy job. The expected project path is `https://itsrannn.github.io/AMS/`.
5. The build uses Vite base `/AMS/`. Hash routes such as `/AMS/#/settings` can be reloaded directly. If the repository is renamed, update the base in `vite.config.ts`.

The build job has read-only repository access. Only the deployment job receives Pages write and OIDC token permissions. The frontend has no deployment secrets.

## Roadmap

The next module is an audit finding register with before/after evidence, correction, root cause, corrective action, PIC, due date, and verification of effectiveness. Shared company data and photographs will require authenticated roles, private storage and an appropriate retention policy. A future storage adapter can replace the browser implementation.

> This tool is intended for internal audit planning and management review. Calculated audit windows and exclusions are indicative and subject to confirmation by the certification body. Declared shutdowns and blackout dates do not guarantee auditor unavailability or prevent audit rescheduling.

## Staging hosting

Development and review use the `staging` branch. Production continues to use the existing Pages workflow on `main`. Obtain the owner's explicit approval before any release to main. Configure a main branch ruleset requiring reviewed pull requests and restrict direct pushes if this must be enforced by GitHub.

1. Create a public repository **itsrannn/AMS-staging**, initialized with a README on **main**. Dedicate it to generated assets. Its publishing branch is replaced with the compiled site on successful staging builds.
2. In **AMS-staging → Settings → Pages**, choose **Deploy from a branch**, **main**, **/ (root)**.
3. Create a fine-grained personal access token for **only AMS-staging**, granting **Contents: Read and write**. The destination needs no application source or workflow permissions.
4. In **AMS → Settings → Environments → staging**, restrict deployment branches to **staging**. Add the environment secret **AMS_STAGING_PUBLISH_TOKEN** containing the token. Manage token expiry there.
5. Open **AMS → Actions → Verify and publish AMS staging**. Re-run failed jobs after setup. Subsequent staging pushes publish automatically. Check the destination's Pages build and open https://itsrannn.github.io/AMS-staging/ to verify the staging header and application. An uploaded artifact alone does not confirm publication.

Staging uses a separate build base and storage key, `ams.staging.una.v1`. Only backups explicitly imported in staging are migrated there. Production retains `ams.una.v1`. Staging sends noindex hints. Both repositories share a github.io origin; storage namespaces avoid accidental interference but are not a security boundary. The staging website is public. Use generic test data.

## Due date methods

Under **Configure audit**, choose the intended execution year and due date calculation method. New records default to certificate expiry minus 12 calendar months. Enter expiry to calculate the first window. Offsets of 24 or 0 months are also available. Surveillance uses the previous audit end plus 12 months. Manual uses the entered official date. Confirmation is a separate user decision. The current SGS preset subtracts 6 and 3 months from the computed due date. The historical scheduling preset continues to use the previous audit end. The execution year can differ from the due year. Review year and prior-audit warnings before using the results.

Old backups open in surveillance mode and retain any previously entered official override until explicitly replaced. Date changes keep exception records available for review. Cycle analysis compares all available methods without changing the active plan.

## Internal Audit (staging)

Open **Internal Audit** in the staging sidebar. Create a local administrator vault, then select **Program audit → Muat simulasi 8 grup**. Choose **Monitoring** for live totals and **Dokumen & laporan** to preview, download, sign or finalize a program. The development vault is encrypted and intended for synthetic test records. See the [mapping, architecture, setup and release checklist](docs/internal-audit/implementation.md), [dashboard preview](docs/internal-audit/monitoring.png) and [generated synthetic report](docs/internal-audit/simulasi.pdf).

## Documents on staging
Build with vite build --mode staging. Open #/documents. Pick a local workspace alias (visible before unlock), or keep Default to read the existing admin vault. Internal Audit and Documents share the same encrypted browser vault per workspace. UNA planning remains independent. Lock before switching. Use synthetic records only. Export encrypted backups in Internal Audit settings. Spreadsheet export contains only registry metadata.

Register records by number and title or import the first worksheet using Nomor dokumen and Nama dokumen. Use Peta hubungan to record source → target, then open either end. Paths show one shortest route per connected record, including lateral references. They do not assert hierarchy or require automatic revision. Confirm mapping separately from project completion. Start a new impact assessment after changing relationships. File attachments increase the size of every encrypted save.

Smoke test with two empty workspaces. Register a form, WI and SOP, link WI → form and SOP → WI. Verify reverse navigation from form, open an assessment, reload and unlock, verify decisions, and check the other workspace remains empty. Check a finding linked to a registry record survives a number change.

### Unified staging navigation and access
Staging starts at Dashboard. The sidebar selects a browser-local synthetic workspace (default demo:Default) shared by Internal Audit and Documents. No passphrase is requested for demo workspaces. Demo backup encryption uses a public, built-in test key and provides no confidentiality. Never enter company records. Existing legacy encrypted workspaces remain intact and can be opened using their original passphrase through the workspace selector; protected backup restore remains available. Demo backup restore creates a new workspace from Workspace Settings. UNA remains in its existing separate planning storage. Production branch and routing are unchanged.
