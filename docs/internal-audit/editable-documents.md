# Integrated Editable Document System on staging

Open Settings → Document templates, unlock the browser workspace and import the private master ZIP once. Each of the eight sections has a revision history shared across the programs in that workspace. An import is atomic. A duplicate revision is skipped. Compare the supplied proof with the controlled original, enter the effective date and review the field mapping before activation. A newer revision archives its predecessor. The encrypted backup includes the master files, reference proofs and archive snapshots. GitHub Pages serves the application. IndexedDB on the administrator’s device stores the private files.

## Native documents

The private starter package was prepared from the supplied Word, Excel and PDF sources. Legacy DOC/XLS files were normalized to DOCX/XLSX. The operational copies remove historical names, attachments, signatures and evidence. Their template tokens resolve from the central program, group, finding and master records. Title blocks, logos, paragraphs, merges, borders and chart definitions belong to the Office file. Readiness and historical PDF archives continue to use the existing version controls. A subsequent change invalidates the current proof and signatures. Synthetic examples without an active master are explicitly marked as demonstrations.

To add a revision, use a cleaned DOCX or XLSX containing complete tokens in a single Word run or Excel string, plus the PDF proof rendered in Office. The separator uses the original PDF. Example tokens include `{{program.period}}`, `{{program.team}}`, `{{groups.1.auditors}}`, `{{groups.1.ncrClosed}}`, `{{findings.cause}}` and `{{finding.action}}`. The private package includes eight mapped schedule and summary rows. Programs exceeding a master’s mapped row count require an extended revision. The chart recalculates in Excel. New evidence is assembled in finding order and attendance is appended at the end.

## Printing with Microsoft Office

1. On a Windows workstation with licensed desktop Word, Excel and the source fonts installed, download the companion from the document workspace. Create a dedicated empty folder on the workstation.
2. In PowerShell run `.\Render-AMS.ps1 -Folder "C:\AMS-Office"` from the directory containing the script. The helper watches only its local folder and runs while this terminal is open.
3. In Chrome or Edge select **Render with desktop Office** and choose the same folder when prompted. The browser writes the filled Office document. Word or Excel renders it locally. The browser imports the returned PDF into encrypted storage. Preview, print from the PDF viewer, individual export and combined assembly reuse its pages.
4. Alternatively download the filled Office file, print it to PDF in Office with the same basename and attach that PDF under the selected document. Its filename identifies the data revision.

The selected folder is session-local. Parsing and template data stay on the administrator's machine. The companion checks its input checksum, installed font families and Office format. The returned PDF is inspected for the required font families. Previews from the package that use Carlito in place of Calibri are flagged and cannot be activated until the proof is replaced. The dedicated folder should be on a local disk with access restricted to its operator.

## Review evidence and limits

The source cover uses Arial and Arial Black. The Word source and a filled normalized copy were rendered with both fonts, one A4 page each. The same logo and approval table are present. Text baselines differed by approximately one point in the comparison environment. Other source files use Verdana and Calibri in different roles. Template validation requires checking layout, characteristic formatting, print areas, wrapping, page breaks and effective dates on the company's workstation. Fixed source grids do not imply identical pagination for all input lengths. The Windows Office companion requires a Windows integration check. Official records and originals must stay out of the public repositories.
