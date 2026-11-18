# Step 4 — Supporting screens and demo completeness

Status: implemented as a rough in-memory prototype — 18 November 2026. Validation and remaining preview limitations are recorded below.

## Goal

Add the remaining supporting functions: clinician profile/preferences, image management, usage analytics, administrative activity history and system settings. Keep this a rough, interactive prototype using sample data and simple forms.

References: [prototype requirements](PROTOTYPE_REQS.md), [design spec](DESIGN_SPEC.md), [admin plan](ADMIN_IMPLEMENTATION_PLAN.md), [step 3](STEP_3_APPROVAL_AND_ORGANISATION.md).

## Starting point

- The admin shell, leaflet PDF management/review, account approvals and separate admin roles already exist.
- Current code also includes department add/edit and clinician/department-admin assignment actions from step 3. Preserve them; this document does not certify their completion checks.
- Sent leaflets already provides simulated email/SMS/QR activity through `js/demo-deliveries.js`. Reuse it for usage reporting.
- Administrative decisions already have some reviewer/assignment metadata. A dedicated activity history is a new feature, separate from sent history.
- Public and clinician leaflet data remains separate from admin leaflet data. Do not add full cross-page content synchronisation in this step.

## Placement and access

| Location | Contents | Access |
| --- | --- | --- |
| Clinician workspace → Profile button/dialog | Sample identity and personal preferences | Clinician demo |
| Admin → Reports | Usage and Activity history subviews, filters and export | Site admin: all scopes; department admin: assigned scope |
| Admin → Images | Image grid, metadata form and leaflet image picker | Site admin manages shared images; department admin selects existing images for scoped leaflets |
| Admin → Settings | Small system preferences form | Site admin only |

Keep Overview and existing tabs intact. Use the shared admin shell, simple tabs, bordered panels and native dialogs. Avoid creating a separate page for every supporting action.

The image/settings access rules above are provisional prototype choices; they do not grant department admins account approval or organisation-wide management rights.

## 1. Administrative activity history

Requirements: proposed functional **34**, accountability in non-functional requirement **3**.

- Add an Activity history subview under Reports with actor, action, affected item, hospital/department and timestamp.
- Record successful leaflet add/edit/review/outdated/archive/restore/remove, account approval/rejection, department edits and user permission/assignment changes as they occur.
- Record new image/settings changes when those features are added. Cancelled actions create no entries.
- Keep display-name snapshots so renaming or removing an item does not erase the meaning of an earlier event.
- Include a small, labelled set of sample history entries so the view is populated on first load.
- Allow text search and a simple action-type filter. Scope records before displaying or exporting them; site-wide account/settings events remain site-admin-only.
- Keep events in memory with the admin demo state. Reset restores sample history; a department reset affects only its scope. This is illustrative history, not a durable or tamper-proof audit log.

## 2. Usage analytics and export

Requirements: proposed functional **35–37**. Advanced QR tracking remains outside scope.

- Add a Usage subview under Reports, summarising the existing delivery records.
- Show counts of leaflet distribution records by Email, SMS and QR generated, plus a simple most-shared-leaflets list.
- State what is counted: each current record represents one leaflet in a simulated send or QR-generation event. A multi-leaflet send can contribute several records.
- Add date-range and method filters; site admins can also filter hospital/department. Department admins remain limited to their assigned hospital AND department.
- Derive figures from the same filtered records as the displayed list. Preserve historical title/scope snapshots.
- Do not label simulated sends as delivered messages, unique patients, leaflet reads or QR scans. These events are not currently measured.
- Offer CSV export of the visible usage records and, separately, visible administrative activity. Use the same scope/filter rules and exclude recipient contact details. Escape CSV fields and prevent spreadsheet formula interpretation of user-entered text.
- Start with counts and lists; no chart dependency is required.

## 3. Clinician profile and preferences

Requirements: proposed functional **28–29**; department selection relates to **27**.

- Add a Profile button opening a small dialog in the clinician workspace.
- Display the sample name/email and role as read-only identity information.
- Allow a preferred hospital, department and distribution method (QR or Email). Label SMS as an available option if desired; prefer the lower-cost methods in the initial defaults.
- Save updates the current clinician selectors/default send choice and shows confirmation. A preference never sends automatically.
- Persist only these non-sensitive demo preferences in browser-tab session storage; restore them when revisiting the clinician page. Provide Reset preferences.
- Treat department preference as a browsing default, not a role assignment or approval. Use the clinician page's existing valid choices; integrating admin-managed departments across pages is deferred.
- Do not add password changes, identity editing or real account management.

## 4. Image library and leaflet image selection

Requirements: proposed functional **30, 33**, required **31–32**.

- Add an Images tab with thumbnail, title, category/body-part tags, alt text, source and licence/usage-rights metadata.
- Use a small set of existing images with known usage rights. Neutral placeholders are acceptable until suitable assets are supplied; do not fabricate rights or use generated medical imagery.
- Site admins can add a local image, edit metadata and remove an unused image. Basic image format/size checks are sufficient for the demo.
- Require source/rights information before an image is available in the leaflet picker. A completed metadata field demonstrates recording rights; it does not verify them.
- Add an optional image picker to the admin leaflet form. Department admins can choose from available shared images for their own leaflets only.
- Reflect the selection in the admin grid/manager. Keep PDF preview below the main details/actions and retain the compressed view.
- Keep local images in memory using object URLs; release URLs on replacement/removal/reset. Block removal while an image is assigned, with a short explanation.
- Public/clinician image synchronisation is deferred alongside shared leaflet data. Do not add independently written medical descriptions to cards.

## 5. System settings

This supports function **27** in the agreed page/function list; exact settings are not specified in the draft requirements.

- Add a site-admin-only Settings tab with a small form: default admin leaflet view (Grid / Compressed) and a default review interval for new leaflets.
- Saving must have a visible effect: apply the view preference and use the interval to prefill a new leaflet's review date. Existing leaflet dates remain individually editable.
- Include Save, Cancel/reset form and confirmation feedback. Settings stay in memory and Reset demo restores defaults.
- Display the existing simulated sender identity as read-only information if useful for the demo.
- Do not add non-functional security switches, real provider credentials, messaging configuration or controls that imply live delivery.

## Implementation order

1. Add activity events around the existing successful admin actions and the scoped Reports history view.
2. Add Usage summaries and filtered CSV exports using current delivery data.
3. Add clinician profile/preferences and connect defaults to current controls.
4. Add image management and the optional admin leaflet image picker.
5. Add the small Settings form and update implementation status documentation.

Keep supporting logic in focused files where useful (for example `js/admin-reports.js` and `js/profile.js`), using the current state/role model rather than duplicating it. Continue using `css/style.css` and scoped `css/admin.css`; no framework migration or backend is needed.

## Completion checks

- Performing an admin action creates a correctly attributed activity entry; cancelling does not.
- Department Reports and exports contain only that department's records, including after filters change.
- Usage counts agree with filtered sent history and distinguish QR generation from scans.
- Preferences save, restore on a same-tab revisit, reset and update the visible clinician controls without granting permissions.
- Image selection updates the admin leaflet card; missing rights metadata and removal of an assigned image receive clear feedback.
- System defaults affect new forms/view selection without changing existing approval rules.
- Verify empty states, narrow/desktop layouts, labels, keyboard operation, dialog scrolling and focus return.
- Preserve existing approval, organisation, PDF and sending demonstrations. Use focused interaction checks; avoid extensive production edge-case work for this rough demo.
- Document what was actually checked and any remaining preview limitations.

## Out of scope

Real analytics services, patient tracking, QR scan tracking, delivery receipts, production audit infrastructure, real authentication, account provisioning, shared persistent content storage and live email/SMS configuration.

## Implementation notes — 18 November 2026

- Reports now has Usage and Activity history subviews. Usage counts and most-shared titles derive from the filtered delivery snapshots; filters cover dates, method and, for site admins, hospital/department. Both subviews export their visible records as quoted CSV without recipient contact details, with spreadsheet formula prefixes neutralised.
- Successful leaflet, approval, department, assignment, permission, image and settings actions create attributed history entries with name/scope snapshots. Sample entries are labelled; cancelled and unchanged leaflet edits do not create entries. Department history and exports use the existing assigned-scope checks; site-wide account, role, image and settings events stay site-admin-only.
- Clinician Profile displays read-only sample identity and provides hospital, department and QR/Email/SMS defaults. Save updates the visible selectors and method without sending; session storage restores non-sensitive preferences on same-tab revisits. Reset restores the initial hospital/department and QR default.
- Images uses three project-created neutral SVG placeholders. Site admins can add local PNG/JPEG/WebP/AVIF files up to 5 MB, edit metadata and remove unused images. Source and rights are required for picker availability and cannot be cleared while an image is assigned. Department admins select existing shared images through scoped leaflet editing. Selected images appear in the admin grid and manager; compressed rows and the lower PDF preview remain intact.
- Local image URLs are released on replacement, removal and reset. Shared image selection and PDF edits continue to clear previous leaflet approval.
- Site-only Settings applies the default Grid/Compressed view immediately and uses the review interval to prefill new leaflet dates. Cancel discards unsaved form changes. Full demo reset restores settings/images/sample history; department reset restores only its leaflet, delivery and activity scope.
- Supporting code is in `js/admin-support.js` and `js/profile.js`; styles extend `css/admin.css` with a clinician-only `css/profile.css`. No backend or public/admin leaflet synchronisation was added.

Validation: **18 new Step 4 DOM interaction checks**, **29 existing modal/PDF checks** and **16 organisation checks** passed (63 checks). Coverage includes report filtering/counts, scoped exports, CSV contents/formula escaping, snapshot history, cancellation, image assignment/metadata/removal, local image format/size validation and URL cleanup, settings effects, profile save/restore/reset, existing PDF lifecycle and organisation actions. JavaScript syntax, HTML local targets/IDs/labels, CSS parsing and whitespace checks also passed. DOM harnesses stub native dialogs; the local-image lifecycle check also stubs successful image decoding.

Remaining preview limitations: local HTTP server socket binding was denied and the browser rejected local-file navigation. Desktop/mobile visual layout, native dialog focus containment and scrolling, physical Escape behaviour, real local-image decoding and embedded PDF rendering were not checked in a live browser. Responsive styles and focus return targets are implemented but still need that visual pass. External QR-generator availability remains an existing browser dependency. These are demonstration screens; history, images, settings and admin content reset on reload, while clinician preferences and delivery snapshots last within the browser tab.
