/* Overview, distribution history and workspace preferences share the shell's live state. */
window.PatientPigeonAdminSupport = function (context) {
  'use strict';
  const { $, escape: esc, isSiteAdmin, inScope, dateOffset, notify } = context;
  const methods = { email: 'Email', sms: 'SMS', qr: 'QR generated' };
  const empty = (message) => '<p class="admin-empty">' + esc(message) + '</p>';
  const button = (label, action, extra = '') => '<button type="button" class="admin-button" data-dashboard-action="' + action + '" ' + extra + '>' + label + '</button>';
  const badge = (label, tone = '') => '<span class="admin-badge' + (tone ? ' admin-badge-' + tone : '') + '">' + esc(label) + '</span>';
  const timestamp = (value) => new Date(value).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
  const fullDay = (value) => new Date(value + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const shortDay = (value) => new Date(value + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  const localDay = (value) => {
    const date = new Date(value);
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  };
  const dayNumber = (day) => Date.parse(day + 'T00:00:00Z') / 86400000;
  const dayString = (number) => new Date(number * 86400000).toISOString().slice(0, 10);
  const reviewState = (item) => !item.reviewDate || item.reviewDate <= dateOffset(0) ? 'Outdated' : item.review;
  const scopedLeaflets = () => context.leaflets().filter(inScope);
  const scopedDeliveries = () => window.PatientPigeonDeliveries.list().filter(inScope);
  const defaults = () => ({ name: context.defaultName, view: 'grid', sentView: 'standard', reviewDays: 180, reviewReminders: true, requestReminders: true });
  let history = [], settings = defaults(), sentView = 'standard';

  function sampleHistory() {
    return context.departments().flatMap((department, index) => {
      const hospital = context.hospitals().find((item) => item.id === department.hospitalId)?.name || '';
      const leaflet = context.leaflets().find((item) => item.departmentId === department.id);
      return [
        { actor: 'John Doe (site admin)', action: 'department', detail: 'Updated department details', item: department.name, siteOnly: true },
        { actor: 'Jordan Taylor', action: 'leaflet', detail: leaflet ? 'Reviewed leaflet details' : 'Checked department leaflets', item: leaflet?.title || department.name }
      ].map((event, eventIndex) => ({ ...event, departmentId: department.id, department: department.name, hospital,
        timestamp: new Date(Date.now() - (index * 2 + eventIndex + 1) * 21600000).toISOString(), sample: true }));
    }).sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  }
  function reset(scoped) {
    const examples = sampleHistory();
    history = scoped ? history.filter((event) => event.siteOnly || !inScope(event)).concat(examples.filter((event) => !event.siteOnly && inScope(event))) : examples;
    history.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
    settings = defaults(); sentView = settings.sentView; context.onProfileChange(settings.name);
  }
  function log(action, detail, item, siteOnly = false) {
    // Leaflet modules log after saving; the same timestamps feed Recently updated.
    if (action === 'leaflet' && context.leaflets().includes(item)) {
      item.updatedAt = new Date().toISOString();
      if (!item.createdAt) item.createdAt = item.updatedAt;
    }
    history.unshift({ actor: context.administrator, action, detail, item: item.title || item.name || String(item),
      departmentId: item.departmentId || '', hospital: item.hospital || '', department: item.department || '',
      siteOnly, timestamp: new Date().toISOString() });
  }
  function departmentForRecord(item) {
    if (item.departmentId) return context.departments().find((department) => department.id === item.departmentId);
    const hospital = context.hospitals().find((record) => record.name === item.hospital);
    return context.departments().find((department) => department.hospitalId === hospital?.id && (department.name === item.department || department.history?.includes(item.department)));
  }
  function deliveriesInRange(records, from, to) {
    return records.filter((item) => { const day = localDay(item.sentAt); return (!from || day >= from) && (!to || day <= to); });
  }
  function trend(records, from, to, id) {
    const end = dayNumber(to), start = dayNumber(from), width = Math.max(1, Math.ceil((end - start + 1) / 8));
    const bins = [];
    for (let first = start; first <= end; first += width) bins.push({ first, last: Math.min(end, first + width - 1), count: 0 });
    records.forEach((item) => {
      const day = dayNumber(localDay(item.sentAt));
      if (day >= start && day <= end) bins[Math.floor((day - start) / width)].count++;
    });
    const max = Math.max(1, ...bins.map((item) => item.count));
    return '<figure class="dashboard-trend" aria-labelledby="' + id + '-caption"><figcaption id="' + id + '-caption" class="admin-muted">' + esc(fullDay(from) + ' – ' + fullDay(to)) + '</figcaption><div class="dashboard-bars">'
      + bins.map((bin) => '<div class="dashboard-bar" aria-label="' + esc(fullDay(dayString(bin.first)) + ' to ' + fullDay(dayString(bin.last)) + ': ' + bin.count + ' distributions') + '"><strong>' + bin.count + '</strong><div class="dashboard-bar-track"><span style="height:' + (bin.count / max * 100) + '%"></span></div><small>' + esc(shortDay(dayString(bin.first))) + '</small></div>').join('')
      + '</div></figure>';
  }
  function departmentRows(records, filters = {}) {
    return context.departments().filter((department) => inScope({ departmentId: department.id })
      && (!filters.hospital || department.hospitalId === filters.hospital) && (!filters.department || department.id === filters.department))
      .map((department) => ({ department, hospital: context.hospitals().find((item) => item.id === department.hospitalId)?.name || '',
        count: records.filter((item) => departmentForRecord(item)?.id === department.id).length,
        leaflets: context.leaflets().filter((item) => item.departmentId === department.id && item.publication !== 'Archived').length }))
      .sort((a, b) => b.count - a.count || a.department.name.localeCompare(b.department.name));
  }
  function departmentTable(records, filters) {
    const rows = departmentRows(records, filters);
    return rows.length ? '<table class="dashboard-table"><caption class="admin-sr-only">Department activity</caption><thead><tr><th scope="col">Department</th><th scope="col">Distributions</th><th scope="col">Active leaflets</th></tr></thead><tbody>'
      + rows.map(({ department, hospital, count, leaflets }) => '<tr><th scope="row">' + esc(department.name) + '<small>' + esc(hospital) + '</small></th><td data-label="Distributions">' + count + '</td><td data-label="Active leaflets">' + leaflets + '</td></tr>').join('') + '</tbody></table>' : empty('No department activity yet.');
  }
  function visibleActivity() { return history.filter((event) => isSiteAdmin || (!event.siteOnly && inScope(event))); }
  function activityRows(events) {
    return events.length ? '<ol class="dashboard-activity">' + events.map((event) => '<li><span class="dashboard-activity-dot" aria-hidden="true"></span><div><strong>' + esc(event.detail) + '</strong><p>' + esc(event.item) + '</p><small>' + esc(event.actor + ' · ' + timestamp(event.timestamp)) + (event.sample ? ' · Sample' : '') + '</small>'
      + (event.department ? '<small>' + esc(event.hospital + ' · ' + event.department) + '</small>' : '') + '</div></li>').join('') + '</ol>' : empty('No administrative activity yet.');
  }
  function overviewMarkup() {
    return '<div class="admin-heading"><div><h2>Overview</h2><p class="admin-muted">Your workspace at a glance.</p></div><span class="admin-muted">' + esc(new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })) + '</span></div>'
      + '<div id="admin-stats" class="dashboard-stats"></div><div class="dashboard-quick-actions" aria-label="Quick actions">'
      + button('Add PDF leaflet', 'add') + button('Review leaflets', 'review') + (isSiteAdmin ? button('Review account requests', 'requests') : button('View sent leaflets', 'sent')) + '</div>'
      + '<div id="overview-reminders" class="dashboard-reminders"></div><div class="dashboard-grid">'
      + '<section class="admin-panel"><div class="dashboard-panel-heading"><h3>Distribution trend</h3>' + button('View statistics', 'statistics') + '</div><p class="admin-muted">Last 8 weeks · simulated sends and QR generation</p><div id="overview-trend"></div></section>'
      + '<section class="admin-panel"><h3>Department activity</h3><p class="admin-muted">Distributions in the last 30 days</p><div id="overview-departments"></div></section>'
      + '<section class="admin-panel"><div class="dashboard-panel-heading"><h3>Recently updated leaflets</h3>' + button('All leaflets', 'leaflets') + '</div><div id="overview-leaflets"></div></section>'
      + '<section class="admin-panel"><div class="dashboard-panel-heading"><h3>' + (isSiteAdmin ? 'Pending requests' : 'Needs review') + '</h3>' + button('View all', isSiteAdmin ? 'requests' : 'review') + '</div><div id="overview-pending"></div></section></div>'
      + '<section class="admin-panel dashboard-activity-panel"><h3>Recent administrative activity</h3><div id="overview-activity"></div><details id="activity-panel"><summary>Browse all activity</summary><div class="admin-filters"><div class="field"><label for="activity-search">Search activity</label><input type="search" id="activity-search" placeholder="Action, person or leaflet"></div><div class="field"><label for="activity-type">Activity type</label><select id="activity-type"><option value="">All activity</option><option value="leaflet">Leaflets</option>'
      + (isSiteAdmin ? '<option value="account">Accounts</option><option value="permission">Permissions</option><option value="department">Departments</option>' : '') + '<option value="settings">Preferences</option></select></div>' + button('Export CSV', 'export-activity', 'id="export-activity"') + '</div><p id="activity-count" class="admin-muted" role="status"></p><div id="activity-list"></div></details></section>';
  }
  function renderOverview() {
    const records = scopedDeliveries(), active = scopedLeaflets().filter((item) => item.publication !== 'Archived');
    const review = active.filter((item) => reviewState(item) !== 'Reviewed');
    const pending = isSiteAdmin ? context.requests().filter((item) => item.status === 'Pending') : [];
    const month = deliveriesInRange(records, dateOffset(-29), dateOffset(0));
    const previous = deliveriesInRange(records, dateOffset(-59), dateOffset(-30));
    const difference = month.length - previous.length;
    const stats = [
      [records.length, 'Total distributions', month.length + ' in the last 30 days', 'sent'],
      [active.length, 'Active leaflets', 'Draft and published', 'leaflets'],
      [review.length, 'Needs review', 'Pending or out of date', 'review'],
      isSiteAdmin ? [pending.length, 'Pending requests', 'Awaiting your decision', 'requests']
        : [active.filter((item) => item.publication === 'Published' && reviewState(item) === 'Reviewed').length, 'Ready to send', 'Published and reviewed', 'ready']
    ];
    $('admin-stats').innerHTML = stats.map(([count, label, note, action]) => '<button type="button" class="dashboard-stat" data-dashboard-action="' + action + '"><span>' + label + '</span><strong>' + count + '</strong><small>' + note + '</small></button>').join('');
    const reminders = [];
    if (settings.reviewReminders && review.length) reminders.push(button(review.length + ' leaflet' + (review.length === 1 ? '' : 's') + ' need review →', 'review'));
    if (isSiteAdmin && settings.requestReminders && pending.length) reminders.push(button(pending.length + ' pending account request' + (pending.length === 1 ? '' : 's') + ' →', 'requests'));
    $('overview-reminders').innerHTML = reminders.join(''); $('overview-reminders').hidden = !reminders.length;
    $('overview-trend').innerHTML = trend(records, dateOffset(-55), dateOffset(0), 'overview-chart') + '<p class="dashboard-comparison">' + month.length + ' in the last 30 days · ' + (difference === 0 ? 'Same as' : Math.abs(difference) + (difference > 0 ? ' more than' : ' fewer than')) + ' the previous 30 days</p>';
    $('overview-departments').innerHTML = departmentTable(month);
    const recent = scopedLeaflets().slice().sort((a, b) => Date.parse(b.updatedAt || b.createdAt || 0) - Date.parse(a.updatedAt || a.createdAt || 0)).slice(0, 5);
    $('overview-leaflets').innerHTML = recent.length ? '<ul class="dashboard-item-list">' + recent.map((item) => '<li><button type="button" class="dashboard-item-link" data-dashboard-leaflet="' + esc(item.id) + '"><strong>' + esc(item.title) + '</strong><small>' + esc(item.department + ' · ' + (item.updatedAt ? shortDay(localDay(item.updatedAt)) : 'Recently added')) + '</small></button>' + badge(item.publication, item.publication === 'Published' ? 'success' : 'neutral') + '</li>').join('') + '</ul>' : empty('No leaflets yet. Add a PDF to get started.');
    $('overview-pending').innerHTML = isSiteAdmin ? (pending.length ? '<ul class="dashboard-item-list">' + pending.slice(0, 4).map((item) => '<li><div><strong>' + esc(item.name) + '</strong><small>' + esc(item.role + ' · ' + item.department) + '</small><small>' + esc(item.hospital) + '</small></div>' + badge('Pending', 'warning') + '</li>').join('') + '</ul>' : empty('No pending account requests.'))
      : (review.length ? '<ul class="dashboard-item-list">' + review.slice(0, 4).map((item) => '<li><button type="button" class="dashboard-item-link" data-dashboard-leaflet="' + esc(item.id) + '"><strong>' + esc(item.title) + '</strong><small>' + esc(item.department) + '</small></button>' + badge(reviewState(item), 'warning') + '</li>').join('') + '</ul>' : empty('All active leaflets are reviewed.'));
    $('overview-activity').innerHTML = activityRows(visibleActivity().slice(0, 4));
  }
  function sentMarkup() {
    return '<div class="admin-heading"><div><h2>Sent leaflets</h2><p class="admin-muted">Simulated sends and QR generation. Delivery and reading are not tracked.</p></div>' + button('Export CSV', 'export-sent', 'id="export-sent"') + '</div>'
      + '<div class="admin-filters sent-filters"><div class="field sent-search"><label for="sent-search">Search leaflets or clinicians</label><input type="search" id="sent-search" placeholder="Title or clinician name"></div>'
      + '<div class="field"><label for="sent-method">Method</label><select id="sent-method"><option value="">All methods</option><option value="email">Email</option><option value="sms">SMS</option><option value="qr">QR generated</option></select></div>'
      + (isSiteAdmin ? '<div class="field"><label for="sent-hospital">Hospital</label><select id="sent-hospital"></select></div><div class="field"><label for="sent-department">Department</label><select id="sent-department"></select></div>' : '')
      + '<div class="field"><label for="sent-from">From</label><input type="date" id="sent-from" min="1900-01-01" max="9999-12-31"></div><div class="field"><label for="sent-to">To</label><input type="date" id="sent-to" min="1900-01-01" max="9999-12-31"></div>' + button('Clear filters', 'clear-sent') + '</div><p id="sent-error" class="admin-error" role="alert"></p>'
      + '<div class="dashboard-toolbar"><p class="admin-muted" id="sent-count" role="status"></p><div class="admin-view-switch" role="group" aria-label="Sent leaflet view">'
      + ['standard', 'compressed', 'statistics'].map((view) => '<button type="button" class="admin-button" data-sent-view="' + view + '" aria-pressed="' + (view === sentView) + '" aria-controls="sent-list sent-statistics">' + view[0].toUpperCase() + view.slice(1) + '</button>').join('') + '</div></div><div id="sent-list"></div><div id="sent-statistics" hidden></div>';
  }
  function refreshSentScope() {
    if (!isSiteAdmin) return;
    const fill = (id, label, records) => {
      const control = $(id), selected = control.value;
      control.innerHTML = '<option value="">' + label + '</option>' + records.map(([value, text]) => '<option value="' + esc(value) + '">' + esc(text) + '</option>').join('');
      if ([...control.options].some((option) => option.value === selected)) control.value = selected;
    };
    fill('sent-hospital', 'All hospitals', context.hospitals().map((item) => [item.id, item.name]));
    fill('sent-department', 'All departments', context.departments().filter((item) => !$('sent-hospital').value || item.hospitalId === $('sent-hospital').value).map((item) => [item.id, item.name + ' · ' + context.hospitals().find((hospital) => hospital.id === item.hospitalId)?.name]));
  }
  function sentRecords() {
    const from = $('sent-from').value, to = $('sent-to').value;
    const invalid = !$('sent-from').checkValidity() || !$('sent-to').checkValidity() || Boolean(from && to && from > to);
    $('sent-error').textContent = invalid ? 'Choose a valid date range, with From before or equal to To.' : '';
    $('sent-to').setAttribute('aria-invalid', String(invalid));
    const search = $('sent-search').value.toLowerCase().trim(), method = $('sent-method').value;
    return invalid ? [] : deliveriesInRange(scopedDeliveries(), from, to).filter((item) => {
      const department = departmentForRecord(item);
      return (!method || item.method === method) && (item.title + ' ' + item.clinician).toLowerCase().includes(search)
        && (!isSiteAdmin || ((!$('sent-hospital').value || department?.hospitalId === $('sent-hospital').value) && (!$('sent-department').value || department?.id === $('sent-department').value)));
    }).sort((a, b) => Date.parse(b.sentAt) - Date.parse(a.sentAt));
  }
  function compressedSent(records) {
    return '<table class="dashboard-table sent-table"><caption class="admin-sr-only">Filtered distribution history</caption><thead><tr><th scope="col">Leaflet</th><th scope="col">Department</th><th scope="col">Clinician</th><th scope="col">Method</th><th scope="col">Date and time</th></tr></thead><tbody>'
      + records.map((item) => '<tr><th scope="row">' + esc(item.title) + (item.sample ? '<small>Sample</small>' : '') + '</th><td data-label="Department">' + esc(item.department) + '<small>' + esc(item.hospital) + '</small></td><td data-label="Clinician">' + esc(item.clinician) + '</td><td data-label="Method">' + esc(methods[item.method]) + '</td><td data-label="Date and time">' + esc(timestamp(item.sentAt)) + '</td></tr>').join('') + '</tbody></table>';
  }
  function sentStatistics(records) {
    const popular = new Map(); records.forEach((item) => popular.set(item.title, (popular.get(item.title) || 0) + 1));
    const from = $('sent-from').value || (records.length ? localDay(records[records.length - 1].sentAt) : dateOffset(-55));
    const to = $('sent-to').value || dateOffset(0);
    return '<div class="dashboard-stats sent-method-stats">' + Object.entries(methods).map(([method, label]) => '<div class="dashboard-stat"><span>' + label + '</span><strong>' + records.filter((item) => item.method === method).length + '</strong></div>').join('') + '</div><div class="dashboard-grid">'
      + '<section class="admin-panel"><h3>Distribution over time</h3>' + trend(records, from <= to ? from : to, to, 'sent-chart') + '</section>'
      + '<section class="admin-panel"><h3>Most distributed leaflets</h3><ol class="dashboard-popular">' + [...popular].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([title, count]) => '<li><span>' + esc(title) + '</span><strong>' + count + '</strong></li>').join('') + '</ol></section></div><section class="admin-panel dashboard-section"><h3>Department activity</h3>' + departmentTable(records, { hospital: $('sent-hospital')?.value, department: $('sent-department')?.value }) + '</section>';
  }
  function renderSent() {
    refreshSentScope();
    const records = sentRecords();
    $('sent-count').textContent = records.length + ' of ' + scopedDeliveries().length + ' distributions';
    $('export-sent').disabled = !records.length;
    document.querySelectorAll('[data-sent-view]').forEach((control) => control.setAttribute('aria-pressed', String(control.dataset.sentView === sentView)));
    $('sent-list').hidden = sentView === 'statistics'; $('sent-statistics').hidden = sentView !== 'statistics';
    if (sentView === 'statistics') {
      $('sent-statistics').innerHTML = records.length ? sentStatistics(records) : empty('No distributions match these filters.'); return;
    }
    $('sent-list').className = sentView === 'standard' ? 'admin-records sent-standard' : '';
    $('sent-list').innerHTML = !records.length ? empty('No distributions match these filters.') : sentView === 'compressed' ? compressedSent(records)
      : records.map((item) => '<article class="admin-record"><div class="admin-record-top"><div><h3>' + esc(item.title) + '</h3><p class="admin-muted">' + esc(item.hospital + ' · ' + item.department) + '</p></div><div class="admin-badges">' + badge(methods[item.method]) + (item.sample ? badge('Sample', 'neutral') : '') + '</div></div><dl class="admin-metadata"><div><dt>Clinician</dt><dd>' + esc(item.clinician) + '</dd></div><div><dt>Date and time</dt><dd>' + esc(timestamp(item.sentAt)) + '</dd></div></dl></article>').join('');
  }
  function activityRecords() {
    const search = $('activity-search').value.trim().toLowerCase(), type = $('activity-type').value;
    return visibleActivity().filter((event) => (!type || event.action === type) && [event.actor, event.detail, event.item, event.hospital, event.department].join(' ').toLowerCase().includes(search));
  }
  function renderActivity() {
    const events = activityRecords(); $('activity-count').textContent = events.length + ' activity entries';
    $('activity-list').innerHTML = activityRows(events); $('export-activity').disabled = !events.length;
  }
  function settingsMarkup() {
    return '<div class="admin-heading"><div><h2>Settings</h2><p class="admin-muted">Preferences apply to this demo session.</p></div></div><form id="settings-form" class="admin-form" novalidate><div class="settings-grid">'
      + '<fieldset class="admin-panel"><legend>Profile</legend><div class="field"><label for="setting-name">Display name</label><input id="setting-name" name="name" maxlength="100" autocomplete="name" required></div><div class="field"><label for="setting-email">NHS email</label><input id="setting-email" type="email" value="' + esc(context.email) + '" readonly></div><p class="admin-muted">' + (isSiteAdmin ? 'Site admin' : 'Department admin') + '</p><p id="profile-scope" class="admin-muted">' + esc(context.scopeLabel()) + '</p></fieldset>'
      + '<fieldset class="admin-panel"><legend>Workspace preferences</legend><div class="field"><label for="setting-view">Default leaflet view</label><select id="setting-view"><option value="grid">Grid</option><option value="compressed">Compressed</option></select></div><div class="field"><label for="setting-sent-view">Default sent leaflet view</label><select id="setting-sent-view"><option value="standard">Standard</option><option value="compressed">Compressed</option><option value="statistics">Statistics</option></select></div></fieldset>'
      + '<fieldset class="admin-panel"><legend>Notifications</legend><p class="admin-muted">Show reminders in Overview.</p><label class="settings-checkbox"><input id="setting-review-reminders" type="checkbox"><span>Leaflets needing review</span></label>' + (isSiteAdmin ? '<label class="settings-checkbox"><input id="setting-request-reminders" type="checkbox"><span>Pending account requests</span></label>' : '') + '</fieldset>'
      + (isSiteAdmin ? '<fieldset class="admin-panel"><legend>System defaults</legend><div class="field"><label for="setting-days">New leaflet review interval (days)</label><input type="number" id="setting-days" min="1" max="3650" step="1" required></div><p class="admin-muted">Used for new leaflets. Existing review dates stay as recorded.</p></fieldset>' : '')
      + '</div><p id="settings-error" class="admin-error" role="alert"></p><div class="admin-actions"><button type="submit" class="submit-btn">Save preferences</button>' + button('Discard changes', 'discard-settings') + '</div></form>'
      + '<section class="admin-panel dashboard-section"><h3>Demo access</h3><p class="admin-muted">Sign-in and permissions are simulated. Password changes and multi-factor authentication are unavailable.</p><div class="admin-actions"><a class="admin-button" href="login.html" id="switch-admin-role">Switch admin role</a><button type="button" class="admin-button admin-danger" id="reset-demo">Reset ' + (isSiteAdmin ? 'admin' : 'department') + ' demo</button></div></section>';
  }
  function renderSettings() {
    $('setting-name').value = settings.name; $('setting-view').value = settings.view; $('setting-sent-view').value = settings.sentView;
    $('setting-review-reminders').checked = settings.reviewReminders;
    if (isSiteAdmin) { $('setting-days').value = settings.reviewDays; $('setting-request-reminders').checked = settings.requestReminders; }
    $('settings-error').textContent = ''; $('setting-name').removeAttribute('aria-invalid'); $('setting-days')?.removeAttribute('aria-invalid');
  }
  function saveSettings(event) {
    event.preventDefault();
    const name = $('setting-name').value.trim(), days = isSiteAdmin ? Number($('setting-days').value) : settings.reviewDays;
    const invalid = !name || name.length > 100 ? $('setting-name') : isSiteAdmin && (!Number.isInteger(days) || days < 1 || days > 3650) ? $('setting-days') : null;
    if (invalid) { invalid.setAttribute('aria-invalid', 'true'); $('settings-error').textContent = invalid.id === 'setting-name' ? 'Enter a display name of up to 100 characters.' : 'Enter a review interval from 1 to 3650 whole days.'; invalid.focus(); return; }
    if (!['grid', 'compressed'].includes($('setting-view').value) || !['standard', 'compressed', 'statistics'].includes($('setting-sent-view').value)) return;
    const updated = { name, view: $('setting-view').value, sentView: $('setting-sent-view').value, reviewDays: days,
      reviewReminders: $('setting-review-reminders').checked, requestReminders: isSiteAdmin ? $('setting-request-reminders').checked : settings.requestReminders };
    const changed = JSON.stringify(updated) !== JSON.stringify(settings);
    settings = updated; context.onProfileChange(name);
    if (changed) log('settings', 'Updated workspace preferences', { title: name, ...(isSiteAdmin ? {} : { departmentId: context.departments().find((item) => inScope({ departmentId: item.id }))?.id }) }, isSiteAdmin);
    context.setView(settings.view); sentView = settings.sentView; renderSettings(); context.render(); notify('Preferences saved.');
  }
  function exportCsv(filename, headers, rows) {
    // Neutralise formula prefixes even after leading whitespace; quote every field.
    const cell = (value) => '"' + (/^[\s\u0000-\u001f]*[=+@-]/.test(String(value)) ? "'" : '') + String(value).replace(/"/g, '""') + '"';
    const csv = '\ufeff' + [headers, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = filename; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000); notify(rows.length + ' records exported.');
  }
  function resetFilters() {
    ['sent-search', 'sent-method', 'sent-from', 'sent-to', 'sent-hospital', 'sent-department', 'activity-search', 'activity-type'].forEach((id) => { if ($(id)) $(id).value = ''; });
    sentView = settings.sentView;
  }
  function handleClick(event) {
    const leaflet = event.target.closest('[data-dashboard-leaflet]');
    if (leaflet) { if (scopedLeaflets().some((item) => item.id === leaflet.dataset.dashboardLeaflet)) context.manageLeaflet(leaflet.dataset.dashboardLeaflet); return; }
    const view = event.target.closest('[data-sent-view]');
    if (view) { sentView = view.dataset.sentView; renderSent(); return; }
    const control = event.target.closest('[data-dashboard-action]');
    if (!control) return;
    const action = control.dataset.dashboardAction;
    if (action === 'add') context.addLeaflet();
    else if (action === 'review') context.reviewLeaflets();
    else if (action === 'ready') context.filterReady();
    else if (action === 'statistics') { sentView = 'statistics'; context.setSection('sent', true); }
    else if (['requests', 'sent', 'leaflets'].includes(action)) context.setSection(action, true);
    else if (action === 'clear-sent') { ['sent-search', 'sent-method', 'sent-from', 'sent-to', 'sent-hospital', 'sent-department'].forEach((id) => { if ($(id)) $(id).value = ''; }); renderSent(); }
    else if (action === 'discard-settings') { renderSettings(); notify('Unsaved preferences discarded.'); }
    else if (action === 'export-sent') { const records = sentRecords(); if (records.length) exportCsv('patient-pigeon-distributions.csv', ['Leaflet', 'Hospital', 'Department', 'Clinician', 'Method', 'Timestamp', 'Sample'], records.map((item) => [item.title, item.hospital, item.department, item.clinician, methods[item.method], item.sentAt, item.sample ? 'Yes' : 'No'])); }
    else if (action === 'export-activity') { const events = activityRecords(); if (events.length) exportCsv('patient-pigeon-activity.csv', ['Actor', 'Type', 'Action', 'Item', 'Hospital', 'Department', 'Timestamp', 'Sample'], events.map((item) => [item.actor, item.action, item.detail, item.item, item.hospital, item.department, item.timestamp, item.sample ? 'Yes' : 'No'])); }
  }
  function render() {
    renderOverview(); renderSent(); renderActivity(); $('profile-scope').textContent = context.scopeLabel();
  }
  function init() {
    reset(false);
    $('overview').innerHTML = overviewMarkup(); $('sent').innerHTML = sentMarkup(); $('settings').innerHTML = settingsMarkup();
    [$('overview'), $('sent'), $('settings')].forEach((root) => root.addEventListener('click', handleClick));
    ['sent-search', 'sent-method', 'sent-from', 'sent-to'].forEach((id) => $(id).addEventListener(id === 'sent-search' ? 'input' : 'change', renderSent));
    if (isSiteAdmin) ['sent-hospital', 'sent-department'].forEach((id) => $(id).addEventListener('change', renderSent));
    ['sent-from', 'sent-to'].forEach((id) => $(id).setAttribute('aria-describedby', 'sent-error'));
    ['activity-search', 'activity-type'].forEach((id) => $(id).addEventListener(id === 'activity-search' ? 'input' : 'change', renderActivity));
    $('settings-form').addEventListener('submit', saveSettings);
    $('settings-form').addEventListener('input', (event) => { event.target.removeAttribute('aria-invalid'); $('settings-error').textContent = ''; });
    $('reset-demo').addEventListener('click', context.resetDemo);
    $('switch-admin-role').addEventListener('click', () => { try { sessionStorage.removeItem('patient-pigeon-admin-role'); } catch (_) { /* No saved session. */ } });
    renderSettings();
  }
  return { init, reset, log, render, renderSettings, resetFilters, reviewDays: () => settings.reviewDays, view: () => settings.view };
};
