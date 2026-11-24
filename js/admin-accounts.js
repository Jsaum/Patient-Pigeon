/* Account/department UI. The shell supplies live state getters; this module never seeds a second store. */
(function () {
  'use strict';

  function createAccounts(context) {
    const doc = context.document || document;
    const $ = (id) => doc.getElementById(id);
    const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
    const canManage = () => typeof context.isSiteAdmin === 'function' ? context.isSiteAdmin() : context.isSiteAdmin === true;
    const configurations = [
      { key: 'requests', list: 'request-list', title: 'Account requests', intro: 'Review requests for clinician or department admin access.' },
      { key: 'clinicians', list: 'clinician-list', title: 'Approved clinicians', intro: 'Manage clinician approval, departments and permission to send leaflets.' },
      { key: 'department-admins', list: 'department-admin-list', title: 'Department admins', intro: 'Manage who looks after each department’s leaflets and sent history.' }
    ];
    const views = Object.fromEntries(configurations.map(({ key }) => [key, 'standard']));
    let mounted = false;
    const today = () => context.dateOffset ? context.dateOffset(0) : new Date().toISOString().slice(0, 10);
    const hospitalFor = (department) => context.hospitals().find((hospital) => hospital.id === department?.hospitalId);
    const departmentFor = (item) => context.departments().find((department) => department.id === item.departmentId);
    const scope = (item) => {
      const department = departmentFor(item);
      return { department: department?.name || 'Unassigned', hospital: hospitalFor(department)?.name || 'Unknown hospital' };
    };
    const validDepartment = (id, hospitalId) => context.departments().find((department) => department.id === id && department.active && (!hospitalId || department.hospitalId === hospitalId));
    const nhsEmail = (email) => /^[^\s@]+@(?:nhs\.scot|nhs\.net|(?:[a-z0-9-]+\.)*nhs\.uk)$/i.test(email);
    const emailKey = (email) => String(email).trim().toLowerCase();
    const nameKey = (name) => String(name).trim().replace(/\s+/g, ' ').toLowerCase();
    const formatDate = (value) => value ? new Date(value + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    const badge = (text, tone = '') => '<span class="aa-badge' + (tone ? ' aa-badge-' + tone : '') + '">' + esc(text) + '</span>';
    const empty = (message) => '<p class="admin-empty">' + esc(message) + '</p>';
    const button = (label, action, id = '', danger = false) => '<button type="button" class="admin-button' + (danger ? ' admin-danger' : '') + '" data-account-action="' + esc(action) + '" data-id="' + esc(id) + '" data-focus="account-' + esc(action + '-' + id) + '">' + esc(label) + '</button>';
    const recordChange = (item) => { item.changedBy = context.administrator; item.changedAt = today(); };

    function log(action, detail, item) {
      if (context.log) context.log(action, detail, { ...item, ...scope(item) }, true);
    }

    function changed(message, organisationChanged = false) {
      // onChange refreshes the rest of the shell, including its leaflet department selector.
      if (context.onChange) context.onChange({ organisationChanged });
      render();
      context.notify(message);
    }

    function departmentOptions(selected = '', hospitalId = '', includeAll = false) {
      return (includeAll ? '<option value="">All departments</option>' : '<option value="">Choose a department</option>')
        + context.departments().filter((department) => (!hospitalId || department.hospitalId === hospitalId) && (includeAll || department.active))
          .map((department) => '<option value="' + esc(department.id) + '"' + (selected === department.id ? ' selected' : '') + '>'
            + esc(department.name + (hospitalId ? '' : ' · ' + hospitalFor(department)?.name)) + '</option>').join('');
    }

    function hospitalOptions(selected, includeAll = false) {
      return (includeAll ? '<option value="">All hospitals</option>' : '<option value="">Choose a hospital</option>')
        + context.hospitals().map((hospital) => '<option value="' + esc(hospital.id) + '"' + (selected === hospital.id ? ' selected' : '') + '>' + esc(hospital.name) + '</option>').join('');
    }

    function sectionMarkup(config) {
      const prefix = 'account-' + config.key;
      return '<h2>' + config.title + '</h2><p class="admin-section-intro">' + config.intro + '</p>'
        + '<div class="aa-filters"><div class="field"><label for="' + prefix + '-search">Search name or email</label><input type="search" id="' + prefix + '-search" placeholder="Name or NHS email" data-account-filter="' + config.key + '"></div>'
        + '<div class="field"><label for="' + prefix + '-department">Department</label><select id="' + prefix + '-department" data-account-filter="' + config.key + '"></select></div>'
        + (config.key === 'requests' ? '<div class="field"><label for="account-requests-status">Status</label><select id="account-requests-status" data-account-filter="requests"><option value="Pending">Pending</option><option value="">All requests</option><option value="Approved">Approved</option><option value="Rejected">Rejected</option></select></div>' : '')
        + '<button type="button" class="admin-button" data-account-clear="' + config.key + '">Clear filters</button></div>'
        + '<div class="aa-toolbar"><p class="admin-muted" id="' + prefix + '-count" role="status" aria-live="polite"></p>'
        + '<div class="aa-view-switch" role="group" aria-label="' + config.title + ' layout">'
        + ['standard', 'compressed'].map((view) => '<button type="button" class="admin-button" data-account-view="' + view + '" data-account-section="' + config.key + '" aria-controls="' + config.list + '" aria-pressed="' + (view === views[config.key]) + '">' + (view === 'standard' ? 'Standard' : 'Compressed') + '</button>').join('')
        + '</div></div><div id="' + config.list + '" class="aa-records"></div>';
    }

    function departmentsMarkup() {
      return '<div class="admin-heading"><div><h2>Departments</h2><p class="admin-muted">Create departments and manage their assigned people.</p></div>'
        + '<button type="button" class="submit-btn" id="add-department" data-account-action="add-department" data-focus="account-add-department-">Add department</button></div>'
        + '<div class="aa-filters"><div class="field"><label for="department-search">Search departments</label><input type="search" id="department-search" placeholder="Department name" data-department-filter></div>'
        + '<div class="field"><label for="hospital-filter">Hospital</label><select id="hospital-filter" data-department-filter></select></div>'
        + '<button type="button" class="admin-button" data-account-clear="departments">Clear filters</button></div>'
        + '<p class="admin-muted" id="department-count" role="status" aria-live="polite"></p><div id="department-list" class="aa-records"></div>';
    }

    function init() {
      if (mounted) return;
      const roots = [...configurations.map(({ key }) => $(key)), $('departments')];
      if (roots.some((root) => !root)) throw new Error('Account panels require #requests, #clinicians, #department-admins and #departments.');
      if (!canManage()) { roots.forEach((root) => { root.hidden = true; root.replaceChildren(); }); return; }
      configurations.forEach((config) => { $(config.key).innerHTML = sectionMarkup(config); });
      $('departments').innerHTML = departmentsMarkup();
      roots.forEach((root) => {
        root.addEventListener('click', handleClick);
        root.addEventListener('input', handleFilter);
        root.addEventListener('change', handleFilter);
      });
      mounted = true;
      render();
    }

    function refreshOptions(element, markup) {
      const previous = element.value;
      element.innerHTML = markup;
      if (Array.from(element.options).some((option) => option.value === previous)) element.value = previous;
    }

    function statuses(item, key) {
      if (key === 'requests') return badge(item.role) + badge(item.status, item.status === 'Approved' ? 'success' : item.status === 'Pending' ? 'pending' : 'neutral');
      if (key === 'clinicians') return badge('Clinician approved', 'success') + (item.isDepartmentAdmin ? badge('Department admin') : '')
        + badge(item.canDistribute ? 'Sending enabled' : 'Sending disabled', item.canDistribute ? 'success' : 'neutral');
      return badge('Department admin') + (item.isClinician ? badge('Clinician approved', 'success') : '');
    }

    function actions(item, key) {
      if (key === 'requests') return item.status === 'Pending' ? (nhsEmail(item.email) ? button('Approve request', 'approve-request', item.id) : '<span class="admin-error">NHS email required</span>') + button('Reject request', 'reject-request', item.id, true) : '';
      if (key === 'department-admins') return button('Transfer department', 'assign-user', item.id) + button('Revoke admin role', 'revoke-admin', item.id, true);
      return button('Change department', 'assign-user', item.id)
        + (!item.isDepartmentAdmin ? button('Grant admin role', 'grant-admin', item.id) : '')
        + button(item.canDistribute ? 'Disable distribution' : 'Enable distribution', 'permission', item.id)
        + button('Remove clinician approval', 'remove-clinician', item.id, true);
    }

    function note(item, key) {
      if (key === 'requests') return item.status === 'Pending' ? 'Requested access: ' + item.role : item.status + ' by ' + (item.decidedBy || 'site admin') + ' · ' + formatDate(item.decisionDate);
      return item.changedBy ? 'Updated by ' + item.changedBy + ' · ' + formatDate(item.changedAt) : '';
    }

    function standardRecord(item, key) {
      const location = scope(item);
      return '<article class="aa-card"><div class="aa-card-heading"><div><h3>' + esc(item.name) + '</h3><p class="aa-email">' + esc(item.email) + '</p></div>'
        + '<div class="aa-badges">' + statuses(item, key) + '</div></div><p class="aa-location">' + esc(location.department) + '<span>' + esc(location.hospital) + '</span></p>'
        + (note(item, key) ? '<p class="admin-muted">' + esc(note(item, key)) + '</p>' : '') + '<div class="aa-actions">' + actions(item, key) + '</div></article>';
    }

    function compressedRecords(items, config) {
      return '<table class="aa-table"><caption class="aa-sr-only">' + config.title + '</caption><thead><tr><th scope="col">Person</th><th scope="col">Department</th><th scope="col">Access / status</th><th scope="col">Actions</th></tr></thead><tbody>'
        + items.map((item) => {
          const location = scope(item);
          return '<tr><th scope="row"><strong>' + esc(item.name) + '</strong><span class="aa-email">' + esc(item.email) + '</span>'
            + (note(item, config.key) ? '<span class="aa-row-note">' + esc(note(item, config.key)) + '</span>' : '') + '</th><td data-label="Department">' + esc(location.department) + '<span class="aa-row-note">' + esc(location.hospital) + '</span></td>'
            + '<td data-label="Access / status"><div class="aa-badges">' + statuses(item, config.key) + '</div></td><td data-label="Actions"><div class="aa-actions">' + (actions(item, config.key) || 'No actions') + '</div></td></tr>';
        }).join('') + '</tbody></table>';
    }

    function renderAccounts() {
      if (!mounted) return;
      configurations.forEach((config) => {
        if (!canManage()) { $(config.list).replaceChildren(); return; }
        const prefix = 'account-' + config.key;
        refreshOptions($(prefix + '-department'), departmentOptions('', '', true));
        const search = $(prefix + '-search').value.trim().toLowerCase();
        const departmentId = $(prefix + '-department').value;
        const all = config.key === 'requests' ? context.requests() : context.users().filter((user) => config.key === 'clinicians' ? user.isClinician : user.isDepartmentAdmin);
        const filtered = all.filter((item) => (!departmentId || item.departmentId === departmentId) && (item.name + ' ' + item.email).toLowerCase().includes(search)
          && (config.key !== 'requests' || !$('account-requests-status').value || item.status === $('account-requests-status').value));
        $(prefix + '-count').textContent = filtered.length + ' of ' + all.length + (config.key === 'requests' ? ' requests' : ' people');
        $(config.list).className = 'aa-records aa-view-' + views[config.key];
        $(config.list).innerHTML = filtered.length ? (views[config.key] === 'compressed' ? compressedRecords(filtered, config) : filtered.map((item) => standardRecord(item, config.key)).join(''))
          : empty(config.key === 'requests' && !search && !departmentId && $('account-requests-status').value === 'Pending' ? 'No pending requests.' : all.length ? 'No matches. Change or clear the filters.' : 'No ' + config.title.toLowerCase() + ' yet.');
        $(config.key).querySelectorAll('[data-account-view]').forEach((control) => control.setAttribute('aria-pressed', String(control.dataset.accountView === views[config.key])));
      });
    }

    function renderDepartments() {
      if (!mounted) return;
      if (!canManage()) { $('department-list').replaceChildren(); return; }
      refreshOptions($('hospital-filter'), hospitalOptions('', true));
      const search = $('department-search').value.trim().toLowerCase();
      const filtered = context.departments().filter((item) => (!$('hospital-filter').value || item.hospitalId === $('hospital-filter').value) && item.name.toLowerCase().includes(search));
      $('department-count').textContent = filtered.length + ' of ' + context.departments().length + ' departments';
      $('department-list').innerHTML = filtered.length ? filtered.map((department) => '<article class="aa-card"><div class="aa-card-heading"><div><h3>' + esc(department.name) + '</h3><p class="admin-muted">' + esc(hospitalFor(department)?.name) + '</p></div>' + badge(department.active ? 'Active' : 'Inactive', department.active ? 'success' : 'neutral') + '</div>'
        + (department.description ? '<p class="aa-department-description">' + esc(department.description) + '</p>' : '')
        + '<dl class="aa-department-stats">' + [['Clinicians', context.users().filter((user) => user.departmentId === department.id && user.isClinician).length], ['Department admins', context.users().filter((user) => user.departmentId === department.id && user.isDepartmentAdmin).length], ['Leaflets', context.leaflets().filter((leaflet) => leaflet.departmentId === department.id).length]]
          .map(([label, count]) => '<div><dt>' + label + '</dt><dd>' + count + '</dd></div>').join('') + '</dl><div class="aa-actions">' + button('Edit department', 'edit-department', department.id) + '</div></article>').join('') : empty('No departments match. Change or clear the filters.');
    }

    function render() { renderAccounts(); renderDepartments(); }

    function reset() {
      if (!mounted) return;
      configurations.forEach(({ key }) => { views[key] = 'standard'; $('account-' + key + '-search').value = ''; $('account-' + key + '-department').value = ''; });
      $('account-requests-status').value = 'Pending';
      $('department-search').value = '';
      $('hospital-filter').value = '';
      render();
    }

    function handleFilter(event) {
      if (event.target.matches('[data-account-filter]')) renderAccounts();
      if (event.target.matches('[data-department-filter]')) renderDepartments();
    }

    function handleClick(event) {
      if (!canManage()) { context.notify('Site admin access is required.'); return; }
      const view = event.target.closest('[data-account-view]');
      if (view) { views[view.dataset.accountSection] = view.dataset.accountView; renderAccounts(); }
      const clear = event.target.closest('[data-account-clear]');
      if (clear) {
        const key = clear.dataset.accountClear;
        if (key === 'departments') { $('department-search').value = ''; $('hospital-filter').value = ''; }
        else { $('account-' + key + '-search').value = ''; $('account-' + key + '-department').value = ''; if (key === 'requests') $('account-requests-status').value = 'Pending'; }
        render();
      }
      const trigger = event.target.closest('[data-account-action]');
      if (!trigger) return;
      const action = trigger.dataset.accountAction, id = trigger.dataset.id;
      if (action === 'add-department') departmentForm();
      else if (action === 'edit-department') { const department = context.departments().find((item) => item.id === id); if (department) departmentForm(department); }
      else if (action === 'assign-user' || action === 'grant-admin') { const user = context.users().find((item) => item.id === id); if (user && (user.isClinician || user.isDepartmentAdmin)) assignmentForm(user, action === 'grant-admin'); }
      else if (action === 'approve-request' || action === 'reject-request') requestDecision(id, action === 'approve-request');
      else userDecision(id, action);
    }

    function openForm(title, body, label, submit, danger = false) {
      context.openDialog(title, '<form id="account-dialog-form" class="admin-form aa-form" novalidate>' + body
        + '<p id="account-form-error" class="admin-error" role="alert"></p><div class="admin-actions"><button type="button" class="admin-button" data-account-cancel>Cancel</button><button type="submit" class="' + (danger ? 'admin-button admin-danger' : 'submit-btn') + '">' + esc(label) + '</button></div></form>');
      const form = $('account-dialog-form');
      form.querySelector('[data-account-cancel]').addEventListener('click', () => context.dialog.close());
      form.addEventListener('input', () => { $('account-form-error').textContent = ''; form.querySelectorAll('[aria-invalid]').forEach((field) => field.removeAttribute('aria-invalid')); });
      form.addEventListener('change', () => { $('account-form-error').textContent = ''; form.querySelectorAll('[aria-invalid]').forEach((field) => field.removeAttribute('aria-invalid')); });
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        if (!canManage()) { formError('Site admin access is required.'); return; }
        if (submit(form) !== false) context.dialog.close();
      });
      return form;
    }

    function formError(message, field) {
      $('account-form-error').textContent = message;
      if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
      return false;
    }

    function departmentForm(original) {
      const selected = original?.hospitalId || $('hospital-filter').value;
      openForm(original ? 'Edit department' : 'Add department', '<div class="field"><label for="account-department-hospital">Hospital</label><select id="account-department-hospital" name="hospitalId" required' + (original ? ' disabled' : '') + ' aria-describedby="account-form-error">' + hospitalOptions(selected) + '</select></div>'
        + '<div class="field"><label for="account-department-name">Department name</label><input id="account-department-name" name="departmentName" maxlength="120" required value="' + esc(original?.name || '') + '" aria-describedby="account-form-error"></div>'
        + (original ? '<p class="admin-muted">People and leaflets stay linked when you rename a department.</p>' : ''), original ? 'Save changes' : 'Add department', (form) => {
        const nameField = form.elements.departmentName;
        const name = nameField.value.trim().replace(/\s+/g, ' ');
        const hospitalId = original ? original.hospitalId : form.elements.hospitalId.value;
        if (!context.hospitals().some((hospital) => hospital.id === hospitalId)) return formError('Choose a hospital.', form.elements.hospitalId);
        if (!name) return formError('Enter a department name.', nameField);
        if (name.length > 120) return formError('Use 120 characters or fewer.', nameField);
        if (original && !context.departments().includes(original)) return formError('This department has changed. Close this form and try again.');
        if (context.departments().some((department) => department !== original && department.hospitalId === hospitalId && nameKey(department.name) === nameKey(name))) return formError('This hospital already has a department with that name.', nameField);
        const department = original || { id: context.newId('department-new-'), hospitalId, active: true, history: [] };
        const previousName = department.name;
        department.name = name;
        department.history = department.history || [];
        if (!department.history.includes(name)) department.history.push(name);
        recordChange(department);
        if (!original) context.departments().push(department);
        log('department', original ? 'Renamed department (previous name: ' + previousName + ')' : 'Added department', { ...department, departmentId: department.id });
        // A saved department must be visible even if the old search would hide it.
        $('department-search').value = '';
        $('hospital-filter').value = hospitalId;
        changed((original ? 'Updated “' : 'Added “') + name + '” at ' + hospitalFor(department).name + '.', true);
      });
      if (original || selected) $('account-department-name').focus();
    }

    function assignmentForm(user, grantAdmin) {
      if (grantAdmin && (!user.isClinician || user.isDepartmentAdmin)) return;
      const department = departmentFor(user);
      const form = openForm(grantAdmin ? 'Grant department admin role' : 'Change department', '<p><strong>' + esc(user.name) + '</strong><br>' + esc(user.email) + '</p>'
        + '<div class="field"><label for="account-assignment-hospital">Hospital</label><select id="account-assignment-hospital" name="hospitalId" required aria-describedby="account-form-error">' + hospitalOptions(department?.hospitalId) + '</select></div>'
        + '<div class="field"><label for="account-assignment-department">Department</label><select id="account-assignment-department" name="departmentId" required aria-describedby="account-form-error">' + departmentOptions(user.departmentId, department?.hospitalId) + '</select></div>'
        + '<p class="admin-muted">' + (grantAdmin ? 'Admin access covers leaflets and sent history in this department. It does not include account approvals.' : 'All of this person’s roles move to the chosen department.')
        + ' Moving departments disables distribution until you enable it again.</p>', grantAdmin ? 'Grant admin role' : 'Save department', (currentForm) => {
        if (!context.users().includes(user) || (!user.isClinician && !user.isDepartmentAdmin) || (grantAdmin && (!user.isClinician || user.isDepartmentAdmin))) return formError('This person’s access has changed. Close this form and try again.');
        const selected = validDepartment(currentForm.elements.departmentId.value, currentForm.elements.hospitalId.value);
        if (!selected) return formError('Choose an active department in the selected hospital.', currentForm.elements.departmentId);
        const oldScope = scope(user);
        const moved = user.departmentId !== selected.id;
        if (moved) user.canDistribute = false;
        user.departmentId = selected.id;
        if (grantAdmin) user.isDepartmentAdmin = true;
        recordChange(user);
        log('permission', (grantAdmin ? 'Granted department admin role' : 'Changed department') + ' (previous department: ' + oldScope.department + ' · ' + oldScope.hospital + ')', user);
        changed(user.name + (grantAdmin ? ' is now a department admin for ' : ' moved to ') + selected.name + '.' + (moved ? ' Distribution is disabled.' : ''));
      });
      form.elements.hospitalId.addEventListener('change', () => { form.elements.departmentId.innerHTML = departmentOptions('', form.elements.hospitalId.value); });
    }

    function requestProblem(request) {
      if (!nhsEmail(request.email)) return 'An NHS email is required for approval.';
      if (!['Clinician', 'Department admin'].includes(request.role)) return 'Choose a supported account role.';
      if (!validDepartment(request.departmentId)) return 'The requested department is unavailable.';
      const existing = context.users().find((user) => emailKey(user.email) === emailKey(request.email));
      if (existing && (existing.isClinician || existing.isDepartmentAdmin)) return 'This email already has an approved account. Manage that person’s existing roles.';
      return '';
    }

    function requestDecision(id, approve) {
      const request = context.requests().find((item) => item.id === id && item.status === 'Pending');
      if (!request) return;
      const problem = approve && requestProblem(request);
      if (problem) { context.notify(problem); return; }
      const location = scope(request);
      openForm(approve ? 'Approve account request?' : 'Reject account request?', '<p><strong>' + esc(request.name) + '</strong><br>' + esc(request.email) + '</p><p>' + esc(request.role + ' · ' + location.department + ' · ' + location.hospital) + '</p>'
        + '<p class="admin-muted">' + (approve ? request.role === 'Clinician' ? 'Clinician approval starts with distribution disabled.' : 'This grants department leaflet management and sent history access. Account approvals stay with site admins.' : 'The request will stay in the request history as rejected.') + '</p>', approve ? 'Approve request' : 'Reject request', () => {
        if (!context.requests().includes(request) || request.status !== 'Pending') return formError('This request has already changed. Close this form and try again.');
        const error = approve && requestProblem(request);
        if (error) return formError(error);
        if (approve) {
          // Reuse a fully revoked identity; a new approval never duplicates its email or inherits sending permission.
          let user = context.users().find((record) => emailKey(record.email) === emailKey(request.email));
          if (!user) {
            user = { id: context.newId('user-') };
            if (context.withScope) user = context.withScope(user);
            context.users().push(user);
          }
          Object.assign(user, { name: request.name, email: request.email.trim(), departmentId: request.departmentId, isClinician: request.role === 'Clinician', isDepartmentAdmin: request.role === 'Department admin', canDistribute: false });
          recordChange(user);
        }
        Object.assign(request, { status: approve ? 'Approved' : 'Rejected', decisionDate: today(), decidedBy: context.administrator });
        log('account', approve ? 'Approved account request' : 'Rejected account request', request);
        changed(request.name + '’s request was ' + request.status.toLowerCase() + '.' + (approve && request.role === 'Clinician' ? ' Distribution is disabled.' : ''));
      }, !approve);
    }

    function userDecision(id, action) {
      const user = context.users().find((item) => item.id === id);
      if (!user) return;
      const location = scope(user);
      let title, description, label, apply;
      if (action === 'remove-clinician' && user.isClinician) {
        title = 'Remove clinician approval?'; label = 'Remove clinician approval';
        description = 'Clinician access will end. Any department admin role and distribution setting stay unchanged. Sending requires clinician approval as well as distribution permission.';
        apply = () => { if (!user.isClinician) return false; user.isClinician = false; };
      } else if (action === 'revoke-admin' && user.isDepartmentAdmin) {
        title = 'Revoke department admin role?'; label = 'Revoke admin role';
        description = 'Department management access will end. Clinician approval and distribution permission stay unchanged.';
        apply = () => { if (!user.isDepartmentAdmin) return false; user.isDepartmentAdmin = false; };
      } else if (action === 'permission' && user.isClinician) {
        const enable = !user.canDistribute;
        title = enable ? 'Enable distribution?' : 'Disable distribution?'; label = enable ? 'Enable distribution' : 'Disable distribution';
        description = enable ? 'Allow this approved clinician to send leaflets in their assigned department.' : 'Stop this clinician sending leaflets. Clinician approval and admin roles stay unchanged.';
        apply = () => { if (!user.isClinician || (enable && !validDepartment(user.departmentId))) return false; user.canDistribute = enable; };
      } else return;
      const expectedDepartment = user.departmentId;
      openForm(title, '<p><strong>' + esc(user.name) + '</strong><br>' + esc(user.email) + '</p><p>' + esc(location.department + ' · ' + location.hospital) + '</p><p class="admin-muted">' + description + '</p>', label, () => {
        if (!context.users().includes(user) || user.departmentId !== expectedDepartment || apply() === false) return formError('This person’s access has changed. Close this form and try again.');
        recordChange(user);
        log(action === 'remove-clinician' ? 'account' : 'permission', label, user);
        changed(label + ': ' + user.name + '.');
      }, action !== 'permission' || user.canDistribute);
    }

    return { init, render, renderAccounts, renderDepartments, reset };
  }

  window.PatientPigeonAdminAccounts = createAccounts;
})();
