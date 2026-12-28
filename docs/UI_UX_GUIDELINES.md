# Shared interaction contract

Review existing controls before adding shared Button, SearchInput, Combobox, MultiSelect, Drawer, Dialog, DataTable, FilterPanel, Toast, Pagination or ImportWizard. Keep one behavior per component.

## Actions
One primary action per area. Up to three visible toolbar actions besides search and filters. New Document is primary. Group Import Excel, Export Excel, Download Template and Manage Columns under More. Secondary for Cancel and Preview, ghost for low emphasis, destructive for confirmed removal. Buttons 36–40px, compact 30–32. Preserve width during loading and prevent double submission. Provide hover, keyboard focus, disabled and pending states. Use Lucide only when helpful, 14–16px inline and 18–20px navigation. Icon-only controls require accessible name and tooltip.

## Search and selection
Inputs 38–40px. Persistent labels, precise placeholder, clear only when populated. Filter while typing. Rank exact number, prefix, partial number, exact title, partial title, department. Fold case and tokenize separators for discovery only. Search "FR TEST 001" and "frtest001" must find FR-TEST-001. Debounce network queries 200–300ms, cancel stale requests. Shortcuts / and Ctrl/Cmd+K must respect typing and browser shortcuts.
Use radio or segments for 2–4 simple choices, native select for 5–10, searchable combobox for larger lists. Async results for large data, first 10–20 then page or virtualize. Arrow keys move, Enter selects, Escape dismisses. Keep selection across queries. Show number, secondary title and ABBR. No clipped popup. Multi-select with removable choices and bulk paste for relationships.

## Tables and forms
Sticky header, 44–52px rows, 12–16px cell padding, sorting, filters, pagination 25/50/100, default 25. Preserve page, query, selection and scroll after edits. Row opens detail. Checkbox and contextual controls must not open row. Bulk toolbar only on selection. Explicit selection scope, preview affected count before applying.
Right drawer 440–520px, sticky heading, close at top right, scrolling form, footer Cancel and Save Changes. Label above field, required indicator, inline error and retained draft. Warn on discard. Trap and return focus, support Escape. Avoid stacked overlays and browser prompts. Use dialogs for consequential decisions with clear scope and effect.

## Feedback
Skeleton follows content. Separate first use, no results, offline, failed request, forbidden and loading. Short success toast, persistent actionable failure, inline validation. Show Saving, Saved, Conflict or Retry based on actual responses. Localize labels, tooltips, errors, import preview, notifications and auth. Never translate user content. Persist theme and language.
