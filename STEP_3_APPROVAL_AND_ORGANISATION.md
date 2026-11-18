# Step 3 — Approval and organisation journeys

Status: implemented as a rough in-memory prototype — 18 November 2026. See the implementation notes below for validation and demo limitations.

## Purpose

Complete four demonstrable journeys: review a leaflet, approve an account request, manage departments and assign roles. Extend the current admin prototype rather than rebuild working features.

References: [requirements](PROTOTYPE_REQS.md), [admin implementation and current status](ADMIN_IMPLEMENTATION_PLAN.md), [design spec](DESIGN_SPEC.md). The confirmed split between site admins and department admins takes precedence over earlier unrestricted-admin assumptions.

This is a prototype: use sample people, local state, simulated decisions and visible results. No real identity verification, clinical approval or backend permissions are required.

## Starting point (before this step)

| Journey | Present in current code | Step 3 work |
| --- | --- | --- |
| Leaflet review | Review/approve modal, review dates, reviewer metadata, outdated flags, publication rules | Retain and verify; keep department scope consistent |
| Account approval | Separate Account requests and Approved clinicians tabs; approve/reject; distribution permission controls; department-admin requests | Retain; validate requested department and connect approvals to organisation records |
| Department management | Hospital/department names are hard-coded; department-admin login has a fixed sample scope | Add department records, management UI and assignment forms |
| Role assignment | Role-specific demo logins and approved department-admin list | Add assignment, reassignment and revocation for existing approved sample users |

## Page and component placement

Keep the shared admin shell in `pages/admin/home.html` and preserve the Overview layout.

| Location | Responsibility |
| --- | --- |
| Leaflets tab | Existing grid and compressed list; review within the current management dialog |
| Account requests tab | Site-admin-only pending requests and approve/reject decisions |
| Approved clinicians tab | Site-admin-only clinician records, department assignment and distribution permission |
| Department admins tab | Site-admin-only manager assignments, transfers and revocation |
| New Departments tab | Site-admin-only department list with add/edit and membership summary |
| Existing dialog | Department forms, user assignment, role changes and confirmations |

Department admins keep their existing Overview, Leaflets and Sent leaflets sections. They cannot approve NHS accounts, grant roles or manage other departments.

## Capability boundaries

| Action | Site admin | Department admin |
| --- | --- | --- |
| Review/edit leaflets and inspect sent history | All departments | Assigned hospital and department only |
| Approve/reject clinician or department-admin requests | Yes | No |
| Enable/revoke clinician distribution | Yes | No |
| Create/edit departments and assign clinicians | Yes | No |
| Assign, transfer or revoke department-admin responsibility | Yes | No |
| Create additional site admins | Outside step 3 | No |

Retain the current scoped leaflet-review behaviour as a demo assumption. Who provides clinical approval in a real deployment remains an outstanding requirement decision.

## Journey 1 — Review a leaflet

1. Open Leaflets and filter to Needs review.
2. Open a leaflet from either grid or compressed view; show its metadata and actions above the optional PDF preview.
3. Use Review and approve, choose a future review date and confirm the simulated decision.
4. Show the named reviewer, approval date, next review date and updated publication/review states.

Preserve existing rules: expired review dates count as outdated; content edits invalidate approval; unchanged saves preserve it; archive restoration creates a draft awaiting review. Only published, reviewed leaflets with future review dates are demo-eligible. Verify department admins cannot review out-of-scope leaflets through either the UI or action handlers.

## Journey 2 — Approve an account request

1. A site admin opens Account requests and inspects name, NHS email, requested role and hospital/department.
2. Confirm Approve or Reject; cancellation leaves the request unchanged.
3. Record decision, sample administrator and date. Prevent duplicate decisions and duplicate approved identities.
4. Approved clinicians appear in Approved clinicians with distribution disabled until separately enabled. Approved department admins appear in Department admins with an explicit assigned scope.

Require a valid existing hospital/department pair before approval. An NHS email format check does not verify ownership or authorisation. Rejected requests remain visible with their decision. New demo account creation/login provisioning is outside this step.

## Journey 3 — Manage departments

- Introduce department records with stable IDs, hospital ID, name and active state; keep the current hospital list as seed data.
- Show hospital, department name and counts of assigned clinicians, department admins and leaflets. Allow hospital filtering and name search.
- Add a department through a short hospital/name form. Reject blank names and duplicates within the same hospital; allow the same department name in different hospitals.
- Edit a department name without breaking links to its users or leaflets. Keep the owning hospital fixed for an existing department; moving departments between hospitals is outside scope.
- Populate leaflet forms, account approval checks and assignment selectors from these records rather than unrelated string lists.
- Omit department deletion/archive in this step to avoid an unfinished relocation flow for associated records.

## Journey 4 — Assign departments and roles

- From Approved clinicians, open an assignment dialog and choose an existing hospital/department. Keep one department per user for the initial prototype.
- From an approved clinician, grant department-admin responsibility through an explicit confirmation showing the scope. Keep clinician distribution permission separate from administrative responsibility.
- From Department admins, change the assigned department or revoke administrative responsibility. Revocation removes department management access while preserving an approved clinician identity, where present.
- Model each person once with a stable user ID and explicit role assignments. Generate clinician and department-admin lists from that shared identity so granting a role does not create a duplicate person.
- Do not automatically enable distribution when approving an account, changing department or granting an admin role.
- For a distribution-enabled clinician reassigned to another department, disable distribution pending a separate site-admin decision. Treat this as a provisional demo policy.
- Preserve historical sent records and their original department/title snapshots after reassignment or renaming.
- Show the resulting role and scope immediately, with confirmation of who changed it. Only site admins may perform these actions.

## Demo state and implementation boundaries

- Extend `js/admin.js`, `pages/admin/home.html` and scoped `css/admin.css`; reuse current tabs, forms, confirmation dialogs and focus handling.
- Store departments, users and assignments together in the admin page's in-memory state. Reload/Reset demo restores seed data; no database or new persistence layer is needed.
- Use stable IDs for organisation relationships. Migrate current leaflet/request/user seed references consistently; display names remain labels.
- Keep the two existing role-selection logins and fixed department-admin sample account. Newly assigned people do not receive working logins in this step. Sample Jordan's effective scope/permissions should resolve from the same records; revoking that assignment must deny subsequent department actions within the current page session.
- Cross-login demonstrations of changed scope would require shared session state; defer that integration and state the limitation accurately.
- Check roles and scope at action/save time as well as hiding unavailable UI. These client-side checks demonstrate intended behaviour, not production security.
- Do not rewrite the public/clinician leaflet collections or alter the existing simulated delivery-history format for this step.

## Implementation order

1. Define stable department/user/assignment records and migrate existing admin sample references while preserving current flows.
2. Add the Departments tab, list, add/edit form and dynamic department selectors.
3. Add clinician department assignment and department-admin grant/transfer/revoke dialogs.
4. Connect account approvals to these records and confirm leaflet-review scoping still works.
5. Validate the four journeys and update the implementation status in `ADMIN_IMPLEMENTATION_PLAN.md`.

## Completion checks

- Review a pending leaflet successfully; reject a past/today review date; cancel without saving.
- Approve/reject requests once only; reject invalid department references and duplicate identities.
- Add/edit a department; reject duplicate names within its hospital; preserve linked records after renaming.
- Assign a clinician, grant/transfer/revoke department-admin responsibility, and verify distribution remains separately controlled.
- Department admins cannot access site-only sections or mutate another hospital/department's records, including after a role or scope changes in-session.
- Existing grid/modal and compressed-list flows, PDF lifecycle, sent-history snapshots and scoped reset continue to work. A department-admin reset must not reset organisation-wide assignments or undo site-admin decisions.
- Check mobile/desktop layouts, long names, empty lists, required-field feedback, keyboard tabs and dialog return focus.
- Document any browser checks that cannot be completed; do not describe planned behaviour as implemented or tested.

## Out of scope

Real authentication and account provisioning, multi-department memberships, additional site-admin provisioning, hospital management, full audit-log UI, analytics, exports, image management and system settings.

## Implementation notes — 18 November 2026

- Added the site-admin-only Departments tab with hospital/name filters, membership and leaflet counts, and add/edit dialogs. Names are validated for blanks and case-insensitive duplicates within a hospital. An existing department's hospital cannot be changed.
- Seeded department records for the existing three hospitals. Leaflets, account requests and people reference stable department IDs; hospital IDs belong to department records. Renaming resolves the new name throughout linked records without changing their relationships.
- Added clinician reassignment and department-admin grant/transfer/revoke flows. People share one identity across both lists. This demo uses one department per person, so transfers move both roles together where present. Changing department disables distribution; granting/revoking an admin role in the same department preserves the separate distribution setting.
- Account approval uses the organisation records, prevents repeated decisions and duplicate approved email identities, and keeps clinician distribution disabled initially. Role and assignment updates show the sample administrator and date.
- Retained existing leaflet review, modal/compressed views, PDF handling and immutable delivery snapshots. Prior department names are retained as page-local aliases for filtering historical deliveries without rewriting their snapshots.
- Department reset restores only that department's leaflets and delivery history, preserving other leaflet records and organisation/account state. Site reset restores all seed records.
- Jordan's scope resolves from the shared user record. Organisation mutations remain site-admin-only. Cross-login persistence and new-user login provisioning remain deferred: reloading or navigating between demo logins restores organisation seed data.

Validation: 16 organisation journey checks, 29 existing modal/PDF regression checks and 23 role/login/delivery checks pass (68 DOM interaction checks total). Existing fixtures were updated for department IDs and shared user IDs. JavaScript syntax, local HTML links/assets/IDs/labels, CSS parsing and whitespace checks pass. DOM tests stub native dialog methods; physical keyboard focus containment, embedded PDF rendering and responsive visual layouts remain unverified. Local browser serving was attempted but socket binding was denied by the environment. These are rough demo flows, not real authentication, clinical verification or permission enforcement for the separate clinician demo.
