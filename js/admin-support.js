/* Overview, distribution history and workspace preferences share the shell's live state. */
window.PatientPigeonAdminSupport = function (context) {
  'use strict';
  const { $, escape: esc, isSiteAdmin, inScope, dateOffset, notify } = context;
  const methods = { email: 'Email', sms: 'SMS', qr: 'QR generated' };
  const empty = (message) => '<p class="admin-empty">' + esc(message) + '</p>';
  const button = (label, action, extra = '') => '<button type="button" class="admin-button" data-dashboard-action="' + action + '" ' + extra + '>' + label + '</button>';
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
  const defaults = () => ({ name: context.defaultName, view: 'compressed', reviewDays: 180, reviewReminders: true, requestReminders: true });
  let history = [], settings = defaults(), statsOpen = false, listOpen = false;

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
    settings = defaults(); statsOpen = false; listOpen = false; context.onProfileChange(settings.name);
  }
  function log(action, detail, item, siteOnly = false) {
    // Keep leaflet timestamps alongside the administrative activity log.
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
    const sections = [
      ['leaflets', 'Leaflets', 'Add, edit and review patient information leaflets.'],
      ['sent', 'Sent leaflets', 'Sending history, statistics and department activity.'],
      ['clinicians', 'Clinicians', isSiteAdmin ? 'Manage department assignments and admin roles.' : 'View your department’s clinicians and manage their access.'],
      ...(isSiteAdmin ? [
        ['department-admins', 'Department admins', 'Review admin requests and manage department administrators.'],
        ['departments', 'Departments', 'Create and manage hospital departments.']
      ] : []),
      ['settings', 'Settings', 'Profile and workspace preferences.']
    ];
    return '<h2 class="admin-sr-only">Overview</h2>'
      + '<div class="dashboard-quick-actions" role="group" aria-label="Quick actions">'
      + button('Add PDF leaflet', 'add') + button('View statistics', 'statistics') + '</div>'
      + '<section id="overview-attention" class="overview-attention" aria-labelledby="overview-attention-title" hidden><h3 id="overview-attention-title">Needs attention</h3><div id="overview-reminders" class="dashboard-reminders"></div></section>'
      + '<nav class="overview-links" aria-label="Workspace sections">'
      + sections.map(([section, title, description]) => '<a class="overview-link" href="#' + section + '" data-dashboard-action="' + section + '"><span><strong>' + esc(title) + '</strong><span>' + esc(description) + '</span></span><span class="overview-link-arrow" aria-hidden="true">→</span></a>').join('')
      + '</nav>';
  }
  function renderOverview() {
    const review = scopedLeaflets().filter((item) => item.publication !== 'Archived' && reviewState(item) !== 'Reviewed');
    const pending = isSiteAdmin ? context.requests().filter((item) => item.role === 'Department admin' && item.status === 'Pending') : [];
    const reminders = [];
    if (settings.reviewReminders && review.length) reminders.push(button(review.length + ' leaflet' + (review.length === 1 ? ' needs' : 's need') + ' review →', 'review'));
    if (isSiteAdmin && settings.requestReminders && pending.length) reminders.push(button(pending.length + ' pending admin request' + (pending.length === 1 ? '' : 's') + ' →', 'requests'));
    $('overview-reminders').innerHTML = reminders.join('');
    $('overview-reminders').hidden = $('overview-attention').hidden = !reminders.length;
  }
  function sentMarkup() {
    return '<h2 class="admin-sr-only">Sent leaflets</h2>'
      + '<div class="admin-filters sent-filters"><div class="field sent-search"><label for="sent-search">Search leaflets or clinicians</label><input type="search" id="sent-search" placeholder="Title or clinician name"></div>'
      + '<div class="field"><label for="sent-method">Method</label><select id="sent-method"><option value="">All methods</option><option value="email">Email</option><option value="sms">SMS</option><option value="qr">QR generated</option></select></div>'
      + (isSiteAdmin ? '<div class="field"><label for="sent-hospital">Hospital</label><select id="sent-hospital"></select></div><div class="field"><label for="sent-department">Department</label><select id="sent-department"></select></div>' : '')
      + '<div class="field"><label for="sent-from">From</label><input type="date" id="sent-from" min="1900-01-01" max="9999-12-31"></div><div class="field"><label for="sent-to">To</label><input type="date" id="sent-to" min="1900-01-01" max="9999-12-31"></div>' + button('Clear filters', 'clear-sent') + '</div><p id="sent-error" class="admin-error" role="alert"></p>'
      + '<p class="admin-muted sent-count" id="sent-count" role="status"></p>'
      + '<section class="admin-panel sent-section" aria-labelledby="sent-stats-title"><div class="sent-section-head"><h3 id="sent-stats-title">Statistics</h3></div><div id="sent-stats-main"></div><div id="sent-statistics" hidden></div><button type="button" class="admin-button sent-expand" id="sent-stats-toggle" aria-expanded="false" aria-controls="sent-statistics">Show more statistics</button></section>'
      + '<section class="admin-panel sent-section" aria-labelledby="sent-recent-title"><div class="sent-section-head"><h3 id="sent-recent-title">Recent sent leaflets</h3></div><div id="sent-list"></div><button type="button" class="admin-button sent-expand" id="sent-list-toggle" aria-expanded="false" aria-controls="sent-list">Show all</button></section>';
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
    const main = '<div class="dashboard-stats sent-method-stats"><div class="dashboard-stat"><span>Total sent</span><strong>' + records.length + '</strong></div>' + Object.entries(methods).map(([method, label]) => '<div class="dashboard-stat"><span>' + label + '</span><strong>' + records.filter((item) => item.method === method).length + '</strong></div>').join('') + '</div>';
    const more = '<div class="dashboard-grid">'
      + '<section class="admin-panel"><h3>Distribution over time</h3>' + trend(records, from <= to ? from : to, to, 'sent-chart') + '</section>'
      + '<section class="admin-panel"><h3>Most distributed leaflets</h3><ol class="dashboard-popular">' + [...popular].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([title, count]) => '<li><span>' + esc(title) + '</span><strong>' + count + '</strong></li>').join('') + '</ol></section></div><section class="admin-panel dashboard-section"><h3>Department activity</h3>' + departmentTable(records, { hospital: $('sent-hospital')?.value, department: $('sent-department')?.value }) + '</section>';
    return { main, more };
  }
  function renderSent() {
    refreshSentScope();
    const records = sentRecords();
    $('sent-count').textContent = records.length + ' of ' + scopedDeliveries().length + ' distributions';
    const none = empty('No distributions match these filters.');
    const stats = records.length ? sentStatistics(records) : null;
    $('sent-stats-main').innerHTML = stats ? stats.main : none;
    $('sent-statistics').innerHTML = stats ? stats.more : '';
    $('sent-statistics').hidden = !statsOpen || !stats;
    $('sent-stats-toggle').hidden = !stats;
    $('sent-stats-toggle').setAttribute('aria-expanded', String(statsOpen && Boolean(stats)));
    $('sent-stats-toggle').textContent = statsOpen ? 'Show fewer statistics' : 'Show more statistics';
    $('sent-list').innerHTML = records.length ? compressedSent(listOpen ? records : records.slice(0, 3)) : none;
    $('sent-list-toggle').hidden = records.length <= 3;
    $('sent-list-toggle').setAttribute('aria-expanded', String(listOpen));
    $('sent-list-toggle').textContent = listOpen ? 'Show fewer' : 'Show all ' + records.length;
  }
  function settingsMarkup() {
    return '<div class="admin-heading"><div><h2>Settings</h2></div></div><form id="settings-form" class="admin-form" novalidate><div class="settings-grid">'
      + '<fieldset class="admin-panel"><legend>Profile</legend><div class="field"><label for="setting-name">Display name</label><input id="setting-name" name="name" maxlength="100" autocomplete="name" required></div><div class="field"><label for="setting-email">NHS email</label><input id="setting-email" type="email" value="' + esc(context.email) + '" readonly></div><p class="admin-muted">' + (isSiteAdmin ? 'Site admin' : 'Department admin') + '</p><p id="profile-scope" class="admin-muted">' + esc(context.scopeLabel()) + '</p></fieldset>'
      + '<fieldset class="admin-panel"><legend>Workspace preferences</legend><div class="field"><label for="setting-view">Default leaflet view</label><select id="setting-view"><option value="grid">Grid</option><option value="compressed">Compressed</option></select></div></fieldset>'
      + '<fieldset class="admin-panel"><legend>Notifications</legend><p class="admin-muted">Show reminders in Overview.</p><label class="settings-checkbox"><input id="setting-review-reminders" type="checkbox"><span>Leaflets needing review</span></label>' + (isSiteAdmin ? '<label class="settings-checkbox"><input id="setting-request-reminders" type="checkbox"><span>Pending admin requests</span></label>' : '') + '</fieldset>'
      + (isSiteAdmin ? '<fieldset class="admin-panel"><legend>System defaults</legend><div class="field"><label for="setting-days">New leaflet review interval (days)</label><input type="number" id="setting-days" min="1" max="3650" step="1" required></div><p class="admin-muted">Used for new leaflets. Existing review dates stay as recorded.</p></fieldset>' : '')
      + '</div><p id="settings-error" class="admin-error" role="alert"></p><div class="admin-actions"><button type="submit" class="submit-btn">Save preferences</button>' + button('Discard changes', 'discard-settings') + '</div></form>';
  }
  function renderSettings() {
    $('setting-name').value = settings.name; $('setting-view').value = settings.view;
    $('setting-review-reminders').checked = settings.reviewReminders;
    if (isSiteAdmin) { $('setting-days').value = settings.reviewDays; $('setting-request-reminders').checked = settings.requestReminders; }
    $('settings-error').textContent = ''; $('setting-name').removeAttribute('aria-invalid'); $('setting-days')?.removeAttribute('aria-invalid');
  }
  function saveSettings(event) {
    event.preventDefault();
    const name = $('setting-name').value.trim(), days = isSiteAdmin ? Number($('setting-days').value) : settings.reviewDays;
    const invalid = !name || name.length > 100 ? $('setting-name') : isSiteAdmin && (!Number.isInteger(days) || days < 1 || days > 3650) ? $('setting-days') : null;
    if (invalid) { invalid.setAttribute('aria-invalid', 'true'); $('settings-error').textContent = invalid.id === 'setting-name' ? 'Enter a display name of up to 100 characters.' : 'Enter a review interval from 1 to 3650 whole days.'; invalid.focus(); return; }
    if (!['grid', 'compressed'].includes($('setting-view').value)) return;
    const updated = { name, view: $('setting-view').value, reviewDays: days,
      reviewReminders: $('setting-review-reminders').checked, requestReminders: isSiteAdmin ? $('setting-request-reminders').checked : settings.requestReminders };
    const changed = JSON.stringify(updated) !== JSON.stringify(settings);
    settings = updated; context.onProfileChange(name);
    if (changed) log('settings', 'Updated workspace preferences', { title: name, ...(isSiteAdmin ? {} : { departmentId: context.departments().find((item) => inScope({ departmentId: item.id }))?.id }) }, isSiteAdmin);
    context.setView(settings.view); statsOpen = false; listOpen = false; renderSettings(); context.render(); notify('Preferences saved.');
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
    statsOpen = false; listOpen = false;
  }
  function handleClick(event) {
    if (event.target.closest('#sent-stats-toggle')) { statsOpen = !statsOpen; renderSent(); return; }
    if (event.target.closest('#sent-list-toggle')) { listOpen = !listOpen; renderSent(); return; }
    const control = event.target.closest('[data-dashboard-action]');
    if (!control) return;
    if (control.tagName === 'A') {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
    }
    const action = control.dataset.dashboardAction;
    if (action === 'add') context.addLeaflet();
    else if (action === 'review') context.reviewLeaflets();
    else if (action === 'ready') context.filterReady();
    else if (action === 'statistics') { statsOpen = true; context.setSection('sent', true); }
    else if (['requests', 'clinicians', 'sent', 'leaflets', 'department-admins', 'departments', 'settings'].includes(action)) context.setSection(action, true);
    else if (action === 'clear-sent') { ['sent-search', 'sent-method', 'sent-from', 'sent-to', 'sent-hospital', 'sent-department'].forEach((id) => { if ($(id)) $(id).value = ''; }); renderSent(); }
    else if (action === 'discard-settings') { renderSettings(); notify('Unsaved preferences discarded.'); }
    else if (action === 'export-sent') { const records = sentRecords(); if (records.length) exportCsv('patient-pigeon-distributions.csv', ['Leaflet', 'Hospital', 'Department', 'Clinician', 'Method', 'Timestamp', 'Sample'], records.map((item) => [item.title, item.hospital, item.department, item.clinician, methods[item.method], item.sentAt, item.sample ? 'Yes' : 'No'])); }
  }
  function render() {
    renderOverview(); renderSent(); $('profile-scope').textContent = context.scopeLabel();
  }
  function init() {
    reset(false);
    $('overview').innerHTML = overviewMarkup(); $('sent').innerHTML = sentMarkup(); $('settings').innerHTML = settingsMarkup();
    [$('overview'), $('sent'), $('settings')].forEach((root) => root.addEventListener('click', handleClick));
    ['sent-search', 'sent-method', 'sent-from', 'sent-to'].forEach((id) => $(id).addEventListener(id === 'sent-search' ? 'input' : 'change', renderSent));
    if (isSiteAdmin) ['sent-hospital', 'sent-department'].forEach((id) => $(id).addEventListener('change', renderSent));
    ['sent-from', 'sent-to'].forEach((id) => $(id).setAttribute('aria-describedby', 'sent-error'));
    $('settings-form').addEventListener('submit', saveSettings);
    $('settings-form').addEventListener('input', (event) => { event.target.removeAttribute('aria-invalid'); $('settings-error').textContent = ''; });
    renderSettings();
  }
  return { init, reset, log, render, renderSettings, resetFilters, reviewDays: () => settings.reviewDays, view: () => settings.view };
};
