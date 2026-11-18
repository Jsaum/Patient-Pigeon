# Core admin prototype — implementation plan

## Goal and references

Build the admin portion of Patient Pigeon so the demo shows how approved people maintain official leaflets and control clinician access. The rough clinician-to-patient journey already exists; start with admin work.

- Requirements: `PROTOTYPE_REQS.md` (draft client meeting requirements).
- Visual reference: `DESIGN_SPEC.md` and `css/style.css`.
- This plan defines the next implementation scope, not completed functionality.
- Use sample records and simulated actions. No backend, real authentication, clinical approval, message delivery or production security is required for this stage.

## Page structure

Use **two role-specific admin panels** in the shared `pages/admin/home.html` shell, with distinct site-admin and department-admin login forms in `pages/admin/login.html`. Keep section tabs and dialogs for individual actions.

| Section | Contents | Order |
| --- | --- | --- |
| Overview | Counts of active leaflets, items needing review and pending account requests; shortcuts to the relevant section | First pass |
| Leaflets | Default PIL grid opening a management modal, optional expandable compressed list, PDF add/replace/preview/remove, archive and review information | First pass |
| Account requests | Site admin only: approve/reject NHS clinician and department-admin requests | Implemented |
| Approved clinicians | Site admin only: approved clinician list and distribution permission controls | Implemented |
| Department admins | Site admin only: approved department-admin accounts with assigned hospital/department | Implemented |
| Sent leaflets | Scoped simulated delivery history, searchable by leaflet/clinician and filterable by method | Implemented |
| Departments | Hospital/name filters, add/edit, membership counts and linked assignment controls | Implemented |
| Activity | Sample administrative history, including actions performed during the demo | Later |

Keep image management, analytics, exports and system settings out of the initial build. Single-department administrator transfers and revocation are implemented in Step 3; multiple-department responsibilities remain follow-up work.

## 1. Admin shell and demo entry

- Populate the currently empty admin page with logo, heading, simple navigation and responsive content sections.
- Provide distinct Site admin login and Department admin login links in the existing access dialog. Both lead to separately labelled prototype login forms; credentials are prefilled and not verified. A tab-scoped demo role chooses the workspace, and missing/invalid roles return to login.
- Show a named sample administrator, role and assigned scope, plus Sign out. Sample accounts are fixed: Alex Morgan is a site admin; Jordan Reid manages Aberdeen Royal Infirmary / Emergency Department (ED). Sign out clears the selected demo role.
- Reuse the existing light background, lavender borders, rounded panels, buttons and dialog styling.
- Keep added behaviour in `js/admin.js`; scope new CSS to admin components.

## 2. Core leaflet management

Requirements covered: functional **8, 9, 16–19**; management of the searchable collection in **15**.

- Show sample leaflet records with title, hospital/department, publication state, approval information and review date.
- Default to a grid using the public/clinician card styling. Selecting a card opens a Manage leaflet modal containing the PDF, metadata and administrative actions. Edit/review/confirmation steps replace the same modal's contents; Cancel, Back to leaflet or Escape returns to the manager, and closing it returns to the original card. Successful updates show fresh details and feedback in the manager; removal closes it.
- Keep the compressed list as an alternative for client comparison, with expandable rows showing metadata and actions inline. Its action dialogs return directly to the row. Switching views preserves filters and compressed-row disclosure state.
- Provide title search and department/status filters, including an explicit empty state.
- Add a leaflet using a short form: official title, PDF file, hospital, department, optional source/document reference and review date. Include category only if useful for filtering.
- Edit an individual leaflet or replace its PDF without changing other records. Leaving the file field empty while editing keeps the current PDF.
- Preview the PDF and its administrative metadata, with open/download fallbacks; do not generate medical summaries. Seed records share an explicitly labelled demonstration PDF with no clinical information.
- Remove a leaflet and its PDF from the in-memory collection through a confirmation dialog. Keep Archive as a separate, reversible option.
- Archive through a confirmation dialog; keep archived items in an Archived filter and offer restore for demonstration.
- Show review metadata such as reviewer, approval date and next review date. Provide simulated review/approval and an explicit action to mark content outdated.
- Use distinct publication states (Draft / Published / Archived) and review indicators (Pending review / Reviewed / Outdated), so archiving and clinical review are not confused.
- Show a short confirmation and update the visible list/counters after each action.

For this first pass, keep records in memory and provide a Reset demo action. Reloading restores the seed data. Local PDFs are held using object URLs and are not uploaded or persisted. Reject non-PDF filenames/MIME types, missing PDF headers and files over the 20 MB demo limit; these basic format checks do not verify clinical content or document safety. Revoke local object URLs when replacing/removing a PDF or resetting the demo.

## 3. Core clinician access management

Requirements covered: functional **2, 3, 5, 6, 10**. Account/department assignment in **7, 13** remains proposed.

- Use separate Account requests and Approved clinicians tabs. Only site admins can access them or act on account permissions. Show pending requests with name, NHS email, requested role and hospital/department. Include a sample department-admin request, with approved department admins listed separately.
- Approve or reject a request, with a visible status change and confirmation. The prototype accepts NHS email domains (`nhs.scot`, `nhs.net`, `nhs.uk` and subdomains of `nhs.uk`); this format rule does not verify ownership. Department-admin approval grants the requested hospital/department scope in the sample account list, not clinician distribution permission.
- Show approved clinicians and allow distribution permission to be enabled or revoked.
- Demonstrate that an NHS email alone does not approve an account.
- Label these controls as simulated. Full integration with clinician login, registration and sending is a separate follow-up; do not imply the existing unrestricted demo login enforces these permissions.

## 4. Follow-up admin features

Implement after the two core management flows are reviewable:

1. Departments: add/edit, assign clinicians and demonstrate a department manager (proposed requirements 11–14).
2. Activity history: record the sample administrator, action, affected record and timestamp in the demo session (proposed requirement 34).
3. Image library: existing licensed images, usage-rights metadata and optional tags; placeholders are sufficient initially. Do not use generated medical imagery (requirements 30–33).
4. Administrator reassignment/revocation and multiple-department memberships, then usage analytics, export and settings as the brief justifies them.

## Working assumptions to revisit

- Site admins oversee all departments and approve NHS account requests. Department admins maintain leaflets and track sends only within their assigned hospital AND department. They cannot approve accounts, change clinician permissions, move leaflets out of scope or act on other departments’ records. Role checks apply to section changes, leaflet actions and form saves in the client-side demonstration; they are not production access controls.
- Use a review date plus explicit outdated flag for demonstrating currency. Expiry rules and who may approve content still need agreement.
- Proposed demo policy: draft, archived and outdated leaflets are unavailable for distribution. This is provisional; the requirements leave outdated-content behaviour open.
- Existing visitor/clinician leaflet data remains separate and hard-coded; admin PDF changes are not synchronized with that collection. Simulated email/SMS sends and successful QR generation create document-title snapshots in browser-tab session storage, shared with admin sent history. No recipient contact details are stored, and send/QR activity does not establish patient receipt or reading. Leaflet/account edits remain in memory and reset on reload.
- Requirements take precedence over the design spec where they conflict. Existing sample cards contain independently written medical descriptions, contrary to requirement 16; align them when the shared leaflet data/UI is next edited.
- Retain the current visual palette and responsive patterns while keeping the admin interface usable on phones.

## Review criteria

- Reach the admin page through the existing access UI.
- Add, edit, preview, mark outdated, review, archive and restore a sample leaflet with visible results.
- Approve/reject a sample clinician request and change distribution permission.
- Demonstrate relevant empty states, basic required-field feedback and cancellation without changes.
- Check narrow and desktop layouts, keyboard focus, dialog Escape/close behaviour and long titles.
- Clearly distinguish simulated access/approval from safeguards needed for a real hospital deployment.
- Preserve the existing clinician/public journey and unrelated work.

## First deliverable

Implement sections **1–2** first: admin shell and complete leaflet-management demonstration. Then implement **3** before calling the core admin scope complete. No application changes are made by creating this plan.

## Implementation status — 18 November 2026

Sections **1–3 are implemented** in `pages/admin/home.html`, `js/admin.js` and the scoped `css/admin.css`. The existing access dialog links to the admin demo, and its clinician redirect now uses the existing `pages/clinician/` directory. Section 4's department management and single-department role transfers are implemented, and Step 4 now adds the supporting profile, image, reporting, export and settings screens. Multiple-department memberships remain follow-up work.

- Leaflets: default card grid opening a Manage leaflet modal and an alternative expandable compressed list, shared title search and department/publication/review filters, overview shortcuts, required-field validation, local PDF add/replace/preview/download/remove, optional source references, simulated review and publication, outdated marking, archive confirmation and restore as draft. Manager substeps reuse one dialog; cancellation returns to the manager, while successful changes update it. Editing preserves the page's filters.
- Accounts: approve/reject confirmations, visible decisions attributed to the sample administrator, and separate enable/revoke distribution controls. New approvals begin with distribution disabled.
- Review rules: editing content clears approval; unchanged saves preserve it. Review dates due today or earlier are treated as outdated. Approval requires a future review date. Restoring an archive produces a draft awaiting review. Only published, reviewed items with a future review date are demo-eligible.
- Demo controls: named sample administrator, prominent simulation notice, leave action and confirmed Reset demo. All changes remain in memory and reset on reload.
- Accessibility: semantic section tabs with arrow/Home/End navigation, visible labels/focus indicators, live confirmations, and native dialogs with explicit initial/return focus. Layouts and dialog scrolling adapt to narrow screens; added motion respects reduced-motion preferences.

Validation: JavaScript syntax checks, local link/asset checks, and 29 DOM interaction checks cover grid modal entry, single-dialog substeps, cancellation/back routing, cancel-event handling, initial/return focus targets, filter preservation, refreshed manager state, compressed-row behavior, view switching, PDF format/size validation and lifecycle, review/archive/restore/remove, accounts and reset. The sample PDF was rendered and visually checked. DOM checks use a native-dialog stub and do not verify browser focus containment, physical Escape behavior, embedded PDF rendering or responsive visual layout. Those desktop/mobile browser checks remain outstanding because local server startup and local-file browser navigation were blocked in the execution environment.


## Role split and sent history — 18 November 2026

The user confirmed two admin panels, superseding the original single unrestricted administrator assumption.

| Capability | Department admin | Site admin |
| --- | --- | --- |
| Overview | Same layout, scoped leaflet/review/sent counts | Existing leaflet/review/request overview |
| Leaflet grid, compressed list and PDF management | Assigned hospital and department only | All seeded hospitals and departments |
| Sent history | Assigned hospital and department only | All departments |
| NHS clinician approvals and distribution permissions | Unavailable | Account requests / Approved clinicians tabs |
| Department-admin requests | Unavailable | Approve/reject, explicit requested scope, separate approved list |

- Entry: `index.html` → Clinician Portal → Site admin login or Department admin login. Sample credentials are prefilled for a quick demonstration. These are role-selection logins, not real authentication.
- Delivery snapshots live in `js/demo-deliveries.js`; `js/home.js` records simulated clinician email/SMS sends and successful QR generation. Admin history supports search and method filters, and preserves historical titles after leaflet changes. Revisit the admin page in the same browser tab to see the recorded sends.
- Reset restores sample data and clears history filters. Department resets replace only their own delivery history and preserve other hospitals/departments’ delivery records.
- Department login uses the fixed sample identity, with scope resolved from the organisation records introduced in Step 3. Approved sample department-admin requests do not create new working logins; backend authentication, account provisioning and shared leaflet persistence remain outside this prototype.
- Validation: 23 new DOM checks cover role-specific login, missing/invalid role handling, hospital-plus-department scoping, denied cross-scope actions, tampered form scope, account approvals, department-admin approvals, duplicate decisions, scoped reset, history filters, escaped stored titles, and actual clinician send/QR event recording without contact details. All 29 existing modal/PDF/workflow checks also pass with updated role fixtures (52 interaction checks total). Syntax, HTML target/label/ID and CSS parse checks pass. Browser visual checks remain unverified: local server startup is blocked by sandbox permissions and native browser preview timed out.

## Step 3 — approval and organisation journeys — 18 November 2026

Implemented the remaining rough demo flows from `STEP_3_APPROVAL_AND_ORGANISATION.md`:

- Departments: site-admin tab, hospital/name filters, add/edit forms, duplicate-name validation and counts of assigned clinicians, administrators and leaflets.
- Organisation records: stable hospital/department IDs and shared person records; department renames update linked labels in leaflets, requests and user lists.
- Assignments: change a clinician's department; grant department-admin responsibility; transfer/revoke admin roles. One department per person; both roles move together. Transfers disable distribution pending a separate enable action, while same-department role changes keep distribution independent.
- Approvals: validated department references, duplicate-email prevention, separate clinician/admin roles and disabled distribution on initial approval. Decisions and assignment changes are attributed to the sample administrator.
- Reset/history: department reset preserves other leaflets and organisation/account records. Delivery snapshots retain their original titles and department names. Local name aliases keep historical department records recognisable after renaming.
- Existing leaflet review, grid/modal and compressed-list behaviours remain in place. The new UI reuses existing admin styles and dialogs.

All organisation state stays in memory; reload and switching between login pages restore the sample organisation. Assigning a role does not provision a working login, and clinician sending remains a separate demonstration.

Validation: 16 new organisation journey checks plus the 52 existing modal/PDF and role/login/delivery checks pass with updated ID fixtures (68 DOM checks). Syntax, HTML link/asset/ID/label checks, CSS parsing and whitespace checks pass. Browser layout, native focus containment and PDF rendering remain unverified: the environment denied local server socket binding.

## Step 4 — supporting screens — 18 November 2026

Implemented `STEP_4_SUPPORTING_SCREENS.md`: scoped Usage/Activity reports and CSV exports, attributed administrative activity snapshots, clinician profile/preferences with same-tab storage, shared neutral image management with scoped leaflet selection, and site-admin view/review-date defaults. Existing admin tabs, grid/manager, compressed rows, PDF and organisation journeys remain in place. Full reset restores supporting demo state; department reset remains scoped.

Validation: 18 Step 4 checks, 29 modal/PDF regression checks and 16 organisation checks passed (63 DOM interaction checks), plus JavaScript syntax, HTML targets/IDs/labels, CSS parsing and whitespace checks. Live browser layout, native dialog behaviour, actual local-image decoding and embedded PDF rendering remain unverified because server binding and local-file preview were blocked. See the Step 4 document for exact coverage and storage limitations.
