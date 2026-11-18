/* Supporting demo screens share the admin state and scope checks. */
window.PatientPigeonAdminSupport = function (context) {
  'use strict';
  const { $, escape: esc, isSiteAdmin, inScope, openDialog, notify, dateOffset } = context;
  let history = [];
  let images = [];
  let settings;
  const defaults = () => ({ view: 'grid', reviewDays: 180 });
  const sampleHistory = () => {
    const events = context.departments().flatMap((department, index) => {
      const hospital = context.hospitals().find((hospital) => hospital.id === department.hospitalId).name;
      const leaflet = context.leaflets().find((item) => item.departmentId === department.id);
      return [
        { actor: 'Alex Morgan (sample site admin)', action: 'department', detail: 'Updated department details', item: department.name, siteOnly: true },
        { actor: 'Sample department administrator', action: 'leaflet', detail: leaflet ? 'Reviewed leaflet details' : 'Checked department leaflet library', item: leaflet?.title || department.name }
      ].map((event, eventIndex) => ({ ...event, departmentId: department.id, department: department.name, hospital,
        timestamp: new Date(Date.now() - (index * 2 + eventIndex + 1) * 21600000).toISOString(), sample: true }));
    });
    [
      ['account', 'Approved clinician account', 'Dr Rowan Stewart'],
      ['permission', 'Assigned department administrator', 'Jordan Reid · Aberdeen Royal Infirmary / Emergency Department (ED)'],
      ['image', 'Added image-library placeholder', 'Patient information cover — no image uploaded'],
      ['settings', 'Updated default review interval', '180 days']
    ].forEach(([action, detail, item], index) => events.push({ actor: 'Alex Morgan (sample site admin)', action, detail, item,
      siteOnly: true, timestamp: new Date(Date.now() - (index + 5) * 86400000).toISOString(), sample: true }));
    return events.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
  };
  function release(image) { if (image.local) URL.revokeObjectURL(image.url); }
  function reset(scoped) {
    if (scoped) history = history.filter((event) => !inScope(event)).concat(sampleHistory().filter(inScope));
    else {
      images.forEach(release);
      images = [
        ['Patient information cover', 'General information', 'Cover image for a patient information leaflet'],
        ['Hospital and clinic', 'Hospital / appointments', 'Hospital or outpatient clinic'],
        ['Injury and recovery', 'Emergency care', 'Patient injury and recovery guidance'],
        ['Joint care', 'Rheumatology / joints', 'Joint care and rheumatology information'],
        ['Medication advice', 'Medicines', 'Patient medication information'],
        ['Appointment preparation', 'SAC / appointments', 'Preparing for a hospital appointment']
      ].map(([title, category, alt], index) => ({
        id: 'image-' + index, title, category, alt, source: '', rights: '', url: '', local: false
      }));
      history = sampleHistory();
      settings = defaults();
    }
  }
  function log(action, detail, item, siteOnly = false) {
    history.unshift({ actor: context.administrator, action, detail, item: item.title || item.name || String(item),
      departmentId: item.departmentId || '', hospital: item.hospital || '', department: item.department || '',
      siteOnly, timestamp: new Date().toISOString() });
  }
  function exportCsv(filename, headers, rows) {
    // Quote every field and neutralise spreadsheet formula prefixes, including leading whitespace.
    const cell = (value) => '"' + (/^[\s\u0000-\u001f]*[=+@-]/.test(String(value)) ? "'" : '') + String(value).replace(/"/g, '""') + '"';
    const csv = [headers, ...rows].map((row) => row.map(cell).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = filename; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(rows.length + ' visible records exported. Recipient contact details are excluded.');
  }
  function usageRecords() {
    const start = $('usage-from').value, end = $('usage-to').value;
    const hospital = $('usage-hospital').value, department = $('usage-department').value;
    return window.PatientPigeonDeliveries.list().filter(inScope).filter((item) => {
      const day = localDay(item.sentAt);
      return (!start || day >= start) && (!end || day <= end) && (!$('usage-method').value || item.method === $('usage-method').value)
        && (!isSiteAdmin || ((!hospital || item.hospital === hospital) && (!department || item.department === department)));
    }).sort((a, b) => Date.parse(b.sentAt) - Date.parse(a.sentAt));
  }
  function localDay(timestamp) {
    const date = new Date(timestamp);
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
  }
  function activityRecords() {
    const search = $('activity-search').value.toLowerCase().trim(), action = $('activity-type').value;
    return history.filter((event) => isSiteAdmin || (!event.siteOnly && inScope(event)))
      .filter((event) => (!action || event.action === action) && [event.actor, event.detail, event.item, event.hospital, event.department].join(' ').toLowerCase().includes(search));
  }
  const empty = (text) => '<p class="admin-empty">' + text + '</p>';
  function renderReports() {
    const records = usageRecords(), activity = activityRecords();
    $('usage-count').textContent = records.length + ' simulated distribution records';
    $('usage-stats').innerHTML = [['email', 'Email'], ['sms', 'SMS'], ['qr', 'QR generated']].map(([key, label]) => '<div class="admin-stat"><strong>' + records.filter((item) => item.method === key).length + '</strong><span>' + label + '</span></div>').join('');
    const counts = new Map();
    records.forEach((item) => counts.set(item.title, (counts.get(item.title) || 0) + 1));
    $('usage-popular').innerHTML = counts.size ? '<ol class="admin-popular">' + [...counts].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([title, count]) => '<li>' + esc(title) + ' <strong>— ' + count + '</strong></li>').join('') + '</ol>' : empty('No distribution records match these filters.');
    $('usage-list').innerHTML = records.length ? records.map((item) => '<article class="admin-record"><h3>' + esc(item.title) + '</h3><p>' + esc(item.hospital + ' / ' + item.department) + '</p><p class="admin-muted">' + esc(item.clinician + ' · ' + (item.method === 'qr' ? 'QR generated' : item.method === 'sms' ? 'SMS (simulated)' : 'Email (simulated)') + ' · ' + new Date(item.sentAt).toLocaleString('en-GB')) + (item.sample ? ' · Sample entry' : '') + '</p></article>').join('') : empty('No distribution records match these filters.');
    $('activity-count').textContent = activity.length + ' visible activity entries';
    $('activity-list').innerHTML = activity.length ? activity.map((event) => '<article class="admin-record"><h3>' + esc(event.detail) + '</h3><p>' + esc(event.item) + '</p><p>' + esc(event.hospital ? event.hospital + ' / ' + event.department : 'Site-wide') + '</p><p class="admin-muted">' + esc(event.actor + ' · ' + new Date(event.timestamp).toLocaleString('en-GB')) + (event.sample ? ' · Sample entry' : '') + '</p></article>').join('') : empty('No administrative activity matches these filters.');
  }
  function refreshUsageScope() {
    const records = window.PatientPigeonDeliveries.list().filter(inScope);
    const fill = (id, values, label) => {
      const selected = $(id).value;
      $(id).innerHTML = '<option value="">' + label + '</option>' + [...new Set(values)].sort().map((value) => '<option value="' + esc(value) + '">' + esc(value) + '</option>').join('');
      if ([...$(id).options].some((option) => option.value === selected)) $(id).value = selected;
    };
    fill('usage-hospital', records.map((item) => item.hospital), 'All hospitals');
    fill('usage-department', records.filter((item) => !$('usage-hospital').value || item.hospital === $('usage-hospital').value).map((item) => item.department), 'All departments');
  }
  function available(image) { return image.url && image.source.trim() && image.rights.trim(); }
  function picker(selected) {
    return '<div class="field"><label for="edit-image">Shared image (optional)</label><select name="imageId" id="edit-image"><option value="">No image / PDF cover</option>' + images.filter(available).map((image) => '<option value="' + image.id + '"' + (image.id === selected ? ' selected' : '') + '>' + esc(image.title) + '</option>').join('') + '</select><small>Only images with source and usage-rights metadata are available.</small></div>';
  }
  function imageMarkup(id, className = 'admin-selected-image') {
    const image = images.find((item) => item.id === id);
    return image?.url ? '<img class="' + className + '" src="' + esc(image.url) + '" alt="' + esc(image.alt) + '">' : '';
  }
  function renderImages() {
    $('image-list').innerHTML = images.length ? images.map((image) => {
      const assigned = context.leaflets().filter((item) => item.imageId === image.id).length;
      return '<article class="admin-panel">' + (image.url ? imageMarkup(image.id) : '<div class="admin-image-placeholder"><span>No image uploaded</span><small>Demo placeholder</small></div>') + '<h3>' + esc(image.title) + '</h3><dl class="admin-image-meta">' + [['Category / body part', image.category || 'Not set'], ['Alt text', image.alt], ['Source', image.source || 'Not added'], ['Usage rights', image.rights || 'Not added']].map(([key, value]) => '<dt>' + key + '</dt><dd>' + esc(value) + '</dd>').join('') + '</dl><p class="admin-muted">' + (available(image) ? 'Available in leaflet picker' : image.url ? 'Complete source and rights to enable selection' : 'Add an image, source and rights to enable selection') + ' · ' + assigned + ' leaflet(s)</p>' + (isSiteAdmin ? '<div class="admin-actions"><button class="admin-button" data-image-edit="' + image.id + '" data-focus="image-edit-' + image.id + '">Edit</button><button class="admin-button admin-danger" data-image-remove="' + image.id + '" data-focus="image-remove-' + image.id + '">Remove</button></div>' : '') + '</article>';
    }).join('') : empty('No shared images yet.');
  }
  function imageForm(image) {
    if (!isSiteAdmin) return;
    openDialog(image ? 'Edit image' : 'Add local image', '<form id="image-form" class="admin-form"><p class="admin-muted">PNG, JPEG, WebP or AVIF, up to 5 MB. Files stay in memory until reload. Recording rights does not verify them.</p><div class="field"><label for="image-file">' + (image ? 'Replace image (optional)' : 'Image file') + '</label><input id="image-file" type="file" accept="image/png,image/jpeg,image/webp,image/avif"' + (image ? '' : ' required') + '></div>' + [['title', 'Title'], ['category', 'Category / body-part tags'], ['alt', 'Alt text'], ['source', 'Source'], ['rights', 'Licence / usage rights']].map(([key, label]) => '<div class="field"><label for="image-' + key + '">' + label + '</label><input id="image-' + key + '" maxlength="500" value="' + esc(image?.[key] || '') + '"' + (['title', 'alt'].includes(key) ? ' required' : '') + '></div>').join('') + '<p id="image-error" class="admin-error" role="alert"></p><div class="admin-actions"><button type="button" class="admin-button" data-cancel>Cancel</button><button type="submit" class="submit-btn">Save image</button></div></form>');
    $('image-form').addEventListener('submit', async (event) => {
      event.preventDefault();
      const form = event.currentTarget, button = form.querySelector('[type="submit"]'), file = $('image-file').files[0];
      if (button.disabled) return;
      const data = Object.fromEntries(['title', 'category', 'alt', 'source', 'rights'].map((key) => [key, $('image-' + key).value.trim()]));
      if (!data.title || !data.alt) { $('image-error').textContent = 'Enter a title and alt text.'; return; }
      if (image && context.leaflets().some((item) => item.imageId === image.id) && (!data.source || !data.rights)) { $('image-error').textContent = 'An assigned image must keep its source and usage-rights information.'; return; }
      if (!image && !file) { $('image-error').textContent = 'Choose an image file.'; return; }
      let url = image?.url;
      if (file) {
        if (!['image/png', 'image/jpeg', 'image/webp', 'image/avif'].includes(file.type) || file.size > 5 * 1024 * 1024) { $('image-error').textContent = 'Choose PNG, JPEG, WebP or AVIF no larger than 5 MB.'; return; }
        button.disabled = true;
        url = URL.createObjectURL(file);
        try { const preview = new Image(); preview.src = url; await preview.decode(); }
        catch (_) { URL.revokeObjectURL(url); if (form.isConnected) { $('image-error').textContent = 'This image could not be opened.'; button.disabled = false; } return; }
        if (!form.isConnected || !context.dialog.open) { URL.revokeObjectURL(url); return; }
      }
      if (image && file) release(image);
      const saved = { ...image, ...data, id: image?.id || 'image-local-' + crypto.randomUUID(), url, local: file ? true : image?.local };
      if (image) images[images.indexOf(image)] = saved; else images.push(saved);
      log('image', image ? 'Updated shared image' : 'Added shared image', saved, true);
      context.render(); notify('Image saved.' + (available(saved) ? '' : ' Add source and rights before selecting it for a leaflet.')); context.dialog.close();
    });
  }
  function renderSettings() {
    $('setting-view').value = settings.view;
    $('setting-days').value = settings.reviewDays;
  }
  function init() {
    reset(false);
    ['usage-from', 'usage-to', 'usage-method', 'usage-hospital', 'usage-department'].forEach((id) => $(id).addEventListener('change', () => { refreshUsageScope(); renderReports(); }));
    ['activity-search', 'activity-type'].forEach((id) => $(id).addEventListener('input', renderReports));
    document.querySelectorAll('[data-report-view]').forEach((button) => button.addEventListener('click', () => {
      document.querySelectorAll('[data-report-view]').forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
      $('usage-report').hidden = button.dataset.reportView !== 'usage'; $('activity-report').hidden = button.dataset.reportView !== 'activity';
    }));
    $('usage-clear').addEventListener('click', () => { ['usage-from', 'usage-to', 'usage-method', 'usage-hospital', 'usage-department'].forEach((id) => $(id).value = ''); refreshUsageScope(); renderReports(); });
    $('export-usage').addEventListener('click', () => exportCsv('patient-pigeon-usage.csv', ['Leaflet', 'Hospital', 'Department', 'Clinician', 'Method', 'Timestamp'], usageRecords().map((item) => [item.title, item.hospital, item.department, item.clinician, item.method === 'qr' ? 'QR generated' : item.method + ' (simulated)', item.sentAt])));
    $('export-activity').addEventListener('click', () => exportCsv('patient-pigeon-activity.csv', ['Actor', 'Action type', 'Action', 'Item', 'Hospital', 'Department', 'Timestamp', 'Sample'], activityRecords().map((event) => [event.actor, event.action, event.detail, event.item, event.hospital, event.department, event.timestamp, event.sample ? 'Yes' : 'No'])));
    $('add-image').addEventListener('click', () => imageForm());
    $('image-list').addEventListener('click', (event) => {
      if (!isSiteAdmin) return;
      const edit = event.target.closest('[data-image-edit]'), remove = event.target.closest('[data-image-remove]');
      const image = images.find((item) => item.id === (edit?.dataset.imageEdit || remove?.dataset.imageRemove));
      if (!image) return;
      if (edit) imageForm(image);
      else if (context.leaflets().some((item) => item.imageId === image.id)) notify('This image is assigned to a leaflet. Remove the leaflet selection before deleting it.');
      else context.confirm('Remove image?', 'Remove “' + image.title + '” from this demo?', 'Remove image', () => { release(image); images = images.filter((item) => item !== image); log('image', 'Removed shared image', image, true); notify('Image removed.'); }, true);
    });
    $('settings-form').addEventListener('submit', (event) => {
      event.preventDefault(); if (!isSiteAdmin) return;
      const days = Number($('setting-days').value), view = $('setting-view').value;
      if (!Number.isInteger(days) || days < 1 || days > 3650 || !['grid', 'compressed'].includes(view)) return;
      if (days !== settings.reviewDays || view !== settings.view) { settings = { view, reviewDays: days }; log('settings', 'Updated system preferences', { title: 'Default leaflet view: ' + view + '; review interval: ' + days + ' days' }, true); }
      context.setView(view); context.render(); notify('System preferences saved. New leaflet forms use a ' + days + '-day review interval.');
    });
    $('settings-cancel').addEventListener('click', () => { renderSettings(); notify('Unsaved settings discarded.'); });
    renderSettings();
    window.addEventListener('pagehide', () => images.forEach(release));
  }
  return { init, reset, log, picker, imageMarkup, validImage: (id) => !id || images.some((image) => image.id === id && available(image)),
    reviewDays: () => settings.reviewDays, view: () => settings.view,
    render() { refreshUsageScope(); renderReports(); renderImages(); }, renderSettings };
};
