# Patient Pigeon — design spec

This is the reference for implementing new pages and features in the current simple design. It documents the existing HTML/CSS prototype; proposed additions below are guidance, not implemented features. Keep this file updated when the shared design changes.

## Overall direction

- Keep pages light, spacious and focused on one main task.
- Use the existing white, lavender and magenta palette, Patient Pigeon logo, rounded controls and subtle backgrounds.
- Keep navigation and copy short and clear. Prefer familiar controls and small forms over dense dashboards.
- Extend the current design rather than introducing a new visual theme, framework, sidebar or component library.

## Visual reference

`css/style.css` is the source of truth for shared styling. Admin-specific layouts and states are scoped in `css/admin.css`. Reuse shared classes before adding new ones. These values are currently literal CSS values, not CSS custom properties.

| Role | Current value |
| --- | --- |
| Page background | White to `#faf9ff` vertical gradient (`.bg-glow`) |
| Main accent / borders / primary buttons | `#8E8CF9` |
| Primary button hover | `#716ffb` |
| Links / secondary action text | `#5b59d6` |
| Headings | `#3d3b9e` |
| Selection / focus / floating Send action | `#E31CBB` |
| Send hover | `#c3139f` |
| Card surface | `#faf9ff` |
| Pale hover / image placeholder | `#ecebff` |
| Body text | `#222`, `#333` or `#444` |
| Error | `#d93025` |
| Success indicator | `#3cb371` |

- Font: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`.
- Inputs and main buttons: approximately 16px; field labels: 14px / weight 600.
- Cards: 16px titles and 13px descriptions with 1.4 line height.
- Modal headings: 22px. About page: 40px main heading, 19px section headings.
- Borders: usually 2.5px lavender. Radii: 6px inputs, 10px cards/buttons, 14px modals; floating Send is pill shaped.
- Spacing: usually 14–16px between controls/cards, 24px between major elements, 20–28px inside larger panels.
- Shadows are mainly for overlays, dropdowns and hovered cards; avoid heavy shadows on every surface.

## Layout and shared components

| Pattern | Existing classes / behaviour |
| --- | --- |
| Logo | `.logo`; use `assets/PatientPigeonLogo.avif`, proportional height, maximum width 260px |
| Small centred task | `.main`, `.center`, `.fields`; vertically centred logo and stacked fields |
| Leaflet listing | `.main.stage.active`, `.results`, `.grid`; top logo/search, cards below |
| Content width | Results: `min(1200px, 94%)`; active centre: `min(960px, 94%)`; search: maximum 560px |
| Standard action | `.submit-btn`; lavender fill, white semibold text |
| Outlined choice | `.choice-btn`; white surface, lavender outline and purple text |
| Form field | `.field` with visible label and full-width input |
| Searchable dropdown | `.combo`, `.chevron`, `.options`; search text, option list, selected state |
| Search and filters | `.search-row`, `.filters-btn`, `.filters-panel`; filter button inside right edge of search |
| Leaflet card | `.grid-box`, `.card`, `.card-img`, `.card-body`, `.card-title`, `.card-text` |
| Dialog | `.overlay`, `.modal`, `.modal-close`; centred white panel on a 55% black backdrop |
| Content section | `.about-section`; white bordered rounded panel |
| Footer | `.site-footer`; pale top border, copyright and About link |

Dialogs default to 400px maximum width, send dialogs to 460px and leaflet readers to 560px. Use a scrollable dialog when content exceeds the viewport.

## Existing pages and interactions

- `index.html`: centred logo/tagline, Visitor and Clinician choices. Clinician access opens a Login / Sign up tabbed dialog. Email inputs display an `@nhs.scot` suffix until a custom domain is entered.
- `pages/visitor/home.html`: immediately shows the leaflet grid with search and optional hospital/department filters. Cards open a reader dialog with metadata, text and a download action. Empty searches show a short message.
- `pages/clinician/home.html`: starts with hospital/department selectors, then reveals the grid and moves those selectors into Filters. Clicking a card toggles selection; selected cards use magenta borders and a filled magenta remove control. A floating Send button appears when at least one card is selected. Sending offers email, SMS and QR views with confirmation states.
- `pages/about.html`: logo, back link, heading, stacked information panels and footer.
- `pages/admin/home.html`: sample administrator identity, leave/reset actions, and Overview / Leaflets / Accounts tabs. Overview counts link to filtered lists. Leaflets default to the same `.grid` / `.card` pattern as the public/clinician pages, with PDF document placeholders. A grid card is a button opening a Manage leaflet modal with metadata, PDF preview and management controls. Compressed view retains expandable rows with inline controls so both approaches can be shown to the client. Switching views preserves filters and compressed-row disclosure state. Records support local PDF add/replace/preview/download/remove, optional source references, simulated approval, outdated flags, archive and restore. Accounts show pending requests, decisions and separate distribution permissions for approved clinicians. All records and selected PDFs are in memory and reset on reload; admin changes do not affect the public or clinician demos.

Prototype behaviour is not evidence of real authentication or message delivery. Keep new demo flows clearly distinguishable from live operations.

Admin uses one native `<dialog>` for management, forms, previews and confirmations, with modal background inertness and keyboard focus containment. Grid management substeps replace its contents rather than stacking dialogs. Cancel, Back to leaflet or Escape from a substep returns to the manager; Escape from the manager or the close button exits to the page. The original card remains the return-focus target across all substeps, with a surviving equivalent control or active section tab as fallback. Successful changes refresh the manager with feedback; removal closes it. Compressed-row action dialogs close directly back to their row. Section tabs support arrow keys, Home and End. Native `<details>` / `<summary>` rows reveal compressed metadata/actions with mouse, touch or keyboard. The admin grid retains two columns at widths of 600px or less, matching the public/clinician grid.

PDF preview dialogs widen to a maximum of 900px and include an embedded PDF viewer, an open-in-new-tab link and a download link. The sample PDF contains no clinical content. File selection accepts PDFs up to 20 MB and stays local to the demo. Removing a leaflet requires confirmation; archiving retains its PDF for restoration.

Manage leaflet dialogs widen to a maximum of 1040px and use a single column at all screen sizes. Leaflet details and management actions come first; a separated PDF preview section sits below them and is available by scrolling. Edit/review/confirmation substeps use the normal 620px admin dialog width. Editing an existing leaflet preserves search and filter selections.

## Guidance for new pages and features

- Admin and department management: reuse the top logo, constrained content area, simple headings, bordered panels and existing buttons. Use compact lists or cards with clearly labelled actions.
- Add/edit leaflet: use a stacked labelled form in the same shell. Group related fields, use one primary save action and a simple Cancel/back link.
- Delete/remove: use a short confirmation dialog naming the affected item. Label the destructive action explicitly; use the existing error colour where appropriate.
- Patient landing/reader: reuse the visitor leaflet styling and reading widths, with a clear title and download action.
- New flows should include relevant empty, invalid and success states. Use concise text beside the affected control; do not rely on colour alone.
- Reuse classes in `css/style.css` and put page behaviour in `js/`. Keep relative asset and navigation paths correct for nested pages.

## Responsive behaviour and accessibility

- Current desktop grid automatically fits up to four columns, using a minimum card width of 200px. At widths of 600px or less, it explicitly uses **two columns** with 12px gaps and 85px card images (100px otherwise).
- Preserve that current grid unless a layout change is requested. Do not silently substitute a different mobile layout.
- At 480px or less, send-option fields wrap onto their own full-width row.
- New layouts must fit narrow screens without horizontal scrolling. The existing centred blocks have minimum widths of 280px (340px on the landing page); treat these as current implementation details, not a reason to introduce overflow.
- Use semantic headings, visible form labels, real buttons/links and accessible names for icon buttons. Provide keyboard operation and visible focus states.
- For new or updated dialogs, move focus inside on open, contain keyboard focus, close with Escape, and restore focus to the trigger. Keep ARIA visibility/expanded states in sync.
- Existing motion includes gentle landing animations, short fades, 1.03 card scaling and the sliding Send button. Keep additions subtle and respect reduced-motion preferences for all new motion.
- When a fixed bottom action is present, leave enough scroll space for the last item to remain reachable.

## Review before finishing a change

- Reuse the palette, logo, typography, spacing and components above.
- Check narrow and desktop layouts, long labels, focus states and dialog scrolling.
- Check navigation, keyboard operation and any added form/empty/success states.
- Keep changes limited to the requested feature; update this spec if shared design rules change.

## Implementation notes

`js/landing.js` redirects to `pages/clinician/home.html`. The clinician access dialog has distinct Site admin login and Department admin login links opening `pages/admin/login.html?role=site` or `?role=department`. The login page presents separately labelled forms with prefilled sample credentials, chooses a tab-scoped demo role and opens `pages/admin/home.html`. Missing or invalid roles return to login; Sign out clears the role. Credentials are not verified.


## Admin roles and navigation

- Reuse the same visual shell for Site admin panel and Department admin panel, with a named sample identity and scope in the header. Keep the overview layout and existing PDF grid/modal versus compressed/inline behavior.
- Site admin tabs: Overview, Leaflets, Account requests, Approved clinicians, Department admins, Departments, Sent leaflets. Account requests and approved clinicians must remain separate tabs.
- Department admin tabs: Overview, Leaflets, Sent leaflets. Show the assigned hospital and department clearly. Both leaflet views, editing forms, sent records and counters share that exact scope. Department admins cannot approve NHS email accounts or change other departments’ leaflets.
- Admin login cards stack on small screens; section tabs wrap and keyboard navigation skips role-hidden tabs.
- Sent records use the existing bordered record cards: document title, department, clinician, delivery method, timestamp and explicit demo status. Label QR generation separately from simulated sends and do not imply patient receipt or reading. No recipient contact details are recorded.
- Departments use the existing record cards, filter bar and single-dialog forms: hospital, department name, clinician/admin/leaflet counts and Edit department. Add department sits beside the section heading. Existing department hospital fields are disabled; names can be edited.
- Approved clinicians include Change department and Grant department admin actions alongside independent distribution controls. Department admins include Transfer department and Revoke admin role. Assignment dialogs show the person and hospital/department selectors, with an explicit role-grant submit label where applicable. Existing success feedback and return-focus behaviour are reused.


## Step 4 supporting screens — implemented

Reports reuses admin panels, three count cards and bordered record lists, with a compact Usage / Activity history view switch. Images uses a responsive grid with neutral thumbnails, metadata and site-admin actions. Settings stays a small site-admin form. Leaflet images replace the PDF cover in grid cards and appear above the manager actions; PDF preview stays below the details.

The clinician Profile button opens a native dialog with read-only sample identity and browsing/distribution defaults, using the existing lavender controls. Its layout is scoped in `css/profile.css`. All new dialogs have labelled controls, explicit cancel/close actions, scrolling constraints and return-focus handling. Actual responsive layout and native dialog behaviour still require a live browser check.
