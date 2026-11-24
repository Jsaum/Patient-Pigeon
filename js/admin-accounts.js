/* Account/department UI. The shell supplies live state getters; this module never seeds a second store. */
(function () {
  'use strict';

  function createAccounts(context) {
    const doc = context.document || document;
    const $ = (id) => doc.getElementById(id);
    const esc = (value) => String(value == null ? '' : value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
    const canManage = () => typeof context.isSiteAdmin === 'function' ? context.isSiteAdmin() : context.isSiteAdmin === true;
    const inScope = (item) => canManage() || Boolean(context.inScope?.(item));
    const configurations = [
      { key: 'requests', list: 'request-list', title: 'Admin requests', intro: 'Review requests for department admin roles.' },
      { key: 'clinicians', list: 'clinician-list', title: 'Clinicians', intro: canManage() ? 'NHS clinicians receive access automatically. Manage their department and admin roles.' : 'View your department’s clinicians and manage their access.' },
      { key: 'department-admins', list: 'department-admin-list', title: 'Department admins', intro: 'Manage who looks after each department’s leaflets and sent history.' }
    ];
    const layouts = () => ['compressed'];
    const views = Object.fromEntries(configurations.map(({ key }) => [key, layouts(key)[0]]));
    let mounted = false;
    const today = () => context.dateOffset ? context.dateOffset(0) : new Date().toISOString().slice(0, 10);
    const hospitalFor = (department) => context.hospitals().find((hospital) => hospital.id === department?.hospitalId);
    const departmentFor = (item) => context.departments().find((department) => department.id === item.departmentId);
    const scope = (item) => {
      const department = departmentFor(item);
      return { department: department?.name || 'Unassigned', hospital: hospitalFor(department)?.name || 'Unknown hospital' };
    };
    const validDepartment = (id, hospitalId) => context.departments().find((department) => department.id === id && department.active && (!hospitalId || department.hospitalId === hospitalId));
    const nhsEmail = window.PatientPigeonAccounts.isNHSEmail;
    const emailKey = (email) => String(email).trim().toLowerCase();
    const nameKey = (name) => String(name).trim().replace(/\s+/g, ' ').toLowerCase();
    const formatDate = (value) => value ? new Date(value + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    const badge = (text, tone = '') => '<span class="aa-badge' + (tone ? ' aa-badge-' + tone : '') + '">' + esc(text) + '</span>';
    const empty = (message) => '<p class="admin-empty">' + esc(message) + '</p>';
    const button = (label, action, id = '', danger = false) => '<button type="button" class="admin-button' + (danger ? ' admin-danger' : '') + '" data-account-action="' + esc(action) + '" data-id="' + esc(id) + '" data-focus="account-' + esc(action + '-' + id) + '">' + esc(label) + '</button>';
    const recordChange = (item) => { item.changedBy = context.administrator; item.changedAt = today(); };

    function log(action, detail, item) {
      if (context.log) context.log(action, detail, { ...item, ...scope(item) }, canManage());
    }

    function changed(message, organisationChanged = false) {
      // onChange refreshes the rest of the shell, including its leaflet department selector.
      if (context.onChange) context.onChange({ organisationChanged });
      render();
      context.notify(message);
    }

    function departmentOptions(selected = '', hospitalId = '', includeAll = false) {
      return (includeAll ? '<option value="">All departments</option>' : '<option value="">Choose a department</option>')
        + context.departments().filter((department) => inScope({ departmentId: department.id }) && (!hospitalId || department.hospitalId === hospitalId) && (includeAll || department.active))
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
        + (canManage() ? '<div class="field"><label for="' + prefix + '-department">Department</label><select id="' + prefix + '-department" data-account-filter="' + config.key + '"></select></div>' : '')
        + (config.key === 'clinicians' ? '<div class="field"><label for="account-clinicians-status">Access</label><select id="account-clinicians-status" data-account-filter="clinicians"><option value="">All clinicians</option><option value="active">Active</option><option value="revoked">Revoked</option></select></div>' : '')
        + (config.key === 'requests' ? '<div class="field"><label for="account-requests-status">Status</label><select id="account-requests-status" data-account-filter="requests"><option value="Pending">Pending</option><option value="">All requests</option><option value="Approved">Approved</option><option value="Rejected">Rejected</option></select></div>' : '')
        + '<button type="button" class="admin-button" data-account-clear="' + config.key + '">Clear filters</button></div>'
        + '<div class="aa-toolbar"><p class="admin-muted" id="' + prefix + '-count" role="status" aria-live="polite"></p>'
        + (layouts(config.key).length > 1 ? '<div class="aa-view-switch" role="group" aria-label="' + config.title + ' layout">'
          + layouts(config.key).map((view) => '<button type="button" class="admin-button" data-account-view="' + view + '" data-account-section="' + config.key + '" aria-controls="' + config.list + '" aria-pressed="' + (view === views[config.key]) + '">' + (view === 'standard' ? 'Standard' : 'Compressed') + '</button>').join('') + '</div>' : '')
        + '</div><div id="' + config.list + '" class="aa-records"></div>';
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
      configurations.forEach((config) => {
        if (!canManage() && config.key !== 'clinicians') { $(config.key).hidden = true; $(config.key).replaceChildren(); }
        else $(config.key).innerHTML = sectionMarkup(config);
      });
      if (canManage()) $('departments').innerHTML = departmentsMarkup();
      else { $('departments').hidden = true; $('departments').replaceChildren(); }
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
      if (key === 'clinicians') return badge(item.accessRevoked ? 'Access revoked' : 'Active', item.accessRevoked ? 'neutral' : 'success')
        + (item.isDepartmentAdmin ? badge('Department admin') : '');
      return badge('Department admin') + (item.isClinician ? badge(item.accessRevoked ? 'Clinician access revoked' : 'NHS clinician', item.accessRevoked ? 'neutral' : 'success') : '');
    }

    function actions(item, key) {
      if (key === 'requests') return item.status === 'Pending' ? (nhsEmail(item.email) ? button('Approve request', 'approve-request', item.id) : '<span class="admin-error">NHS email required</span>') + button('Reject request', 'reject-request', item.id, true) : '';
      if (key === 'department-admins') return button('Transfer department', 'assign-user', item.id) + button('Revoke admin role', 'revoke-admin', item.id, true);
      if (!canManage()) return button(item.accessRevoked ? 'Restore access' : 'Revoke access', item.accessRevoked ? 'restore-access' : 'revoke-access', item.id, !item.accessRevoked);
      return button('Change department', 'assign-user', item.id)
        + (!item.isDepartmentAdmin && !item.accessRevoked ? button('Grant admin role', 'grant-admin', item.id) : '');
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
        if (!canManage() && config.key !== 'clinicians') return;
        const prefix = 'account-' + config.key;
        if ($(prefix + '-department')) refreshOptions($(prefix + '-department'), departmentOptions('', '', true));
        const search = $(prefix + '-search').value.trim().toLowerCase();
        const departmentId = $(prefix + '-department')?.value || '';
        const status = config.key === 'clinicians' ? $('account-clinicians-status').value : '';
        const all = config.key === 'requests' ? context.requests().filter((item) => item.role === 'Department admin') : context.users().filter((user) => inScope(user) && (config.key === 'clinicians' ? user.isClinician : user.isDepartmentAdmin));
        const filtered = all.filter((item) => (!departmentId || item.departmentId === departmentId) && (item.name + ' ' + item.email).toLowerCase().includes(search)
          && (!status || Boolean(item.accessRevoked) === (status === 'revoked'))
          && (config.key !== 'requests' || !$('account-requests-status').value || item.status === $('account-requests-status').value));
        $(prefix + '-count').textContent = filtered.length + ' of ' + all.length + (config.key === 'requests' ? ' requests' : ' people');
        $(config.list).className = 'aa-records aa-view-' + views[config.key];
        $(config.list).innerHTML = filtered.length ? (views[config.key] === 'compressed' ? compressedRecords(filtered, config) : filtered.map((item) => standardRecord(item, config.key)).join(''))
          : empty(config.key === 'requests' && !search && !departmentId && $('account-requests-status').value === 'Pending' ? 'No pending requests.' : all.length ? 'No matches. Change or clear the filters.' : 'No ' + config.title.toLowerCase() + ' yet.');
        $(config.key).querySelectorAll('[data-account-view]').forEach((control) => control.setAttribute('aria-pressed', String(control.dataset.accountView === views[config.key])));
      });
    }

    function renderDepartments() {
      if (!mounted || !canManage()) return;
      refreshOptions($('hospital-filter'), hospitalOptions('', true));
      const search = $('department-search').value.trim().toLowerCase();
      const filtered = context.departments().filter((item) => (!$('hospital-filter').value || item.hospitalId === $('hospital-filter').value) && item.name.toLowerCase().includes(search));
      $('department-count').textContent = filtered.length + ' of ' + context.departments().length + ' departments';
      $('department-list').innerHTML = filtered.length ? filtered.map((department) => '<article class="aa-card"><div class="aa-card-heading"><div><h3>' + esc(department.name) + '</h3><p class="admin-muted">' + esc(hospitalFor(department)?.name) + '</p></div>' + badge(department.active ? 'Active' : 'Inactive', department.active ? 'success' : 'neutral') + '</div>'
        + (department.description ? '<p class="aa-department-description">' + esc(department.description) + '</p>' : '')
        + '<dl class="aa-department-stats">' + [['Active clinicians', context.users().filter((user) => user.departmentId === department.id && user.isClinician && !user.accessRevoked).length], ['Department admins', context.users().filter((user) => user.departmentId === department.id && user.isDepartmentAdmin).length], ['Leaflets', context.leaflets().filter((leaflet) => leaflet.departmentId === department.id).length]]
          .map(([label, count]) => '<div><dt>' + label + '</dt><dd>' + count + '</dd></div>').join('') + '</dl><div class="aa-actions">' + button('Edit department', 'edit-department', department.id) + '</div></article>').join('') : empty('No departments match. Change or clear the filters.');
    }

    function render() { renderAccounts(); renderDepartments(); }

    function reset() {
      if (!mounted) return;
      configurations.forEach(({ key }) => { views[key] = layouts(key)[0]; if ($('account-' + key + '-search')) $('account-' + key + '-search').value = ''; if ($('account-' + key + '-department')) $('account-' + key + '-department').value = ''; });
      $('account-clinicians-status').value = '';
      if (canManage()) { $('account-requests-status').value = 'Pending'; $('department-search').value = ''; $('hospital-filter').value = ''; }
      render();
    }

    function handleFilter(event) {
      if (event.target.matches('[data-account-filter]')) renderAccounts();
      if (event.target.matches('[data-department-filter]')) renderDepartments();
    }

    function handleClick(event) {
      const view = event.target.closest('[data-account-view]');
      if (view && layouts(view.dataset.accountSection).includes(view.dataset.accountView)) { views[view.dataset.accountSection] = view.dataset.accountView; renderAccounts(); }
      const clear = event.target.closest('[data-account-clear]');
      if (clear) {
        const key = clear.dataset.accountClear;
        if (key === 'departments') { $('department-search').value = ''; $('hospital-filter').value = ''; }
        else { $('account-' + key + '-search').value = ''; if ($('account-' + key + '-department')) $('account-' + key + '-department').value = ''; if (key === 'requests') $('account-requests-status').value = 'Pending'; if (key === 'clinicians') $('account-clinicians-status').value = ''; }
        render();
      }
      const trigger = event.target.closest('[data-account-action]');
      if (!trigger) return;
      const action = trigger.dataset.accountAction, id = trigger.dataset.id;
      if (action === 'revoke-access' || action === 'restore-access') { userDecision(id, action); return; }
      if (!canManage()) { context.notify('Site admin access is required.'); return; }
      if (action === 'add-department') departmentForm();
      else if (action === 'edit-department') { const department = context.departments().find((item) => item.id === id); if (department) departmentForm(department); }
      else if (action === 'assign-user' || action === 'grant-admin') { const user = context.users().find((item) => item.id === id); if (user && (user.isClinician || user.isDepartmentAdmin)) assignmentForm(user, action === 'grant-admin'); }
      else if (action === 'approve-request' || action === 'reject-request') requestDecision(id, action === 'approve-request');
      else userDecision(id, action);
    }

    function openForm(title, body, label, submit, danger = false, allowed = canManage) {
      context.openDialog(title, '<form id="account-dialog-form" class="admin-form aa-form" novalidate>' + body
        + '<p id="account-form-error" class="admin-error" role="alert"></p><div class="admin-actions"><button type="button" class="admin-button" data-account-cancel>Cancel</button><button type="submit" class="' + (danger ? 'admin-button admin-danger' : 'submit-btn') + '">' + esc(label) + '</button></div></form>');
      const form = $('account-dialog-form');
      form.querySelector('[data-account-cancel]').addEventListener('click', () => context.dialog.close());
      form.addEventListener('input', () => { $('account-form-error').textContent = ''; form.querySelectorAll('[aria-invalid]').forEach((field) => field.removeAttribute('aria-invalid')); });
      form.addEventListener('change', () => { $('account-form-error').textContent = ''; form.querySelectorAll('[aria-invalid]').forEach((field) => field.removeAttribute('aria-invalid')); });
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        if (!allowed()) { formError('You no longer have permission to make this change.'); return; }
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
      if (grantAdmin && (!user.isClinician || user.isDepartmentAdmin || user.accessRevoked)) return;
      const department = departmentFor(user);
      const form = openForm(grantAdmin ? 'Grant department admin role' : 'Change department', '<p><strong>' + esc(user.name) + '</strong><br>' + esc(user.email) + '</p>'
        + '<div class="field"><label for="account-assignment-hospital">Hospital</label><select id="account-assignment-hospital" name="hospitalId" required aria-describedby="account-form-error">' + hospitalOptions(department?.hospitalId) + '</select></div>'
        + '<div class="field"><label for="account-assignment-department">Department</label><select id="account-assignment-department" name="departmentId" required aria-describedby="account-form-error">' + departmentOptions(user.departmentId, department?.hospitalId) + '</select></div>'
        + '<p class="admin-muted">' + (grantAdmin ? 'Admin access covers leaflets, clinicians and sent history in this department.' : 'All of this person’s roles move to the chosen department. Revoked clinician access stays revoked.')
        + '</p>', grantAdmin ? 'Grant admin role' : 'Save department', (currentForm) => {
        if (!context.users().includes(user) || (!user.isClinician && !user.isDepartmentAdmin) || (grantAdmin && (!user.isClinician || user.isDepartmentAdmin || user.accessRevoked))) return formError('This person’s access has changed. Close this form and try again.');
        const selected = validDepartment(currentForm.elements.departmentId.value, currentForm.elements.hospitalId.value);
        if (!selected) return formError('Choose an active department in the selected hospital.', currentForm.elements.departmentId);
        const oldScope = scope(user);
        user.departmentId = selected.id;
        if (grantAdmin) user.isDepartmentAdmin = true;
        recordChange(user);
        log('permission', (grantAdmin ? 'Granted department admin role' : 'Changed department') + ' (previous department: ' + oldScope.department + ' · ' + oldScope.hospital + ')', user);
        changed(user.name + (grantAdmin ? ' is now a department admin for ' : ' moved to ') + selected.name + '.');
      });
      form.elements.hospitalId.addEventListener('change', () => { form.elements.departmentId.innerHTML = departmentOptions('', form.elements.hospitalId.value); });
    }

    function requestProblem(request) {
      if (!nhsEmail(request.email)) return 'An NHS email is required for approval.';
      if (request.role !== 'Department admin') return 'Only department admin roles require approval.';
      if (!validDepartment(request.departmentId)) return 'The requested department is unavailable.';
      const existing = context.users().find((user) => emailKey(user.email) === emailKey(request.email));
      if (existing?.accessRevoked) return 'Clinician access is revoked. The department admin must restore it before an admin role can be granted.';
      if (existing?.isDepartmentAdmin) return 'This email already has a department admin role. Manage the existing assignment.';
      return '';
    }

    function requestDecision(id, approve) {
      const request = context.requests().find((item) => item.id === id && item.status === 'Pending' && item.role === 'Department admin');
      if (!request) return;
      const problem = approve && requestProblem(request);
      if (problem) { context.notify(problem); return; }
      const location = scope(request);
      openForm(approve ? 'Approve department admin request?' : 'Reject department admin request?', '<p><strong>' + esc(request.name) + '</strong><br>' + esc(request.email) + '</p><p>' + esc(request.role + ' · ' + location.department + ' · ' + location.hospital) + '</p>'
        + '<p class="admin-muted">' + (approve ? 'Grant department leaflet, clinician and sent history management. NHS clinician access is automatic.' : 'The request will stay in the request history as rejected.') + '</p>', approve ? 'Approve request' : 'Reject request', () => {
        if (!context.requests().includes(request) || request.status !== 'Pending') return formError('This request has already changed. Close this form and try again.');
        const error = approve && requestProblem(request);
        if (error) return formError(error);
        if (approve) {
          // An admin role is separate from automatic NHS clinician access.
          let user = context.users().find((record) => emailKey(record.email) === emailKey(request.email));
          if (!user) {
            user = { id: context.newId('user-') };
            if (context.withScope) user = context.withScope(user);
            context.users().push(user);
          }
          Object.assign(user, { name: request.name, email: request.email.trim(), departmentId: request.departmentId, isClinician: true, isDepartmentAdmin: true, canDistribute: true, accessRevoked: false });
          recordChange(user);
        }
        Object.assign(request, { status: approve ? 'Approved' : 'Rejected', decisionDate: today(), decidedBy: context.administrator });
        log('account', approve ? 'Approved department admin request' : 'Rejected department admin request', request);
        changed(request.name + '’s department admin request was ' + request.status.toLowerCase() + '.');
      }, !approve);
    }

    function userDecision(id, action) {
      const user = context.users().find((item) => item.id === id);
      if (!user) return;
      const accessAction = action === 'revoke-access' || action === 'restore-access';
      const allowed = () => accessAction ? !canManage() && inScope(user) && user.isClinician : canManage();
      if (!allowed()) { context.notify('You do not have permission to change this person’s access.'); return; }
      const location = scope(user);
      let title, description, label, apply;
      if (accessAction && user.isClinician) {
        const revoke = action === 'revoke-access';
        if (Boolean(user.accessRevoked) === revoke) return;
        title = revoke ? 'Revoke clinician access?' : 'Restore clinician access?'; label = revoke ? 'Revoke access' : 'Restore access';
        description = revoke ? 'This clinician will no longer be able to open the clinician portal or send leaflets. Signing in again will not restore access.' : 'This clinician will be able to use the clinician portal and send leaflets again.';
        if (user.isDepartmentAdmin) description += ' Their department admin role is managed separately by a site admin.';
        apply = () => { if (Boolean(user.accessRevoked) === revoke) return false; user.accessRevoked = revoke; user.canDistribute = !revoke; };
      } else if (action === 'revoke-admin' && user.isDepartmentAdmin) {
        title = 'Revoke department admin role?'; label = 'Revoke admin role';
        description = 'Department management access will end. Clinician access stays unchanged.';
        apply = () => { if (!user.isDepartmentAdmin) return false; user.isDepartmentAdmin = false; };
      } else return;
      const expectedDepartment = user.departmentId;
      openForm(title, '<p><strong>' + esc(user.name) + '</strong><br>' + esc(user.email) + '</p><p>' + esc(location.department + ' · ' + location.hospital) + '</p><p class="admin-muted">' + description + '</p>', label, () => {
        if (!context.users().includes(user) || user.departmentId !== expectedDepartment || apply() === false) return formError('This person’s access has changed. Close this form and try again.');
        recordChange(user);
        log(accessAction ? 'account' : 'permission', label, user);
        changed(label + ': ' + user.name + '.');
      }, action !== 'restore-access', allowed);
    }

    return { init, render, renderAccounts, renderDepartments, reset };
  }

  window.PatientPigeonAdminAccounts = createAccounts;
})();
