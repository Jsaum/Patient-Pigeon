(function () {
  'use strict';
  let role;
  try { role = sessionStorage.getItem('patient-pigeon-admin-role'); } catch (_) { /* Return to login. */ }
  if (!['site', 'department'].includes(role)) { window.location.replace('login.html'); return; }
  const isSiteAdmin = role === 'site';
  const defaultName = isSiteAdmin ? 'John Doe' : 'Jordan Taylor';
  let administrator = defaultName + (isSiteAdmin ? ' (site admin)' : ' (department admin)');
  const restrictedSections = ['requests', 'department-admins', 'departments'];
  const $ = (id) => document.getElementById(id);
  const dialog = $('admin-dialog');
  const accountStore = window.PatientPigeonAccounts;
  const hospitalRecords = accountStore.hospitals;
  const hospitals = hospitalRecords.map((hospital) => hospital.name);
  let departments, leaflets, requests, users, originalLeaflets, support, leafletUI, accounts, returnFocus;
  const jordan = () => users.find((item) => item.id === 'user-jordan');
  const inDepartment = (item) => Boolean(item && jordan()?.isDepartmentAdmin) && (item.departmentId
    ? item.departmentId === jordan().departmentId
    : item.hospital === jordan().hospital && Boolean(departments.find((department) => department.id === jordan().departmentId)?.history.includes(item.department)));
  const inScope = (item) => Boolean(item) && (isSiteAdmin || inDepartment(item));
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  function dateOffset(days) {
    const date = new Date(); date.setDate(date.getDate() + days);
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  }
  function departmentFor(item) { return departments.find((department) => department.id === item?.departmentId); }
  function withScope(item) {
    return Object.defineProperties(item, {
      hospital: { get() { return hospitalRecords.find((hospital) => hospital.id === departmentFor(this)?.hospitalId)?.name || ''; }, enumerable: true, configurable: true },
      department: { get() { return departmentFor(this)?.name || ''; }, enumerable: true, configurable: true }
    });
  }
  function migrateScope(item) {
    const hospital = hospitalRecords.find((record) => record.name === item.hospital);
    const department = departments.find((record) => record.hospitalId === hospital?.id && (record.name === item.department || record.history?.includes(item.department)));
    return withScope({ ...item, departmentId: department.id });
  }
  function seed() {
    if (leaflets) leaflets.forEach((item) => leafletUI?.release(item));
    const departmentNames = ['Emergency Department (ED)', 'Rheumatology', 'AMIA'];
    loadAccounts();
    const records = [
      ['Head injury: advice for adults', hospitals[0], departmentNames[0], 'Published', 'Reviewed', 120],
      ['Ankle injury: patient information', hospitals[0], departmentNames[0], 'Published', 'Reviewed', 90],
      ['Methotrexate: patient information', hospitals[0], departmentNames[1], 'Published', 'Outdated', -10],
      ['Preparing for your appointment', hospitals[1], departmentNames[2], 'Draft', 'Pending review', 60],
      ['After your hospital visit', hospitals[2], departmentNames[0], 'Published', 'Pending review', 90],
      ['Wrist injury: patient information', hospitals[1], departmentNames[0], 'Archived', 'Reviewed', 180]
    ];
    leaflets = records.map((item, index) => ({
      id: 'leaflet-' + (index + 1), imageId: '', createdAt: dateOffset(-90 - index * 7), updatedAt: dateOffset(-index * 3), title: item[0], hospital: item[1], department: item[2],
      publication: item[3], review: item[4], reviewDate: dateOffset(item[5]),
      reference: 'DEMO-PIL-' + String(index + 1).padStart(3, '0'),
      pdf: { name: 'demo-leaflet.pdf', url: '../../assets/demo-leaflet.pdf', local: false },
      reviewer: item[4] === 'Pending review' ? '' : 'John Doe (reviewer)',
      approvalDate: item[4] === 'Pending review' ? '' : dateOffset(-60)
    })).map(migrateScope);
    originalLeaflets = leaflets.map((item) => ({ ...item }));
  }

  function loadAccounts() {
    const state = accountStore.read();
    departments = state.departments;
    users = state.users.map(withScope);
    requests = state.requests.filter((item) => item.role === 'Department admin').map(withScope);
  }
  function saveAccounts() { accountStore.save({ departments, users, requests }); }

  function notify(message) { $('admin-feedback').textContent = message; }
  function updateIdentity(name = defaultName) {
    administrator = name + (isSiteAdmin ? ' (site admin)' : ' (department admin)');
    $('admin-profile-name').textContent = name;
    $('admin-profile-email').textContent = isSiteAdmin ? 'john.doe@nhs.scot' : (jordan()?.email || '');
    $('admin-profile-role').textContent = isSiteAdmin ? 'Site admin' : 'Department admin';
    $('admin-profile-scope').textContent = isSiteAdmin ? 'All hospitals and departments' : jordan().hospital + ' · ' + jordan().department;
  }
  function setMenu(open) {
    const toggle = $('admin-menu-toggle');
    toggle.setAttribute('aria-expanded', String(open));
    document.querySelector('.admin-sidebar').classList.toggle('open', open);
  }
  const panelFor = (name) => $(name === 'department-admins' ? 'admin-people-panel' : name);
  function setSection(name, focus = false) {
    if (name === 'requests') name = 'department-admins';
    const tab = [...document.querySelectorAll('[data-section]')].find((item) => item.dataset.section === name && !item.hidden);
    if (!tab || (!isSiteAdmin && restrictedSections.includes(name))) return;
    document.querySelectorAll('[data-section]').forEach((item) => {
      const selected = item === tab;
      item.setAttribute('aria-selected', String(selected)); item.tabIndex = selected ? 0 : -1;
      panelFor(item.dataset.section).hidden = !selected;
    });
    $('admin-menu-label').textContent = tab.childNodes[0].textContent.trim();
    setMenu(false);
    render();
    if (focus) panelFor(name).focus();
  }
  function openDialog(title, body) {
    if (!dialog.open) returnFocus = { element: document.activeElement, key: document.activeElement?.dataset.focus };
    $('dialog-title').textContent = title; $('dialog-body').innerHTML = body;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    (dialog.querySelector('input, select') || $('dialog-title')).focus();
  }
  function confirm(title, message, label, callback) {
    openDialog(title, '<p>' + esc(message) + '</p><form id="confirm-action"><div class="admin-actions"><button type="button" class="admin-button" data-cancel>Cancel</button><button type="submit" class="admin-button admin-danger">' + esc(label) + '</button></div></form>');
    $('confirm-action').addEventListener('submit', (event) => { event.preventDefault(); callback(); render(); dialog.close(); });
  }
  function render() {
    leafletUI?.render(); accounts?.render(); support?.render();
    const count = requests.filter((item) => item.status === 'Pending').length;
    $('request-nav-count').textContent = count || ''; $('request-nav-count').hidden = !count;
  }
  function resetDemo() {
    confirm('Reset ' + (isSiteAdmin ? 'admin' : 'department') + ' demo?', isSiteAdmin
      ? 'Restore sample leaflets, accounts, departments, preferences, activity and sent history?'
      : 'Restore your department’s sample leaflets, activity and sent history, and your workspace preferences?', 'Reset demo', () => {
      if (isSiteAdmin) { accountStore.reset(); seed(); support.reset(false); accounts.reset(); }
      else if (jordan()?.isDepartmentAdmin) {
        leaflets.filter(inScope).forEach((item) => leafletUI.release(item));
        leaflets = leaflets.filter((item) => !inScope(item)).concat(originalLeaflets.filter(inScope).map((item) => withScope({ ...item })));
        support.reset(true);
      } else return;
      window.PatientPigeonDeliveries.reset(isSiteAdmin ? null : inDepartment);
      leafletUI.reset({ view: support.view() }); support.resetFilters(); support.renderSettings();
      notify('Sample data restored.');
    });
  }
  dialog.addEventListener('close', () => {
    if (dialog.open || !returnFocus) return;
    const replacement = [...document.querySelectorAll('[data-focus]')].find((item) => item.dataset.focus === returnFocus.key);
    const target = returnFocus.element?.isConnected ? returnFocus.element : replacement;
    if (target && target.getClientRects().length) target.focus();
    else {
      const selected = document.querySelector('[data-section][aria-selected="true"]');
      (selected.getClientRects().length ? selected : panelFor(selected.dataset.section)).focus();
    }
    returnFocus = null;
  });
  $('dialog-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', (event) => { if (event.target.closest('[data-cancel]')) dialog.close(); });
  document.querySelector('.admin-tabs').addEventListener('keydown', (event) => {
    const tabs = [...document.querySelectorAll('[data-section]')].filter((tab) => !tab.hidden);
    const index = tabs.indexOf(event.target);
    if (index < 0 || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (['ArrowRight', 'ArrowDown'].includes(event.key) ? 1 : -1) + tabs.length) % tabs.length;
    setSection(tabs[next].dataset.section); tabs[next].focus();
  });
  document.querySelector('.admin-tabs').addEventListener('click', (event) => { const tab = event.target.closest('[data-section]'); if (tab) setSection(tab.dataset.section); });
  $('admin-menu-toggle').addEventListener('click', () => setMenu($('admin-menu-toggle').getAttribute('aria-expanded') !== 'true'));
  const profileDialog = $('admin-profile-dialog');
  $('admin-profile-open').addEventListener('click', () => { profileDialog.showModal(); profileDialog.scrollTop = 0; });
  $('admin-profile-close').addEventListener('click', () => profileDialog.close());
  profileDialog.addEventListener('close', () => $('admin-profile-open').focus());
  $('admin-signout').addEventListener('click', () => { try { sessionStorage.removeItem('patient-pigeon-admin-role'); } catch (_) { /* No saved session. */ } });
  seed();
  support = window.PatientPigeonAdminSupport({
    $, escape: esc, isSiteAdmin, inScope, notify, dateOffset, defaultName,
    email: isSiteAdmin ? 'john.doe@nhs.scot' : jordan().email,
    get administrator() { return administrator; },
    onProfileChange: updateIdentity, render, setSection, resetDemo,
    setView: (view) => leafletUI?.setView(view),
    addLeaflet: () => { setSection('leaflets'); leafletUI.add(); },
    manageLeaflet: (id) => { setSection('leaflets'); leafletUI.manage(id); },
    filterReady: () => { leafletUI.clearFilters(); leafletUI.filter({ status: 'Published', review: 'Reviewed' }); setSection('leaflets', true); },
    reviewLeaflets: () => { leafletUI.clearFilters(); leafletUI.filter({ review: 'needs-review' }); setSection('leaflets', true); },
    scopeLabel: () => isSiteAdmin ? 'All hospitals and departments' : jordan().hospital + ' · ' + jordan().department,
    departments: () => departments, hospitals: () => hospitalRecords, leaflets: () => leaflets, requests: () => requests, users: () => users
  });
  support.init();
  leafletUI = window.PatientPigeonAdminLeaflets({
    root: $('leaflets'), leaflets: () => leaflets, setLeaflets: (records) => { leaflets = records; },
    departments: () => departments, hospitals: () => hospitalRecords,
    inScope, isSiteAdmin, get administrator() { return administrator; }, withScope, notify,
    defaultDepartmentId: () => jordan()?.departmentId, reviewDays: () => support.reviewDays(), initialView: support.view(),
    log: (...args) => support.log(...args), onChange: render
  });
  $('leaflets').innerHTML = leafletUI.markup(); leafletUI.init();
  accounts = window.PatientPigeonAdminAccounts({
    isSiteAdmin, inScope, get administrator() { return administrator; }, dateOffset, openDialog, dialog, notify,
    users: () => users, requests: () => requests, departments: () => departments, hospitals: () => hospitalRecords,
    leaflets: () => leaflets, newId: (prefix) => prefix + crypto.randomUUID(), withScope, log: (...args) => support.log(...args),
    onChange: () => { saveAccounts(); render(); }
  });
  accounts.init();
  document.querySelectorAll('[data-site-only]').forEach((element) => { element.hidden = !isSiteAdmin; });
  const tabs = [...document.querySelectorAll('[data-section]')].filter((tab) => !tab.hidden);
  document.title = (isSiteAdmin ? 'Site admin' : 'Department admin') + ' | Patient Pigeon';
  updateIdentity();
  window.addEventListener('focus', () => { loadAccounts(); render(); });
  if (window.location.hash) window.history.replaceState(null, '', window.location.pathname + window.location.search);
  setSection('overview');
})();
