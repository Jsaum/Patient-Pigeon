(function () {
  'use strict';

  let role;
  try { role = sessionStorage.getItem('patient-pigeon-admin-role'); } catch (_) { /* Sign in again. */ }
  if (!['site', 'department'].includes(role)) {
    window.location.replace('login.html');
    return;
  }
  const isSiteAdmin = role === 'site';
  const administrator = isSiteAdmin ? 'Alex Morgan (site admin)' : 'Jordan Reid (department admin)';
  const restrictedSections = ['requests', 'clinicians', 'department-admins', 'departments', 'settings'];
  const jordan = () => users.find((item) => item.id === 'user-jordan');
  const inDepartment = (item) => Boolean(jordan()?.isDepartmentAdmin) && (item.departmentId
    ? item.departmentId === jordan().departmentId
    : item.hospital === jordan().hospital && departments.find((department) => department.id === jordan().departmentId)?.history.includes(item.department));
  const inScope = (item) => Boolean(item) && (isSiteAdmin || inDepartment(item));
  const $ = (id) => document.getElementById(id);
  const dialog = $('admin-dialog');
  const hospitals = ['Aberdeen Royal Infirmary', 'Raigmore Hospital', 'Ninewells Hospital'];
  const hospitalRecords = hospitals.map((name, index) => ({ id: 'hospital-' + (index + 1), name }));
  let departments;
  let leaflets;
  let requests;
  let users;
  let originalLeaflets;
  let nextId;
  let support;
  let returnFocus;
  let managedLeafletId = null;
  let managerReturnAction = null;
  let leafletView = 'grid';
  const expandedLeaflets = new Set();
  const maxPdfSize = 20 * 1024 * 1024;

  function departmentFor(item) {
    return departments.find((department) => department.id === item.departmentId);
  }

  // Relationships use IDs; labels are resolved so renaming keeps every linked record intact.
  function withScope(item) {
    return Object.defineProperties(item, {
      hospital: { get() { return hospitalRecords.find((hospital) => hospital.id === departmentFor(this)?.hospitalId)?.name || ''; }, enumerable: true, configurable: true },
      department: { get() { return departmentFor(this)?.name || ''; }, enumerable: true, configurable: true }
    });
  }

  function migrateScope(item) {
    const hospital = hospitalRecords.find((record) => record.name === item.hospital);
    const department = departments.find((record) => record.hospitalId === hospital?.id && record.name === item.department);
    const { hospital: unusedHospital, department: unusedDepartment, ...record } = item;
    return withScope({ ...record, departmentId: department.id });
  }

  // Leaflet and account state stays on this page; delivery snapshots use tab session storage.
  function dateOffset(days) {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  }

  function seed() {
    if (leaflets) leaflets.forEach(releasePdf);
    expandedLeaflets.clear();
    const departmentNames = ['Emergency Department (ED)', 'Rheumatology', 'SAC'];
    const departmentDetails = [
      { description: 'Patient advice for injuries, urgent treatment and recovery after an emergency visit.', contact: 'Emergency department team' },
      { description: 'Information about joint conditions, rheumatology medicines and ongoing care.', contact: 'Rheumatology team' },
      { description: 'Appointment preparation, clinic information and follow-up advice.', contact: 'SAC team' }
    ];
    departments = hospitalRecords.flatMap((hospital, hospitalIndex) => departmentNames.map((name, index) => ({
      id: 'department-' + (hospitalIndex * 3 + index + 1), hospitalId: hospital.id, name, active: true, history: [name],
      ...departmentDetails[index], sample: true
    })));
    const records = [
      ['Head injury: advice for adults', hospitals[0], departmentNames[0], 'Published', 'Reviewed', 120],
      ['Ankle injury: patient information', hospitals[0], departmentNames[0], 'Published', 'Reviewed', 90],
      ['Methotrexate: patient information', hospitals[0], departmentNames[1], 'Published', 'Outdated', -10],
      ['Preparing for your appointment', hospitals[1], departmentNames[2], 'Draft', 'Pending review', 60],
      ['After your hospital visit', hospitals[2], departmentNames[0], 'Published', 'Pending review', 90],
      ['Wrist injury: patient information', hospitals[1], departmentNames[0], 'Archived', 'Reviewed', 180]
    ];
    leaflets = records.map((item, index) => ({
      id: 'leaflet-' + (index + 1), imageId: '', title: item[0], hospital: item[1], department: item[2],
      publication: item[3], review: item[4], reviewDate: dateOffset(item[5]),
      reference: 'DEMO-PIL-' + String(index + 1).padStart(3, '0'),
      pdf: { name: 'demo-leaflet.pdf', url: '../../assets/demo-leaflet.pdf', local: false },
      reviewer: item[4] === 'Pending review' ? '' : 'Dr Taylor Reid (sample reviewer)',
      approvalDate: item[4] === 'Pending review' ? '' : dateOffset(-60)
    })).map(migrateScope);
    originalLeaflets = leaflets.map((item) => ({ ...item }));
    requests = [
      { id: 'request-1', name: 'Dr Jamie Campbell', email: 'jamie.campbell@nhs.scot', hospital: hospitals[0], department: departmentNames[0], role: 'Clinician', status: 'Pending' },
      { id: 'request-2', name: 'Sam Fraser', email: 'sam.fraser@nhs.scot', hospital: hospitals[1], department: departmentNames[1], role: 'Clinician', status: 'Pending' },
      { id: 'request-3', name: 'Dr Ailsa Grant', email: 'ailsa.grant@nhs.scot', hospital: hospitals[0], department: departmentNames[1], role: 'Department admin', status: 'Pending' }
    ].map(migrateScope);
    users = [
      { id: 'clinician-1', name: 'Dr Rowan Stewart', email: 'rowan.stewart@nhs.scot', departmentId: 'department-1', isClinician: true, isDepartmentAdmin: false, canDistribute: true },
      { id: 'clinician-2', name: 'Ellis Murray', email: 'ellis.murray@nhs.scot', departmentId: 'department-9', isClinician: true, isDepartmentAdmin: false, canDistribute: false },
      { id: 'user-jordan', name: 'Jordan Reid', email: 'jordan.reid@nhs.scot', departmentId: 'department-1', isClinician: false, isDepartmentAdmin: true, canDistribute: false }
    ].map(withScope);
    nextId = 7;
  }

  // Escape user-supplied fields wherever markup is needed. Reference URLs use a
  // separate protocol allowlist; arbitrary document codes are displayed as text.
  function escape(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
  }

  function formatDate(value) {
    if (!value) return 'Not yet recorded';
    return new Date(value + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function reviewState(leaflet) {
    return leaflet.reviewDate <= dateOffset(0) ? 'Outdated' : leaflet.review;
  }

  function eligible(leaflet) {
    return leaflet.publication === 'Published' && reviewState(leaflet) === 'Reviewed';
  }

  function badge(label) {
    const tone = ['Reviewed', 'Approved', 'Enabled'].includes(label) ? 'success'
      : ['Outdated', 'Pending review', 'Pending'].includes(label) ? 'warning'
        : ['Archived', 'Rejected', 'Disabled'].includes(label) ? 'neutral' : '';
    return '<span class="admin-badge admin-badge-' + tone + '">' + escape(label) + '</span>';
  }

  function action(label, name, id, danger) {
    return '<button type="button" class="admin-button' + (danger ? ' admin-danger' : '') + '" data-action="' + name + '" data-id="' + id + '" data-focus="' + name + '-' + id + '">' + label + '</button>';
  }

  function metadata(entries) {
    return '<dl class="admin-metadata">' + entries.map(([label, value]) => '<div><dt>' + escape(label) + '</dt><dd>' + escape(value) + '</dd></div>').join('') + '</dl>';
  }

  function reviewMetadata(leaflet) {
    return metadata([
      ['PDF file', leaflet.pdf.name], ['Document reference', leaflet.reference || 'Not supplied'], ['Reviewer', leaflet.reviewer || 'Awaiting review'],
      ['Approval date', formatDate(leaflet.approvalDate)], ['Next review', formatDate(leaflet.reviewDate)],
      ['Demo distribution', eligible(leaflet) ? 'Eligible' : 'Unavailable'], ['Review state', reviewState(leaflet)]
    ]);
  }

  function notify(message) {
    $('admin-feedback').textContent = message;
  }

  function setSection(name, focus) {
    if (!isSiteAdmin && restrictedSections.includes(name)) {
      notify('Only site admins can manage NHS account approvals and permissions.');
      return;
    }
    // Populate these panels whenever they open, including when returning to a
    // tab after the sample data or simulated deliveries have changed.
    if (name === 'departments') renderDepartments();
    if (name === 'reports' || name === 'images') support.render();
    document.querySelectorAll('[data-section]').forEach((tab) => {
      const selected = tab.dataset.section === name;
      tab.setAttribute('aria-selected', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      $(tab.dataset.section).hidden = !selected;
    });
    if (focus) $('tab-' + name).focus();
  }

  function clearFilters() {
    $('leaflet-search').value = '';
    $('department-filter').value = isSiteAdmin ? '' : jordan().departmentId;
    $('status-filter').value = 'active';
    $('review-filter').value = '';
  }

  function renderOverview() {
    const active = leaflets.filter((item) => inScope(item) && item.publication !== 'Archived');
    const stats = [
      [active.length, 'Active leaflets', 'Draft + published', 'active'],
      [active.filter((item) => reviewState(item) !== 'Reviewed').length, 'Items needing review', 'Pending review + outdated', 'review'],
      isSiteAdmin ? [requests.filter((item) => item.status === 'Pending').length, 'Pending account requests', 'Individual approval required', 'requests']
        : [window.PatientPigeonDeliveries.list().filter(inScope).length, 'Leaflets sent', 'Simulated sends + QR generation', 'sent']
    ];
    $('admin-stats').innerHTML = stats.map(([count, title, note, target]) => '<button type="button" class="admin-stat" data-stat="' + target + '"><strong>' + count + '</strong><span>' + title + '</span><small>' + note + ' →</small></button>').join('');
  }

  function leafletActions(item, includePreview = true) {
    return (includePreview ? action('View PDF', 'preview', item.id) : '')
      + (item.publication === 'Archived' ? action('Restore as draft', 'restore', item.id) : action('Edit / replace PDF', 'edit', item.id)
        + action('Review / approve', 'review', item.id)
        + (reviewState(item) !== 'Outdated' ? action('Mark outdated', 'outdated', item.id) : '')
        + action('Archive', 'archive', item.id))
      + action('Remove leaflet', 'remove', item.id, true);
  }

  function leafletCardContent(item, grid) {
    return (support.imageMarkup(item.imageId, 'card-img admin-leaflet-image') || '<span class="card-img card-img-empty admin-pdf-cover" aria-hidden="true">'
      + '<svg viewBox="0 0 40 48" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 2h16l10 10v34H8z"/><path d="M24 2v12h10M13 24h16M13 31h16M13 38h10"/></svg></span>')
      + '<span class="card-body"><span class="card-title">' + escape(item.title) + '</span><span class="card-text">' + escape(item.hospital) + ' · ' + escape(item.department) + '</span>'
      + '<span class="admin-badges">' + badge('PDF') + badge(item.publication) + badge(reviewState(item)) + '</span>'
      + (grid ? '<span class="admin-manage-hint">Manage leaflet</span>'
        : '<span class="admin-expand-hint"><span><span class="admin-expand-label">Show options</span><span class="admin-collapse-label">Hide options</span></span></span>')
      + '</span>';
  }

  function renderLeaflets() {
    // Keep disclosure state when filters or management actions rebuild the list.
    $('leaflet-list').querySelectorAll('details[data-leaflet]').forEach((details) => {
      if (details.open && leaflets.some((item) => item.id === details.dataset.leaflet)) expandedLeaflets.add(details.dataset.leaflet);
      else expandedLeaflets.delete(details.dataset.leaflet);
    });
    const search = $('leaflet-search').value.trim().toLowerCase();
    const department = $('department-filter').value;
    const status = $('status-filter').value;
    const review = $('review-filter').value;
    const filtered = leaflets.filter((item) => inScope(item) && item.title.toLowerCase().includes(search)
      && (!department || item.departmentId === department)
      && (status === 'all' || (status === 'active' ? item.publication !== 'Archived' : item.publication === status))
      && (!review || (review === 'needs-review' ? reviewState(item) !== 'Reviewed' : reviewState(item) === review)));
    $('leaflet-count').textContent = filtered.length + ' of ' + leaflets.filter(inScope).length + ' sample leaflets';
    $('leaflet-list').innerHTML = filtered.length ? filtered.map((item) => {
      if (leafletView === 'grid') {
        return '<article class="grid-box"><div class="card admin-leaflet-card" data-leaflet="' + item.id + '">'
          + '<button type="button" class="admin-leaflet-summary admin-grid-card" data-action="manage" data-id="' + item.id + '" data-focus="manage-' + item.id + '" aria-haspopup="dialog" aria-controls="admin-dialog" aria-label="Manage ' + escape(item.title) + '">'
          + leafletCardContent(item, true) + '</button></div></article>';
      }
      return '<article class="grid-box"><details class="card admin-leaflet-card" data-leaflet="' + item.id + '"' + (expandedLeaflets.has(item.id) ? ' open' : '') + '>'
        + '<summary class="admin-leaflet-summary" data-focus="summary-' + item.id + '">' + leafletCardContent(item, false) + '</summary>'
        + '<div class="admin-leaflet-options">' + reviewMetadata(item) + '<div class="admin-actions">' + leafletActions(item) + '</div></div></details></article>';
    }).join('') : '<p class="admin-empty">No leaflets match these filters. Try another title or clear the filters.</p>';
    $('leaflet-list').className = leafletView === 'grid' ? 'grid admin-leaflets-grid' : 'admin-leaflets-compressed';
    $('leaflet-view-help').textContent = leafletView === 'grid' ? 'Select a card to open its PDF and management options.' : 'Expand a row to see its details and management options.';
    document.querySelectorAll('[data-leaflet-view]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.leafletView === leafletView));
    });
  }

  function setLeafletView(view) {
    if (view === leafletView) return;
    leafletView = view;
    renderLeaflets();
  }

  function nhsEmail(email) {
    return /^[^\s@]+@(?:nhs\.scot|nhs\.net|(?:[a-z0-9-]+\.)*nhs\.uk)$/i.test(email);
  }

  function accountHeading(item) {
    return '<div><h3>' + escape(item.name) + '</h3><p>' + escape(item.email) + '</p><p class="admin-muted">' + escape(item.hospital) + ' · ' + escape(item.department) + '</p></div>';
  }

  function renderAccounts() {
    if (!isSiteAdmin) {
      ['request-list', 'clinician-list', 'department-admin-list'].forEach((id) => $(id).replaceChildren());
      return;
    }
    const clinicians = users.filter((item) => item.isClinician);
    const departmentAdmins = users.filter((item) => item.isDepartmentAdmin);
    const pending = requests.filter((item) => item.status === 'Pending').length;
    $('request-list').innerHTML = (pending ? '' : '<p class="admin-empty">No pending account requests.</p>') + requests.map((item) => '<article class="admin-record"><div class="admin-record-top">' + accountHeading(item) + '<div class="admin-badges">' + badge(item.role) + badge(item.status) + '</div></div>'
      + (item.status === 'Pending' ? '<div class="admin-actions">' + (nhsEmail(item.email) ? action('Approve ' + item.role.toLowerCase(), 'approve-request', item.id) : '<p class="admin-error">An NHS email is required for approval.</p>') + action('Reject request', 'reject-request', item.id, true) + '</div>' : '<p class="admin-muted">' + escape(item.status + ' by ' + item.decidedBy + ' · ' + formatDate(item.decisionDate)) + '</p>') + '</article>').join('');
    $('clinician-list').innerHTML = clinicians.length ? clinicians.map((item) => '<article class="admin-record"><div class="admin-record-top">' + accountHeading(item) + '<div class="admin-badges">' + badge('Approved clinician') + (item.isDepartmentAdmin ? badge('Department admin') : '') + '</div></div><p class="admin-muted">Simulated distribution permission: <strong>' + (item.canDistribute ? 'Enabled' : 'Disabled') + '</strong></p>' + assignmentNote(item) + '<div class="admin-actions">' + action('Change department', 'assign-user', item.id) + (!item.isDepartmentAdmin ? action('Grant department admin', 'grant-admin', item.id) : '') + action(item.canDistribute ? 'Revoke distribution' : 'Enable distribution', 'permission', item.id, item.canDistribute) + '</div></article>').join('') : '<p class="admin-empty">No approved clinicians yet.</p>';
    $('department-admin-list').innerHTML = departmentAdmins.length ? departmentAdmins.map((item) => '<article class="admin-record"><div class="admin-record-top">' + accountHeading(item) + badge('Department admin') + '</div><p class="admin-muted">Department leaflet management and sent history only. NHS email approval is unavailable.</p>' + assignmentNote(item) + '<div class="admin-actions">' + action('Transfer department', 'assign-user', item.id) + action('Revoke admin role', 'revoke-admin', item.id, true) + '</div></article>').join('') : '<p class="admin-empty">No approved department admins yet.</p>';
  }

  function assignmentNote(item) {
    return item.changedBy ? '<p class="admin-muted">Last changed by ' + escape(item.changedBy) + ' · ' + formatDate(item.changedAt) + '</p>' : '';
  }

  function recordChange(item) {
    item.changedBy = administrator;
    item.changedAt = dateOffset(0);
  }

  function departmentOptions(hospitalId, selected) {
    return departments.filter((item) => item.active && (!hospitalId || item.hospitalId === hospitalId) && (isSiteAdmin || item.id === jordan().departmentId))
      .map((item) => '<option value="' + item.id + '"' + (selected === item.id ? ' selected' : '') + '>' + escape(item.name + (!hospitalId ? ' · ' + hospitalRecords.find((hospital) => hospital.id === item.hospitalId).name : '')) + '</option>').join('');
  }

  function scopeFields(prefix, departmentId) {
    const hospitalId = departments.find((item) => item.id === departmentId)?.hospitalId || hospitalRecords[0].id;
    const choices = isSiteAdmin ? hospitalRecords : hospitalRecords.filter((item) => item.id === hospitalId);
    return '<div class="field"><label for="' + prefix + '-hospital">Hospital</label><select id="' + prefix + '-hospital" name="hospitalId" required>'
      + choices.map((item) => '<option value="' + item.id + '"' + (item.id === hospitalId ? ' selected' : '') + '>' + escape(item.name) + '</option>').join('') + '</select></div>'
      + '<div class="field"><label for="' + prefix + '-department">Department</label><select id="' + prefix + '-department" name="departmentId" required>'
      + departmentOptions(hospitalId, departmentId) + '</select></div>';
  }

  function bindScopeFields(prefix) {
    $(prefix + '-hospital').addEventListener('change', () => {
      $(prefix + '-department').innerHTML = departmentOptions($(prefix + '-hospital').value);
    });
  }

  function validDepartment(departmentId, hospitalId) {
    return departments.some((item) => item.id === departmentId && item.active && (!hospitalId || item.hospitalId === hospitalId));
  }

  function renderDepartments() {
    if (!isSiteAdmin) { $('department-list').replaceChildren(); return; }
    const search = $('department-search').value.trim().toLowerCase();
    const hospitalId = $('hospital-filter').value;
    const filtered = departments.filter((item) => (!hospitalId || item.hospitalId === hospitalId) && item.name.toLowerCase().includes(search));
    $('department-count').textContent = filtered.length + ' of ' + departments.length + ' departments';
    $('department-list').innerHTML = filtered.length ? filtered.map((item) => '<article class="admin-record"><div class="admin-record-top"><div><h3>' + escape(item.name) + '</h3><p class="admin-muted">' + escape(hospitalRecords.find((hospital) => hospital.id === item.hospitalId).name) + '</p></div>' + badge('Active') + '</div>'
      + (item.description ? '<p>' + escape(item.description) + '</p><p class="admin-muted">Contact: ' + escape(item.contact) + ' · Sample department</p>' : '')
      + metadata([['Clinicians', users.filter((user) => user.departmentId === item.id && user.isClinician).length], ['Department admins', users.filter((user) => user.departmentId === item.id && user.isDepartmentAdmin).length], ['Leaflets', leaflets.filter((leaflet) => leaflet.departmentId === item.id).length]])
      + assignmentNote(item) + '<div class="admin-actions">' + action('Edit department', 'edit-department', item.id) + '</div></article>').join('') : '<p class="admin-empty">No departments match these filters.</p>';
  }

  function departmentForm(item) {
    if (!isSiteAdmin) return;
    openDialog(item ? 'Edit department' : 'Add department', '<form id="department-form" class="admin-form" novalidate>'
      + '<div class="field"><label for="department-hospital">Hospital</label><select id="department-hospital" required' + (item ? ' disabled' : '') + '>'
      + hospitalRecords.map((hospital) => '<option value="' + hospital.id + '"' + (hospital.id === (item?.hospitalId || $('hospital-filter').value) ? ' selected' : '') + '>' + escape(hospital.name) + '</option>').join('') + '</select></div>'
      + '<div class="field"><label for="department-name">Department name</label><input id="department-name" required maxlength="120" value="' + escape(item?.name || '') + '" aria-describedby="department-error"></div>'
      + (item ? '<p class="admin-muted">Renaming keeps assigned people and leaflets linked. The hospital stays the same.</p>' : '')
      + '<p id="department-error" class="admin-error" role="alert"></p><div class="admin-actions"><button type="button" class="admin-button" data-cancel>Cancel</button><button type="submit" class="submit-btn">Save department</button></div></form>');
    $('department-form').addEventListener('submit', (event) => {
      event.preventDefault();
      if (!isSiteAdmin) return;
      const name = $('department-name').value.trim();
      const hospitalId = item ? item.hospitalId : $('department-hospital').value;
      const duplicate = departments.some((department) => department.id !== item?.id && department.hospitalId === hospitalId && department.name.toLowerCase() === name.toLowerCase());
      if (!name || name.length > 120 || duplicate || !hospitalRecords.some((hospital) => hospital.id === hospitalId)) {
        $('department-error').textContent = duplicate ? 'This hospital already has a department with that name.' : 'Choose a hospital and enter a department name (up to 120 characters).';
        $('department-name').setAttribute('aria-invalid', 'true');
        $('department-name').focus();
        return;
      }
      const department = item || { id: 'department-new-' + nextId++, hospitalId, active: true, history: [] };
      const previousName = item?.name;
      department.name = name;
      if (!department.history.includes(name)) department.history.push(name);
      recordChange(department);
      if (!item) departments.push(department);
      support.log('department', item ? 'Edited department (previous name: ' + previousName + ')' : 'Added department', { name, departmentId: department.id, hospital: hospitalRecords.find((h) => h.id === hospitalId).name, department: name });
      refreshDepartmentFilter();
      render();
      notify('Department “' + name + '” ' + (item ? 'updated' : 'added') + '.');
      dialog.close();
    });
  }

  function assignmentForm(user, grantAdmin) {
    if (!isSiteAdmin) return;
    openDialog(grantAdmin ? 'Grant department admin' : 'Change department', '<form id="assignment-form" class="admin-form" novalidate><p>' + escape(user.name) + ' · ' + escape(user.email) + '</p>'
      + scopeFields('assign', user.departmentId)
      + '<p class="admin-muted">One department per person. ' + (grantAdmin ? 'This grants leaflet management and sent-history access for the selected department. Distribution permission stays separate.' : 'Both clinician and department-admin roles move together, where present. Moving department disables clinician distribution until separately enabled.') + '</p>'
      + '<p id="assignment-error" class="admin-error" role="alert"></p><div class="admin-actions"><button type="button" class="admin-button" data-cancel>Cancel</button><button type="submit" class="submit-btn">' + (grantAdmin ? 'Grant admin role' : 'Save assignment') + '</button></div></form>');
    bindScopeFields('assign');
    $('assignment-form').addEventListener('submit', (event) => {
      event.preventDefault();
      if (!isSiteAdmin) return;
      const departmentId = $('assign-department').value;
      if (!validDepartment(departmentId, $('assign-hospital').value)) { $('assignment-error').textContent = 'Choose an existing hospital and department.'; return; }
      const oldScope = user.hospital + ' / ' + user.department;
      if (user.departmentId !== departmentId) user.canDistribute = false;
      user.departmentId = departmentId;
      if (grantAdmin) user.isDepartmentAdmin = true;
      recordChange(user);
      support.log('permission', (grantAdmin ? 'Granted department admin' : 'Changed assignment') + ' (previous scope: ' + oldScope + ')', user, true);
      render();
      notify(user.name + (grantAdmin ? ' granted department-admin responsibility for ' : ' assigned to ') + user.hospital + ' / ' + user.department + '.');
      dialog.close();
    });
  }

  function refreshDepartmentFilter() {
    const selected = $('department-filter').value;
    $('department-filter').innerHTML = isSiteAdmin ? '<option value="">All departments</option>' + departmentOptions(null, selected)
      : departmentOptions(departmentFor(jordan()).hospitalId, jordan().departmentId);
    if (!isSiteAdmin) $('department-filter').value = jordan().departmentId;
  }

  function renderSent() {
    const search = $('sent-search').value.trim().toLowerCase();
    const method = $('sent-method').value;
    const scoped = window.PatientPigeonDeliveries.list().filter(inScope);
    const records = scoped.filter((item) => (!method || item.method === method) && (item.title + ' ' + item.clinician).toLowerCase().includes(search))
      .sort((a, b) => Date.parse(b.sentAt) - Date.parse(a.sentAt));
    $('sent-count').textContent = records.length + ' of ' + scoped.length + ' simulated distribution records';
    const methods = { email: 'Email', sms: 'SMS', qr: 'QR code' };
    $('sent-list').innerHTML = records.length ? records.map((item) => '<article class="admin-record"><div class="admin-record-top"><div><h3>' + escape(item.title) + '</h3><p class="admin-muted">' + escape(item.hospital) + ' · ' + escape(item.department) + '</p></div>' + badge(item.method === 'qr' ? 'QR generated (demo)' : 'Sent (demo)') + '</div>'
      + metadata([['Clinician', item.clinician], ['Method', methods[item.method]], ['Time', new Date(item.sentAt).toLocaleString('en-GB')]]) + '</article>').join('') : '<p class="admin-empty">No sent leaflets match these filters.</p>';
  }

  function render() {
    renderOverview();
    renderLeaflets();
    renderAccounts();
    renderSent();
    renderDepartments();
    if (support) support.render();
  }

  function openDialog(title, body, step = 'other') {
    // Substeps replace the existing dialog contents. Keep the original page
    // trigger so closing any step returns to the card or compressed-row action.
    if (!dialog.open) {
      const trigger = document.activeElement;
      returnFocus = { element: trigger, key: trigger.dataset.focus };
      managedLeafletId = null;
      managerReturnAction = null;
    }
    dialog.classList.remove('admin-pdf-dialog', 'admin-manage-dialog');
    dialog.dataset.step = step;
    $('dialog-title').textContent = title;
    $('dialog-body').innerHTML = (managedLeafletId && step !== 'manage' ? '<button type="button" class="admin-dialog-back" data-cancel>← Back to leaflet</button>' : '') + body;
    if (!dialog.open) dialog.showModal(); // Native dialog supplies background inertness and focus containment.
    dialog.scrollTop = 0;
    (dialog.querySelector('input, select') || $('dialog-title')).focus();
  }

  dialog.addEventListener('close', () => {
    managedLeafletId = null;
    managerReturnAction = null;
    if (!returnFocus) return;
    const replacement = returnFocus.key && document.querySelector('[data-focus="' + returnFocus.key + '"]');
    const target = returnFocus.element.isConnected ? returnFocus.element : replacement;
    if (target && target.getClientRects().length) target.focus();
    else document.querySelector('[data-section][aria-selected="true"]').focus();
  });
  $('dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => {
    if (event.target.closest('[data-cancel]')) cancelDialogStep();
  });
  dialog.addEventListener('cancel', (event) => {
    if (managedLeafletId && dialog.dataset.step !== 'manage') {
      event.preventDefault();
      cancelDialogStep();
    }
  });

  function cancelDialogStep() {
    const item = managedLeafletId && leaflets.find((record) => record.id === managedLeafletId);
    if (item && dialog.dataset.step !== 'manage') {
      manageLeaflet(item);
      const button = dialog.querySelector('[data-action="' + managerReturnAction + '"]');
      if (button) button.focus();
    } else dialog.close();
  }

  function finishDialogStep() {
    const item = managedLeafletId && leaflets.find((record) => record.id === managedLeafletId);
    if (item) manageLeaflet(item, $('admin-feedback').textContent);
    else dialog.close();
  }

  function confirm(title, message, label, onConfirm, danger) {
    openDialog(title, '<p>' + escape(message) + '</p><form id="confirm-action"><div class="admin-actions"><button type="button" class="admin-button" data-cancel>Cancel</button><button type="submit" class="admin-button' + (danger ? ' admin-danger' : '') + '">' + escape(label) + '</button></div></form>');
    $('confirm-action').addEventListener('submit', (event) => {
      event.preventDefault();
      onConfirm();
      render();
      finishDialogStep();
    });
  }

  function options(values, selected) {
    return values.map((value) => '<option' + (selected === value ? ' selected' : '') + '>' + escape(value) + '</option>').join('');
  }

  function leafletForm(item) {
    if (!isSiteAdmin && !jordan()?.isDepartmentAdmin) return;
    const editing = Boolean(item);
    const values = item || { title: '', departmentId: jordan().departmentId, reference: '', reviewDate: dateOffset(support.reviewDays()), publication: 'Draft', imageId: '' };
    openDialog(editing ? 'Edit leaflet' : 'Add leaflet', '<form id="leaflet-form" class="admin-form" novalidate>'
      + '<p class="admin-muted">Select a PDF to add or replace a leaflet. Files stay in this demo until reload. Saving changes clears prior approval and starts a new pending review.</p>'
      + '<div class="field"><label for="edit-title">Official title</label><input id="edit-title" name="title" value="' + escape(values.title) + '" maxlength="240" required></div>'
      + scopeFields('edit', values.departmentId)
      + support.picker(values.imageId)
      + (editing ? '<p class="admin-file-current">Current PDF: <strong>' + escape(values.pdf.name) + '</strong>. Leave the file selection empty to keep it.</p>' : '')
      + '<div class="field"><label for="edit-pdf">' + (editing ? 'Replace PDF (optional)' : 'PDF leaflet') + '</label><input type="file" id="edit-pdf" name="pdf" accept="application/pdf,.pdf" aria-describedby="pdf-help"' + (editing ? '' : ' required') + '><small id="pdf-help">PDF only, up to 20 MB. This is local file selection; nothing is uploaded.</small></div>'
      + '<div class="field"><label for="edit-reference">Source / document reference (optional)</label><input id="edit-reference" name="reference" value="' + escape(values.reference) + '" maxlength="1000" aria-describedby="reference-help"><small id="reference-help">A document code or a full https:// source URL.</small></div>'
      + '<div class="field"><label for="edit-date">Next review date</label><input type="date" id="edit-date" name="reviewDate" value="' + escape(values.reviewDate) + '" required></div>'
      + '<div class="field"><label for="edit-publication">Publication status</label><select id="edit-publication" name="publication">' + options(['Draft', 'Published'], values.publication) + '</select></div>'
      + '<p id="form-error" class="admin-error" role="alert"></p><div class="admin-actions"><button type="button" class="admin-button" data-cancel>Cancel</button><button type="submit" class="submit-btn">Save leaflet</button></div></form>');
    bindScopeFields('edit');
    $('leaflet-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const saveButton = form.querySelector('[type="submit"]');
      if (saveButton.disabled) return;
      const pdfInput = $('edit-pdf');
      let invalid;
      Array.from(form.elements).forEach((field) => {
        if (!field.required) return;
        const valid = field.type === 'file' ? field.files.length > 0 : field.checkValidity() && field.value.trim().length > 0;
        field.setAttribute('aria-invalid', String(!valid));
        field.setAttribute('aria-describedby', field.type === 'file' ? 'pdf-help form-error' : 'form-error');
        if (!valid && !invalid) invalid = field;
      });
      if (invalid) {
        $('form-error').textContent = 'Complete all required fields with valid values.';
        invalid.focus();
        return;
      }
      const data = {};
      ['title', 'departmentId', 'reference', 'reviewDate', 'publication', 'imageId'].forEach((key) => { data[key] = form.elements[key].value.trim(); });
      if (!support.validImage(data.imageId)) { $('form-error').textContent = 'Choose an available shared image.'; return; }
      if (!validDepartment(data.departmentId, form.elements.hospitalId.value)) {
        $('form-error').textContent = 'Choose an existing hospital and department.';
        return;
      }
      if (!inScope(data) || (editing && !inScope(item))) {
        $('form-error').textContent = 'You can only manage leaflets in your assigned hospital and department.';
        return;
      }
      // A colon or protocol-relative prefix denotes a URL, never a document code.
      if ((/^[a-z][a-z0-9+.-]*:/i.test(data.reference) || data.reference.startsWith('//')) && !sourceURL(data.reference)) {
        $('form-error').textContent = 'Use a valid https:// URL or a document reference code.';
        $('edit-reference').setAttribute('aria-invalid', 'true');
        $('edit-reference').focus();
        return;
      }
      const file = pdfInput.files[0];
      if (editing && !file && ['title', 'departmentId', 'reference', 'reviewDate', 'publication', 'imageId'].every((key) => item[key] === data[key])) {
        notify('No changes to “' + item.title + '”.');
        finishDialogStep();
        return;
      }
      let pdf = editing ? item.pdf : null;
      if (file) {
        saveButton.disabled = true;
        saveButton.textContent = 'Checking PDF…';
        try {
          if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== 'application/pdf')) throw new Error('Choose a PDF file (.pdf).');
          if (file.size > maxPdfSize) throw new Error('Choose a PDF no larger than 20 MB.');
          const signature = await readFileHeader(file);
          if (signature !== '%PDF-') throw new Error('This file does not have a PDF header. Choose a PDF document.');
          if (!form.isConnected || !dialog.open) return;
          pdf = { name: file.name, url: URL.createObjectURL(file), local: true, size: file.size };
        } catch (error) {
          if (form.isConnected && dialog.open) {
            $('form-error').textContent = error.message || 'The PDF could not be read. Try selecting it again.';
            pdfInput.setAttribute('aria-invalid', 'true');
            pdfInput.setAttribute('aria-describedby', 'pdf-help form-error');
            pdfInput.focus();
          }
          return;
        } finally {
          saveButton.disabled = false;
          saveButton.textContent = 'Save leaflet';
        }
      }
      if (!inScope(data) || (editing && !inScope(item))) {
        if (pdf !== item?.pdf && pdf?.local) URL.revokeObjectURL(pdf.url);
        return;
      }
      if (editing && file) releasePdf(item);
      const saved = withScope(Object.assign({}, data, { pdf, id: editing ? item.id : 'leaflet-' + nextId++, review: 'Pending review', reviewer: '', approvalDate: '' }));
      if (editing) leaflets[leaflets.indexOf(item)] = saved;
      else leaflets.unshift(saved);
      support.log('leaflet', editing ? 'Edited leaflet' : 'Added leaflet', saved);
      if (!editing) clearFilters();
      render();
      notify('“' + saved.title + '” ' + (editing ? 'updated' : 'added') + '. Approval is pending; distribution is unavailable.');
      finishDialogStep();
    });
  }

  function sourceURL(reference) {
    try {
      const url = new URL(reference);
      return url.protocol === 'https:' && !url.username && !url.password ? url.href : null;
    } catch (_) { return null; }
  }

  function readFileHeader(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('The PDF could not be read. Try selecting it again.'));
      reader.readAsText(file.slice(0, 5));
    });
  }

  function releasePdf(item) {
    if (item.pdf && item.pdf.local) URL.revokeObjectURL(item.pdf.url);
  }

  function leafletHeading(item) {
    return '<h3>' + escape(item.title) + '</h3><p class="admin-muted">' + escape(item.hospital) + ' · ' + escape(item.department) + '</p><div class="admin-badges">' + badge(item.publication) + badge(reviewState(item)) + '</div>';
  }

  function pdfViewer(item) {
    return (!item.pdf.local ? '<p class="admin-notice">Sample PDF for demonstrating the viewer. It contains no clinical information. Edit this leaflet to attach an official PDF.</p>' : '')
      + '<iframe class="admin-pdf-viewer" src="' + escape(item.pdf.url) + '" title="PDF: ' + escape(item.title) + '"></iframe>'
      + '<p class="admin-muted">If the PDF does not display here, open it in a new tab or download it.</p><div class="admin-pdf-links"><a class="admin-button" href="' + escape(item.pdf.url) + '" target="_blank" rel="noopener noreferrer">Open PDF in new tab</a><a class="admin-button" href="' + escape(item.pdf.url) + '" download="' + escape(item.pdf.name) + '">Download PDF</a></div>';
  }

  function manageLeaflet(item, message = '') {
    const url = sourceURL(item.reference);
    openDialog('Manage leaflet', leafletHeading(item)
      + '<p class="admin-manager-feedback" role="status" aria-live="polite">' + escape(message) + '</p>'
      + '<div class="admin-manage-layout"><section class="admin-manage-controls" aria-label="Leaflet details and actions"><h3>Leaflet details</h3>' + reviewMetadata(item)
      + (url ? '<p class="admin-preview-reference"><a href="' + escape(url) + '" target="_blank" rel="noopener noreferrer">Original source (new tab)</a></p>' : '')
      + support.imageMarkup(item.imageId) + '<div class="admin-actions">' + leafletActions(item, false) + '</div></section><section class="admin-manage-preview" aria-label="PDF preview"><h3>PDF preview</h3>' + pdfViewer(item) + '</section></div>'
      + '<div class="admin-actions"><button type="button" class="admin-button" data-cancel>Close leaflet</button></div>', 'manage');
    managedLeafletId = item.id;
    dialog.classList.add('admin-manage-dialog');
  }

  function preview(item) {
    const url = sourceURL(item.reference);
    openDialog('Leaflet PDF', leafletHeading(item) + pdfViewer(item)
      + reviewMetadata(item) + (url ? '<p class="admin-preview-reference"><a href="' + escape(url) + '" target="_blank" rel="noopener noreferrer">Original source (new tab)</a></p>' : '')
      + '<div class="admin-actions"><button type="button" class="admin-button" data-cancel>Close preview</button></div>');
    dialog.classList.add('admin-pdf-dialog');
  }

  function review(item) {
    openDialog('Review and approve leaflet', '<form id="review-form" class="admin-form" novalidate><p>Simulate approval of “' + escape(item.title) + '” as ' + escape(administrator) + '. This will publish the leaflet and mark it reviewed; no clinical verification takes place.</p><div class="field"><label for="approval-review-date">Next review date</label><input type="date" id="approval-review-date" value="' + escape(item.reviewDate) + '" min="' + dateOffset(1) + '" required aria-describedby="review-error"></div><p class="admin-error" id="review-error" role="alert"></p><div class="admin-actions"><button type="button" class="admin-button" data-cancel>Cancel</button><button type="submit" class="submit-btn">Approve and publish (demo)</button></div></form>');
    $('review-form').addEventListener('submit', (event) => {
      event.preventDefault();
      if (!inScope(item)) { notify('Your department access has changed.'); dialog.close(); return; }
      const date = $('approval-review-date');
      if (!date.checkValidity() || date.value <= dateOffset(0)) {
        date.setAttribute('aria-invalid', 'true');
        $('review-error').textContent = 'Choose a future review date before approving.';
        date.focus();
        return;
      }
      Object.assign(item, { review: 'Reviewed', reviewer: administrator, approvalDate: dateOffset(0), reviewDate: date.value, publication: 'Published' });
      support.log('leaflet', 'Reviewed and published leaflet', item);
      render();
      notify('“' + item.title + '” reviewed and published in the demo.');
      finishDialogStep();
    });
  }

  document.addEventListener('click', (event) => {
    const view = event.target.closest('[data-leaflet-view]');
    if (view) setLeafletView(view.dataset.leafletView);
    const tab = event.target.closest('[data-section]');
    if (tab) setSection(tab.dataset.section, false);
    const jump = event.target.closest('[data-jump]');
    if (jump) setSection(jump.dataset.jump, true);
    const stat = event.target.closest('[data-stat]');
    if (stat) {
      clearFilters();
      if (stat.dataset.stat === 'review') $('review-filter').value = 'needs-review';
      renderLeaflets();
      setSection(['requests', 'sent'].includes(stat.dataset.stat) ? stat.dataset.stat : 'leaflets', true);
    }
    const button = event.target.closest('[data-action]');
    if (!button) return;
    if (managedLeafletId && dialog.contains(button)) managerReturnAction = button.dataset.action;
    const item = leaflets.find((record) => record.id === button.dataset.id);
    const accountAction = ['approve-request', 'reject-request', 'permission', 'assign-user', 'grant-admin', 'revoke-admin', 'edit-department'].includes(button.dataset.action);
    if ((accountAction && !isSiteAdmin) || (!accountAction && !inScope(item))) {
      notify(accountAction ? 'Only site admins can manage NHS account approvals and permissions.' : 'You can only manage leaflets in your assigned hospital and department.');
      return;
    }
    switch (button.dataset.action) {
      case 'edit-department': {
        const department = departments.find((record) => record.id === button.dataset.id);
        if (department) departmentForm(department);
        break;
      }
      case 'assign-user':
      case 'grant-admin': {
        const user = users.find((record) => record.id === button.dataset.id);
        if (user && (button.dataset.action !== 'grant-admin' || user.isClinician)) assignmentForm(user, button.dataset.action === 'grant-admin');
        break;
      }
      case 'revoke-admin': {
        const user = users.find((record) => record.id === button.dataset.id && record.isDepartmentAdmin);
        if (!user) return;
        confirm('Revoke department-admin role?', 'Remove ' + user.name + '’s admin responsibility for ' + user.hospital + ' / ' + user.department + '? Any existing clinician approval and distribution permission are kept.', 'Revoke admin role', () => {
          if (!isSiteAdmin || !user.isDepartmentAdmin) return;
          user.isDepartmentAdmin = false;
          recordChange(user);
          support.log('permission', 'Revoked department-admin role', user, true);
          notify('Department-admin role revoked for ' + user.name + '.');
        }, true);
        break;
      }
      case 'manage': manageLeaflet(item); break;
      case 'preview': preview(item); break;
      case 'edit': leafletForm(item); break;
      case 'review': review(item); break;
      case 'remove':
        confirm('Remove leaflet?', 'Remove “' + item.title + '” and its PDF from this demo? To keep it for later, cancel and use Archive instead. Removing an added PDF means selecting the file again to re-add it.', 'Remove leaflet', () => {
          support.log('leaflet', 'Removed leaflet', item);
          releasePdf(item);
          leaflets = leaflets.filter((record) => record.id !== item.id);
          expandedLeaflets.delete(item.id);
          notify('“' + item.title + '” removed from the demo.');
        }, true);
        break;
      case 'archive':
        confirm('Archive leaflet?', 'Archive “' + item.title + '”? It will remain available in the Archived filter and be unavailable for demo distribution.', 'Archive leaflet', () => {
          item.publication = 'Archived';
          support.log('leaflet', 'Archived leaflet', item);
          notify('“' + item.title + '” archived. Find it using the Archived filter.');
        }, true);
        break;
      case 'restore':
        confirm('Restore leaflet?', 'Restore “' + item.title + '” as a draft? Review and approval are required before republishing.', 'Restore as draft', () => {
          Object.assign(item, { publication: 'Draft', review: 'Pending review', reviewer: '', approvalDate: '' });
          support.log('leaflet', 'Restored leaflet as draft', item);
          if (!managedLeafletId) clearFilters();
          notify('“' + item.title + '” restored as a draft awaiting review.');
        });
        break;
      case 'outdated':
        confirm('Mark leaflet outdated?', 'Mark “' + item.title + '” as outdated? It will be unavailable for demo distribution until reviewed again.', 'Mark outdated', () => {
          item.review = 'Outdated';
          support.log('leaflet', 'Marked leaflet outdated', item);
          notify('“' + item.title + '” marked outdated.');
        });
        break;
      case 'approve-request':
      case 'reject-request': {
        const request = requests.find((record) => record.id === button.dataset.id);
        if (!request || request.status !== 'Pending') return;
        const approve = button.dataset.action === 'approve-request';
        if (approve && !nhsEmail(request.email)) { notify('An NHS email is required for approval.'); return; }
        if (approve && !validDepartment(request.departmentId)) { notify('Choose a valid department before approval.'); return; }
        if (approve && users.some((user) => user.email.toLowerCase() === request.email.toLowerCase())) { notify('This email already belongs to an approved person. Manage their existing roles instead.'); return; }
        confirm(approve ? 'Approve account request?' : 'Reject account request?', (approve ? 'Approve ' : 'Reject ') + request.name + ' (' + request.email + ')? ' + (approve ? (request.role === 'Department admin' ? 'Grant leaflet management and sent history access for ' + request.hospital + ' / ' + request.department + '. NHS email approval will remain unavailable.' : 'Distribution remains disabled until separately enabled.') + ' This decision is simulated.' : 'This decision is simulated.'), approve ? 'Approve request' : 'Reject request', () => {
          if (!isSiteAdmin || request.status !== 'Pending') return;
          if (approve && (!validDepartment(request.departmentId) || users.some((user) => user.email.toLowerCase() === request.email.toLowerCase()))) return;
          request.status = approve ? 'Approved' : 'Rejected';
          request.decisionDate = dateOffset(0);
          request.decidedBy = administrator;
          support.log('account', approve ? 'Approved account request' : 'Rejected account request', request, true);
          if (approve) users.push(withScope({ id: 'user-' + nextId++, name: request.name, email: request.email, departmentId: request.departmentId, isClinician: request.role === 'Clinician', isDepartmentAdmin: request.role === 'Department admin', canDistribute: false, changedBy: administrator, changedAt: dateOffset(0) }));
          notify(request.name + '’s request ' + request.status.toLowerCase() + ' in the demo.' + (approve ? (request.role === 'Department admin' ? ' Department admin access granted for the requested department.' : ' Distribution is disabled.') : ''));
        }, !approve);
        break;
      }
      case 'permission': {
        const clinician = users.find((record) => record.id === button.dataset.id && record.isClinician);
        if (!clinician) return;
        const enable = !clinician.canDistribute;
        confirm(enable ? 'Enable distribution?' : 'Revoke distribution?', (enable ? 'Enable' : 'Revoke') + ' simulated distribution permission for ' + clinician.name + '? The separate clinician demo is unaffected.', enable ? 'Enable distribution' : 'Revoke distribution', () => {
          if (!isSiteAdmin) return;
          clinician.canDistribute = enable;
          recordChange(clinician);
          support.log('permission', enable ? 'Enabled distribution' : 'Revoked distribution', clinician, true);
          notify('Demo distribution ' + (enable ? 'enabled' : 'revoked') + ' for ' + clinician.name + '.');
        }, !enable);
        break;
      }
    }
  });

  document.querySelector('.admin-tabs').addEventListener('keydown', (event) => {
    const tabs = Array.from(document.querySelectorAll('[data-section]')).filter((tab) => !tab.hidden);
    const index = tabs.indexOf(event.target);
    if (index < 0 || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    setSection(tabs[next].dataset.section, true);
  });
  $('add-leaflet').addEventListener('click', () => leafletForm());
  $('add-department').addEventListener('click', () => departmentForm());
  $('department-search').addEventListener('input', renderDepartments);
  $('hospital-filter').addEventListener('change', renderDepartments);
  $('reset-demo').addEventListener('click', () => confirm('Reset admin demo?', isSiteAdmin ? 'Restore all sample leaflets, accounts, permissions, images, settings, activity and sent history?' : 'Restore sample leaflets and sent history for your assigned department?', 'Reset demo', () => {
    if (isSiteAdmin) {
      seed();
      support.reset(false);
      support.renderSettings();
      $('department-search').value = '';
      $('hospital-filter').value = '';
    } else if (jordan()?.isDepartmentAdmin) {
      leaflets.filter(inScope).forEach(releasePdf);
      leaflets = leaflets.filter((item) => !inScope(item)).concat(originalLeaflets.filter(inScope).map((item) => withScope({ ...item })));
      expandedLeaflets.clear();
      support.reset(true);
    } else return;
    refreshDepartmentFilter();
    window.PatientPigeonDeliveries.reset(isSiteAdmin ? null : inDepartment);
    $('sent-search').value = '';
    $('sent-method').value = '';
    clearFilters();
    ['usage-from', 'usage-to', 'usage-method', 'usage-hospital', 'usage-department', 'activity-search', 'activity-type'].forEach((id) => $(id).value = '');
    leafletView = support.view();
    $('leaflet-list').replaceChildren();
    notify('Demo reset. Original sample data restored.');
  }));
  $('clear-filters').addEventListener('click', () => { clearFilters(); renderLeaflets(); });
  $('leaflet-search').addEventListener('input', renderLeaflets);
  ['department-filter', 'status-filter', 'review-filter'].forEach((id) => $(id).addEventListener('change', renderLeaflets));
  seed();
  support = window.PatientPigeonAdminSupport({ $, escape, isSiteAdmin, inScope, openDialog, notify, dateOffset, administrator, dialog, confirm, render, setView: setLeafletView, departments: () => departments, hospitals: () => hospitalRecords, leaflets: () => leaflets });
  support.init();
  refreshDepartmentFilter();
  $('hospital-filter').insertAdjacentHTML('beforeend', hospitalRecords.map((item) => '<option value="' + item.id + '">' + escape(item.name) + '</option>').join(''));
  $('review-filter').insertAdjacentHTML('beforeend', '<option value="needs-review">Needs review (pending + outdated)</option>');
  document.querySelectorAll('[data-site-only]').forEach((element) => { element.hidden = !isSiteAdmin; });
  $('admin-identity').innerHTML = '<strong>' + escape(administrator) + '</strong><br>' + escape(isSiteAdmin ? 'All hospitals and departments' : jordan().hospital + ' / ' + jordan().department);
  $('workspace-title').textContent = isSiteAdmin ? 'Site admin panel' : 'Department admin panel';
  document.title = (isSiteAdmin ? 'Site admin' : 'Department admin') + ' | Patient Pigeon';
  $('workspace-description').textContent = isSiteAdmin ? 'Approve NHS accounts and oversee leaflets across departments.' : 'Maintain your department’s leaflets and track what has been sent.';
  $('leaflet-scope').textContent = isSiteAdmin ? 'Browse patient information PDFs across all departments.' : jordan().hospital + ' / ' + jordan().department + ' — only your assigned department’s leaflets are shown.';
  if (!isSiteAdmin) {
    $('department-filter').firstElementChild.textContent = 'Assigned department';
    $('department-filter').value = jordan().departmentId;
    $('department-filter').disabled = true;
    $('overview-guidance').textContent = 'Check items needing review, maintain your department’s documents and track sent leaflets. NHS account approval is managed by site admins.';
    $('sent-scope').textContent = 'Simulated sends and QR generation for ' + jordan().hospital + ' / ' + jordan().department + '. These records do not confirm patient receipt or reading.';
  }
  $('admin-signout').addEventListener('click', () => { try { sessionStorage.removeItem('patient-pigeon-admin-role'); } catch (_) { /* No saved session. */ } });
  $('sent-search').addEventListener('input', renderSent);
  $('sent-method').addEventListener('change', renderSent);
  window.addEventListener('focus', () => { renderSent(); renderOverview(); support.render(); });
  render();
})();
