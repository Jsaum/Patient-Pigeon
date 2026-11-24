/*
 * Leaflet workspace — Agent 3 integration handoff
 *
 * Load css/admin-leaflets.css after admin.css and this script before admin.js.
 * Replace the CONTENTS of section#leaflets with leafletUI.markup(); retain the
 * section's tabpanel attributes. init() creates its own native dialog in body;
 * account/department dialogs continue using #admin-dialog without interference.
 *
 * After seed() and support.init():
 *   leafletUI = window.PatientPigeonAdminLeaflets({
 *     root: $('leaflets'),
 *     leaflets: () => leaflets,
 *     setLeaflets: (records) => { leaflets = records; },
 *     departments: () => departments,
 *     hospitals: () => hospitalRecords,
 *     inScope, isSiteAdmin, administrator, withScope, notify,
 *     defaultDepartmentId: () => jordan()?.departmentId,
 *     reviewDays: () => support.reviewDays(), initialView: support.view(),
 *     log: (type, detail, item) => support.log(type, detail, item),
 *     onChange: () => render()
 *   });
 *   $('leaflets').innerHTML = leafletUI.markup();
 *   leafletUI.init();
 *
 * render() calls leafletUI.render() instead of renderLeaflets(). Settings call
 * leafletUI.setView(view). Overview shortcuts call leafletUI.clearFilters(),
 * then leafletUI.filter({ review: 'needs-review' }) for the review shortcut.
 * After replacing records on reset, call leafletUI.reset({view: support.view()}).
 * Before deleting/replacing records outside this module, call
 * leafletUI.release(item), which releases local PDF/image URLs. reset() also
 * sweeps URLs owned by this module which no longer belong to a live record.
 * Declare `let leafletUI` with the other host state, then assign the factory
 * result after support.init(). In seed/reset, replace old releasePdf callbacks
 * with `(item) => leafletUI?.release(item)` (the first seed runs before init).
 * Reset must run after records/support defaults are restored, outside the
 * account confirmation's callback if that callback later re-renders the host.
 * Optional resolveImage(imageId) returns a legacy image object for migration;
 * new images belong to item.image, never to the old shared Images tab.
 *
 * Remove old leaflet functions/state/listeners from admin.js: clearFilters,
 * renderLeaflets, refreshDepartmentFilter, setLeafletView, leafletActions,
 * leafletCardContent, leafletForm, sourceURL, readFileHeader, releasePdf,
 * leafletHeading, pdfViewer, manageLeaflet, preview, review, reviewMetadata;
 * maxPdfSize/expandedLeaflets/leafletView and old leaflet data-action cases.
 * Keep shared reviewState/eligible/dateOffset, scope and account helpers.
 * Remove managedLeafletId/managerReturnAction and their shared-dialog branching;
 * shared confirmation completion should simply close the account dialog.
 * Remove old leaflet filter/add/view bindings and DOM writes in reset/startup.
 * Remove the Images tab/panel AND its bindings/render calls in admin-support.js;
 * removing only the HTML leaves null-element errors in support.init/render.
 * Do not connect both implementations. This module intentionally uses new IDs
 * and data-lf-* attributes so existing global data-action handlers cannot run.
 *
 * API: markup, init, render, add, manage(id), setView, clearFilters,
 * filter({search, department, status, review}), reset({view}), release, destroy.
 * init/destroy may be repeated. destroy() keeps URLs used by live host records;
 * call release(item) before discarding those records. Permissions stay host-owned;
 * all permission/department checks are repeated at the time of each mutation.
 */
(function () {
  'use strict';

  function createLeafletWorkspace(context) {
    const root = typeof context.root === 'string' ? document.querySelector(context.root) : context.root;
    const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
    const records = () => context.leaflets();
    const departments = () => context.departments();
    const hospitals = () => context.hospitals();
    const today = (days = 0) => {
      const date = new Date(); date.setDate(date.getDate() + days);
      return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
    };
    const dateLabel = (date) => date ? new Date(date + 'T12:00:00').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not recorded';
    const reviewState = (item) => !item.reviewDate || item.reviewDate <= today() ? 'Outdated' : item.review;
    const eligible = (item) => item.publication === 'Published' && reviewState(item) === 'Reviewed';
    const get = (id) => records().find((item) => item.id === id);
    const scope = (item) => Boolean(item) && context.inScope(item);
    const dept = (id) => departments().find((item) => item.id === id);
    const hospital = (id) => hospitals().find((item) => item.id === id);
    const location = (item) => [hospital(dept(item.departmentId)?.hospitalId)?.name || item.hospital, dept(item.departmentId)?.name || item.department].filter(Boolean).join(' · ');
    const imageFor = (item) => item?.image || (item?.imageId && context.resolveImage?.(item.imageId)) || null;
    const allowedDepartments = () => departments().filter((item) => item.active && scope({ departmentId: item.id }));
    const validDepartment = (departmentId, hospitalId) => allowedDepartments().some((item) => item.id === departmentId && item.hospitalId === hospitalId);
    const q = (selector) => root.querySelector(selector);
    const ownedUrls = new Set();
    const expanded = new Set();
    let view = context.initialView === 'grid' ? 'grid' : 'compressed';
    let dialog, initialFocus, managedId, returnAction, step, cleanupStep, initialized = false;
    let filters = { search: '', department: '', status: 'active', review: '' };

    function makeUrl(file) { const url = URL.createObjectURL(file); ownedUrls.add(url); return url; }
    function revoke(url) { if (ownedUrls.delete(url)) URL.revokeObjectURL(url); }
    function release(item) {
      [item?.pdf, item?.image].forEach((asset) => {
        if (!asset?.local || records().some((other) => other !== item && [other.pdf?.url, other.image?.url].includes(asset.url))) return;
        if (ownedUrls.has(asset.url)) revoke(asset.url);
        else URL.revokeObjectURL(asset.url);
      });
    }
    function sweepUrls() {
      const active = new Set(records().flatMap((item) => [item.pdf?.url, item.image?.url]));
      [...ownedUrls].forEach((url) => { if (!active.has(url)) revoke(url); });
    }
    function badge(label) {
      const tone = label === 'Reviewed' ? 'success' : ['Outdated', 'Pending review'].includes(label) ? 'warning' : label === 'Archived' ? 'neutral' : '';
      return '<span class="admin-badge admin-badge-' + tone + '">' + esc(label) + '</span>';
    }
    function button(label, action, id = '', className = 'admin-button') {
      return '<button type="button" class="' + className + '" data-lf-action="' + action + '" data-lf-id="' + esc(id) + '">' + label + '</button>';
    }
    function metadata(entries) {
      return '<dl class="lf-metadata">' + entries.map(([key, value]) => '<div><dt>' + esc(key) + '</dt><dd>' + esc(value) + '</dd></div>').join('') + '</dl>';
    }
    function safeSource(value) {
      try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? url.href : ''; } catch (_) { return ''; }
    }
    function assetUrl(value) {
      try { const url = new URL(value, document.baseURI); return ['http:', 'https:', 'blob:'].includes(url.protocol) ? url.href : ''; } catch (_) { return ''; }
    }
    function cover(item, className = 'lf-cover') {
      const image = imageFor(item), url = image && assetUrl(image.url);
      return url ? '<img class="' + className + '" src="' + esc(url) + '" alt="' + esc(image.alt || '') + '">'
        : '<span class="' + className + ' lf-cover-empty" aria-hidden="true"><svg viewBox="0 0 40 48" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 2h16l10 10v34H8z"/><path d="M24 2v12h10M13 24h16M13 31h16M13 38h10"/></svg><span>PDF leaflet</span></span>';
    }
    function markup() {
      return '<div class="lf-workspace"><div class="admin-heading"><div><h2>Leaflets</h2><p class="admin-muted" data-lf-scope></p></div>'
        + button('Add PDF leaflet', 'add', '', 'submit-btn') + '</div>'
        + '<div class="lf-filters"><div class="field lf-search"><label for="lf-search">Search leaflets</label><input id="lf-search" type="search" placeholder="Find a title…"></div>'
        + '<div class="field"><label for="lf-department">Department</label><select id="lf-department"></select></div>'
        + '<div class="field"><label for="lf-status">Status</label><select id="lf-status"><option value="active">Active leaflets</option><option value="all">All statuses</option><option>Draft</option><option>Published</option><option>Archived</option></select></div>'
        + '<div class="field"><label for="lf-review">Review</label><select id="lf-review"><option value="">All review states</option><option value="needs-review">Needs review</option><option>Pending review</option><option>Reviewed</option><option>Outdated</option></select></div>'
        + button('Clear', 'clear') + '</div><div class="lf-toolbar"><p class="admin-muted" data-lf-count role="status"></p>'
        + '<div class="admin-view-switch" role="group" aria-label="Leaflet view">' + ['grid', 'compressed'].map((name) => '<button type="button" class="admin-button" data-lf-view="' + name + '" aria-pressed="' + (name === view) + '" aria-controls="lf-list" aria-label="' + (name === 'grid' ? 'Grid view' : 'Compressed view') + '" title="' + (name === 'grid' ? 'Grid view' : 'Compressed view') + '">' + (name === 'grid' ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1"/></svg>' : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>') + '</button>').join('') + '</div></div>'
        + '<div id="lf-list" class="lf-' + view + '"></div></div>';
    }
    function render() {
      if (!initialized) return;
      const choices = allowedDepartments();
      if (filters.department && !choices.some((item) => item.id === filters.department)) filters.department = '';
      q('#lf-department').innerHTML = (context.isSiteAdmin ? '<option value="">All departments</option>' : '') + choices.map((item) => '<option value="' + esc(item.id) + '">' + esc(item.name + (context.isSiteAdmin ? ' · ' + hospital(item.hospitalId)?.name : '')) + '</option>').join('');
      if (!context.isSiteAdmin) filters.department = choices[0]?.id || '';
      q('#lf-department').disabled = !context.isSiteAdmin;
      q('[data-lf-scope]').textContent = context.isSiteAdmin ? '' : choices.length ? location({ departmentId: choices[0].id }) : 'No department access.';
      q('[data-lf-action="add"]').disabled = !choices.length;
      ['search', 'department', 'status', 'review'].forEach((key) => { q('#lf-' + key).value = filters[key]; });
      const scoped = records().filter(scope);
      const visible = scoped.filter((item) => item.title.toLowerCase().includes(filters.search.trim().toLowerCase())
        && (!filters.department || item.departmentId === filters.department)
        && (filters.status === 'all' || (filters.status === 'active' ? item.publication !== 'Archived' : item.publication === filters.status))
        && (!filters.review || (filters.review === 'needs-review' ? reviewState(item) !== 'Reviewed' : reviewState(item) === filters.review)));
      q('[data-lf-count]').textContent = visible.length + ' of ' + scoped.length + ' leaflets';
      const list = q('#lf-list'); list.className = view === 'grid' ? 'lf-grid' : 'lf-compressed';
      list.innerHTML = visible.map((item) => {
        const content = '<span class="lf-card-title">' + esc(item.title) + '</span><span class="lf-card-scope">' + esc(location(item)) + '</span><span class="admin-badges">' + badge(item.publication) + badge(reviewState(item)) + '</span>';
        if (view === 'grid') return '<article class="lf-card"><button type="button" class="lf-card-button" data-lf-action="manage" data-lf-id="' + esc(item.id) + '" aria-haspopup="dialog" aria-controls="lf-dialog" aria-label="Manage ' + esc(item.title) + '">' + cover(item) + '<span class="lf-card-body">' + content + '<span class="lf-card-link">Manage leaflet <span aria-hidden="true">→</span></span></span></button></article>';
        return '<details class="lf-row" data-lf-row="' + esc(item.id) + '"' + (expanded.has(item.id) ? ' open' : '') + '><summary>' + content + '<span class="lf-row-toggle" aria-hidden="true"></span></summary><div class="lf-row-body">'
          + metadata([['PDF', item.pdf.name], ['Next review', dateLabel(item.reviewDate)], ['Reviewer', item.reviewer || 'Awaiting review'], ['Reference', item.reference || 'None']])
          + '<div class="lf-actions">' + button('Manage leaflet', 'manage', item.id) + (item.publication !== 'Archived' ? button('Edit details & PDF', 'edit', item.id) + button('Review & publish', 'review', item.id) : button('Restore as draft', 'restore', item.id)) + '</div></div></details>';
      }).join('') || '<div class="admin-empty"><p>No leaflets found.</p><p>Try another title or clear the filters.</p>' + button('Clear filters', 'clear') + '</div>';
      root.querySelectorAll('[data-lf-view]').forEach((control) => control.setAttribute('aria-pressed', String(control.dataset.lfView === view)));
    }
    function notify(message) { context.notify?.(message); }
    function changed(detail, item, message) {
      context.log?.('leaflet', detail, item);
      context.onChange?.(); render(); notify(message);
    }
    function focusAction(action) {
      const control = [...dialog.querySelectorAll('[data-lf-action]')].find((item) => item.dataset.lfAction === action);
      const disclosure = control?.closest('details'); if (disclosure) disclosure.open = true;
      control?.focus();
    }
    function openStep(title, body, name) {
      cleanupStep?.(); cleanupStep = null;
      if (!dialog.open) { initialFocus = document.activeElement; managedId = null; returnAction = ''; }
      step = name;
      dialog.dataset.lfStep = name;
      dialog.querySelector('#lf-dialog-title').textContent = title;
      dialog.querySelector('[data-lf-body]').innerHTML = (managedId && name !== 'manage' ? button('← Back to leaflet', 'back', '', 'lf-back') : '') + body;
      if (!dialog.open) dialog.showModal();
      dialog.scrollTop = 0;
      (dialog.querySelector('[autofocus]') || dialog.querySelector('#lf-dialog-title')).focus();
    }
    function cancel() {
      if (managedId && step !== 'manage' && scope(get(managedId))) { const action = returnAction; manage(managedId); focusAction(action); }
      else dialog.close();
    }
    function finish(item, message) {
      if (managedId && scope(get(item.id))) manage(item.id, message);
      else dialog.close();
    }
    function preview(item) {
      const url = assetUrl(item.pdf.url);
      return '<details class="lf-pdf-preview"><summary>PDF preview <span class="admin-muted">' + esc(item.pdf.name) + '</span></summary><div class="lf-preview-body">'
        + (!item.pdf.local ? '<p class="lf-note">Sample document. Replace it with the official PDF.</p>' : '')
        + (url ? '<iframe class="lf-pdf-frame" data-lf-pdf-url="' + esc(url) + '" title="PDF: ' + esc(item.title) + '"></iframe>' : '<p>PDF unavailable.</p>') + '</div></details>';
    }
    function pdfLinks(item) {
      const url = assetUrl(item.pdf.url);
      return url ? '<a class="admin-button" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">Open PDF <span class="lf-sr-only">in a new tab</span></a><a class="admin-button" href="' + esc(url) + '" download="' + esc(item.pdf.name) + '">Download</a>' : '';
    }
    function manage(id, message = '') {
      const item = get(id); if (!scope(item)) { notify('You can only manage your department’s leaflets.'); return; }
      const archived = item.publication === 'Archived', source = safeSource(item.reference);
      openStep('Manage leaflet', '<div class="lf-manage-heading"><h3>' + esc(item.title) + '</h3><p class="admin-muted">' + esc(location(item)) + '</p><div class="admin-badges">' + badge(item.publication) + badge(reviewState(item)) + '</div></div>'
        + '<p class="lf-feedback" role="status" aria-live="polite">' + esc(message) + '</p>'
        + '<div class="lf-manage-grid"><section class="lf-panel"><h3>Details & review</h3><p class="lf-availability' + (eligible(item) ? ' lf-available' : '') + '">' + (eligible(item) ? 'Available to send' : archived ? 'Archived · unavailable to send' : 'Review required before sending') + '</p>'
        + metadata([['Next review', dateLabel(item.reviewDate)], ['Reviewed by', item.reviewer || 'Awaiting review'], ['Approved', dateLabel(item.approvalDate)], ['Document reference', item.reference || 'None'], ['PDF file', item.pdf.name]])
        + (source ? '<p class="lf-source"><a href="' + esc(source) + '" target="_blank" rel="noopener noreferrer">Original source (new tab)</a></p>' : '')
        + '<div class="lf-actions">' + (archived ? button('Restore as draft', 'restore', id, 'submit-btn') : button('Edit details & PDF', 'edit', id, 'submit-btn') + button('Review & publish', 'review', id)) + '</div></section>'
        + '<section class="lf-panel lf-image-panel"><h3>Leaflet image</h3>' + cover(item, 'lf-image-preview')
        + '<p class="admin-muted">' + esc(imageFor(item)?.alt || 'Optional cover for the leaflet card.') + '</p><div class="lf-actions">'
        + (!archived ? button(imageFor(item) ? 'Edit / replace image' : 'Add image', 'image', id) + (imageFor(item) ? button('Remove image', 'remove-image', id, 'admin-button admin-danger') : '') : '<p class="admin-muted">Restore the leaflet to edit its image.</p>') + '</div></section></div>'
        + '<div class="lf-secondary-actions"><div class="lf-actions">' + pdfLinks(item) + '</div><details class="lf-more"><summary>More actions</summary><div class="lf-actions">'
        + (!archived ? (reviewState(item) !== 'Outdated' ? button('Mark outdated', 'outdated', id) : '') + button('Archive leaflet', 'archive', id) : '')
        + button('Remove leaflet', 'remove', id, 'admin-button admin-danger') + '</div></details></div>' + preview(item)
        + '<div class="lf-dialog-footer">' + button('Done', 'close') + '</div>', 'manage');
      managedId = id;
    }
    function field(id, label, type, value, extra = '') {
      return '<div class="field"><label for="lf-' + id + '">' + label + '</label><input id="lf-' + id + '" name="' + id + '" type="' + type + '" value="' + esc(value) + '" ' + extra + '></div>';
    }
    function scopeFields(departmentId) {
      const choices = allowedDepartments(), selected = choices.find((item) => item.id === departmentId) || choices[0];
      const hospitalId = selected?.hospitalId;
      return '<div class="lf-fields">' + (context.isSiteAdmin ? '<div class="field"><label for="lf-hospitalId">Hospital</label><select id="lf-hospitalId" name="hospitalId" required>' + hospitals().filter((item) => choices.some((choice) => choice.hospitalId === item.id)).map((item) => '<option value="' + esc(item.id) + '"' + (item.id === hospitalId ? ' selected' : '') + '>' + esc(item.name) + '</option>').join('') + '</select></div><div class="field"><label for="lf-departmentId">Department</label><select id="lf-departmentId" name="departmentId" required>' + choices.filter((item) => item.hospitalId === hospitalId).map((item) => '<option value="' + esc(item.id) + '"' + (item.id === selected?.id ? ' selected' : '') + '>' + esc(item.name) + '</option>').join('') + '</select></div>'
        : '<p class="lf-scope-label">' + esc(selected ? location({ departmentId: selected.id }) : 'No department access') + '</p><input name="hospitalId" type="hidden" value="' + esc(hospitalId) + '"><input name="departmentId" type="hidden" value="' + esc(selected?.id) + '">') + '</div>';
    }
    function imageEditor(image) {
      return '<section class="lf-image-editor"><div class="lf-image-editor-preview" data-lf-image-preview>' + (image ? cover({ image }, 'lf-image-preview') : '<p class="lf-image-empty">No image selected</p>') + '</div>'
        + '<div class="field"><label for="lf-image-file">' + (image ? 'Replace image' : 'Image file') + '</label><input id="lf-image-file" type="file" accept="image/png,image/jpeg,image/webp,image/avif" aria-describedby="lf-image-help"><small id="lf-image-help">PNG, JPEG, WebP or AVIF · up to 5 MB</small></div>'
        + '<p class="lf-file-status" data-lf-image-status role="status"></p>'
        + '<div data-lf-image-fields' + (image ? '' : ' hidden') + '>'
        + field('image-alt', 'Image description', 'text', image?.alt, 'maxlength="500"')
        + '<div class="lf-fields">' + field('image-source', 'Image source', 'text', image?.source, 'maxlength="1000" placeholder="Organisation, photographer or source URL"')
        + field('image-rights', 'Licence / permission', 'text', image?.rights, 'maxlength="500" placeholder="For example, owned by the hospital"') + '</div>'
        + field('image-category', 'Tags (optional)', 'text', image?.category, 'maxlength="500" placeholder="For example, appointments, joint care"') + '</div>'
        + '<div class="lf-actions">' + button('Remove image', 'draft-remove-image', '', 'admin-button admin-danger') + '</div></section>';
    }
    function error(form, message, control) {
      form.querySelector('[data-lf-error]').textContent = message;
      if (control) { control.setAttribute('aria-invalid', 'true'); control.focus(); }
    }
    function clearErrors(form) {
      form.querySelector('[data-lf-error]').textContent = '';
      form.querySelectorAll('[aria-invalid]').forEach((control) => control.removeAttribute('aria-invalid'));
    }
    function bindImageEditor(form, original) {
      let draft = original ? { ...original } : null, temporaryUrl = '', selection = 0, pending = false, failure = '';
      const input = form.querySelector('#lf-image-file'), fields = form.querySelector('[data-lf-image-fields]');
      const status = form.querySelector('[data-lf-image-status]'), previewElement = form.querySelector('[data-lf-image-preview]');
      const remove = form.querySelector('[data-lf-action="draft-remove-image"]'), submit = form.querySelector('[type="submit"]');
      form.querySelector('[data-lf-error]').id = 'lf-form-error';
      [input, ...fields.querySelectorAll('input')].forEach((control) => control.setAttribute('aria-describedby', [control.getAttribute('aria-describedby'), 'lf-form-error'].filter(Boolean).join(' ')));
      function show() {
        fields.hidden = !draft; remove.hidden = !draft;
        previewElement.innerHTML = draft ? cover({ image: draft }, 'lf-image-preview') : '<p class="lf-image-empty">No image selected</p>';
      }
      function cancelDraft() { selection++; if (temporaryUrl) revoke(temporaryUrl); temporaryUrl = ''; }
      cleanupStep = cancelDraft;
      input.addEventListener('change', async () => {
        const file = input.files[0]; if (!file) return;
        const ticket = ++selection; pending = true; failure = ''; submit.disabled = true;
        status.textContent = 'Checking image…'; input.removeAttribute('aria-invalid');
        let candidate = '';
        try {
          const extensions = { 'image/png': /\.png$/i, 'image/jpeg': /\.jpe?g$/i, 'image/webp': /\.webp$/i, 'image/avif': /\.avif$/i };
          if (!extensions[file.type]?.test(file.name)) throw new Error('Choose a PNG, JPEG, WebP or AVIF image.');
          if (!file.size || file.size > 5 * 1024 * 1024) throw new Error('Choose an image up to 5 MB.');
          candidate = makeUrl(file);
          const decoded = new Image(); decoded.src = candidate; await decoded.decode();
          if (!decoded.naturalWidth || !decoded.naturalHeight) throw new Error('This image could not be opened.');
          if (!form.isConnected || !dialog.open || ticket !== selection) { revoke(candidate); return; }
          if (temporaryUrl) revoke(temporaryUrl);
          temporaryUrl = candidate; draft = { ...draft, name: file.name, url: candidate, local: true, size: file.size };
          show(); status.textContent = file.name + ' selected';
        } catch (problem) {
          if (candidate) revoke(candidate);
          if (form.isConnected && ticket === selection) {
            failure = problem.message || 'This image could not be opened.'; status.textContent = failure; input.setAttribute('aria-invalid', 'true');
          }
        } finally {
          if (ticket === selection) { pending = false; submit.disabled = false; }
        }
      });
      remove.addEventListener('click', () => {
        cancelDraft(); pending = false; failure = ''; draft = null; input.value = ''; submit.disabled = false; status.textContent = 'Image removed from this form.'; show(); input.focus();
      });
      show();
      return {
        read() {
          if (pending) { error(form, 'Wait for the image check to finish.', input); return { valid: false }; }
          if (failure) { error(form, failure, input); return { valid: false }; }
          if (!draft) return { valid: true, image: null };
          const image = { ...draft };
          for (const key of ['alt', 'source', 'rights', 'category']) {
            const control = form.elements['image-' + key]; image[key] = control.value.trim();
            if (key !== 'category' && !image[key]) { error(form, 'Add the image description, source and permission.', control); return { valid: false }; }
          }
          return { valid: true, image };
        },
        commit() { temporaryUrl = ''; }
      };
    }
    function unchangedImage(a, b) {
      return (!a && !b) || Boolean(a && b && ['url', 'alt', 'source', 'rights', 'category'].every((key) => (a[key] || '') === (b[key] || '')));
    }
    function currentForSave(item) {
      return !item || (get(item.id) === item && scope(item) && item.publication !== 'Archived');
    }
    function add() { leafletForm(); }
    function leafletForm(item) {
      if (!allowedDepartments().length || (item && (!scope(item) || item.publication === 'Archived'))) return;
      const values = item || { title: '', departmentId: context.defaultDepartmentId?.(), reviewDate: today(Number(context.reviewDays?.()) || 180), reference: '', publication: 'Draft' };
      openStep(item ? 'Edit leaflet' : 'Add PDF leaflet', '<form class="lf-form" data-lf-form novalidate>' + (item ? '<p class="lf-note">Changes need review before this leaflet can be sent again.</p>' : '')
        + '<fieldset><legend>PDF & title</legend><div class="lf-file-box"><div class="field"><label for="lf-pdf">' + (item ? 'Replace PDF (optional)' : 'PDF file') + '</label><input id="lf-pdf" type="file" accept="application/pdf,.pdf" aria-describedby="lf-pdf-help"' + (item ? '' : ' required') + '><small id="lf-pdf-help">PDF · up to 20 MB' + (item ? ' · leave empty to keep ' + esc(item.pdf.name) : '') + '</small></div><p class="lf-file-status" data-lf-pdf-status role="status"></p></div>'
        + field('title', 'Official leaflet title', 'text', values.title, 'maxlength="240" required autofocus') + '</fieldset>'
        + '<fieldset><legend>Department & review</legend>' + scopeFields(values.departmentId)
        + field('reference', 'Document reference or source (optional)', 'text', values.reference, 'maxlength="1000" placeholder="Document code or https:// URL"')
        + '<div class="lf-fields">' + field('reviewDate', 'Next review date', 'date', values.reviewDate, 'required')
        + '<div class="field"><label for="lf-publication">Publication</label><select id="lf-publication" name="publication"><option' + (values.publication === 'Draft' ? ' selected' : '') + '>Draft</option><option' + (values.publication === 'Published' ? ' selected' : '') + '>Published</option></select></div></div></fieldset>'
        + '<details class="lf-image-disclosure"' + (imageFor(item) ? ' open' : '') + '><summary>Leaflet image <span class="admin-muted">Optional</span></summary>' + imageEditor(imageFor(item)) + '</details>'
        + '<p class="admin-error" data-lf-error role="alert" id="lf-form-error"></p>'
        + '<div class="lf-dialog-footer">' + button('Cancel', 'back') + '<button class="submit-btn" type="submit">' + (item ? 'Save changes' : 'Add leaflet') + '</button></div></form>', 'edit');
      const form = dialog.querySelector('[data-lf-form]'), imageDraft = bindImageEditor(form, imageFor(item));
      form.querySelectorAll('input, select').forEach((control) => control.setAttribute('aria-describedby', [control.getAttribute('aria-describedby'), 'lf-form-error'].filter(Boolean).join(' ')));
      form.elements.hospitalId.addEventListener('change', () => {
        form.elements.departmentId.innerHTML = allowedDepartments().filter((record) => record.hospitalId === form.elements.hospitalId.value).map((record) => '<option value="' + esc(record.id) + '">' + esc(record.name) + '</option>').join('');
      });
      form.querySelector('#lf-pdf').addEventListener('change', (event) => { form.querySelector('[data-lf-pdf-status]').textContent = event.target.files[0]?.name || ''; });
      form.addEventListener('submit', async (event) => {
        event.preventDefault(); const submit = form.querySelector('[type="submit"]'); if (submit.disabled) return;
        clearErrors(form);
        const invalid = [...form.elements].find((control) => control.required && (control.type === 'file'
          ? !control.files.length : !control.checkValidity() || !control.value.trim()));
        if (invalid) { error(form, 'Complete the required fields.', invalid); return; }
        const data = Object.fromEntries(['title', 'departmentId', 'reference', 'reviewDate', 'publication'].map((key) => [key, form.elements[key].value.trim()]));
        if (!['Draft', 'Published'].includes(data.publication)) { error(form, 'Choose Draft or Published.', form.elements.publication); return; }
        if (!validDepartment(data.departmentId, form.elements.hospitalId.value) || !scope(data) || !currentForSave(item)) { error(form, 'Your department access has changed. Reopen this leaflet.'); return; }
        if ((/^[a-z][a-z0-9+.-]*:/i.test(data.reference) || data.reference.startsWith('//')) && !safeSource(data.reference)) { error(form, 'Enter a document code or a valid https:// URL.', form.elements.reference); return; }
        const imageResult = imageDraft.read(); if (!imageResult.valid) return;
        const fileInput = form.querySelector('#lf-pdf'), file = fileInput.files[0];
        if (item && !file && ['title', 'departmentId', 'reference', 'reviewDate', 'publication'].every((key) => item[key] === data[key]) && unchangedImage(imageFor(item), imageResult.image)) { notify('No changes to save.'); finish(item, 'No changes to save.'); return; }
        let pdf = item?.pdf, pdfUrl = '', failedControl;
        const editable = [...form.querySelectorAll('input, select, button')].filter((control) => !control.disabled && control.dataset.lfAction !== 'back');
        submit.textContent = 'Checking files…'; editable.forEach((control) => { control.disabled = true; });
        try {
          if (file) {
            if (!/\.pdf$/i.test(file.name) || (file.type && file.type !== 'application/pdf')) throw new Error('Choose a PDF file (.pdf).');
            if (!file.size || file.size > 20 * 1024 * 1024) throw new Error('Choose a PDF up to 20 MB.');
            const header = await readHeader(file);
            if (header !== '%PDF-') throw new Error('This file is not a valid PDF.');
          }
          if (!form.isConnected || !dialog.open) return;
          if (!validDepartment(data.departmentId, form.elements.hospitalId.value) || !scope(data) || !currentForSave(item)) { error(form, 'Your department access has changed. Reopen this leaflet.'); return; }
          if (file) { pdfUrl = makeUrl(file); pdf = { name: file.name, url: pdfUrl, local: true, size: file.size }; }
          const saved = context.withScope({ ...item, ...data, pdf, image: imageResult.image, imageId: '', id: item?.id || 'leaflet-' + crypto.randomUUID(), review: 'Pending review', reviewer: '', approvalDate: '' });
          context.setLeaflets(item ? records().map((record) => record === item ? saved : record) : [saved, ...records()]);
          imageDraft.commit(); sweepUrls();
          if (!item) clearFilters(false);
          const message = (item ? 'Changes saved.' : 'Leaflet added.') + ' Review required before sending.';
          changed(item ? 'Edited leaflet' : 'Added leaflet', saved, message); finish(saved, message);
        } catch (problem) {
          if (pdfUrl) revoke(pdfUrl);
          if (form.isConnected) { error(form, problem.message || 'The PDF could not be read. Try again.', fileInput); failedControl = fileInput; }
        } finally {
          editable.forEach((control) => { control.disabled = false; }); submit.textContent = item ? 'Save changes' : 'Add leaflet';
          if (form.isConnected) failedControl?.focus();
        }
      });
    }
    function readHeader(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader(); reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error('The PDF could not be read. Try selecting it again.'));
        reader.readAsText(file.slice(0, 5));
      });
    }
    function imageForm(item) {
      if (!scope(item) || item.publication === 'Archived') return;
      openStep('Leaflet image', '<form class="lf-form" data-lf-form novalidate><p class="lf-note">Image changes need review before the leaflet can be sent again.</p>'
        + imageEditor(imageFor(item)) + '<p class="admin-error" data-lf-error role="alert"></p><div class="lf-dialog-footer">' + button('Cancel', 'back') + '<button type="submit" class="submit-btn">Save image</button></div></form>', 'image');
      const form = dialog.querySelector('[data-lf-form]'), draft = bindImageEditor(form, imageFor(item));
      form.addEventListener('submit', (event) => {
        event.preventDefault(); if (form.querySelector('[type="submit"]').disabled) return; clearErrors(form);
        if (!currentForSave(item)) { error(form, 'Your department access has changed. Reopen this leaflet.'); return; }
        const result = draft.read(); if (!result.valid) return;
        if (unchangedImage(imageFor(item), result.image)) { finish(item, 'No changes to save.'); return; }
        Object.assign(item, { image: result.image, imageId: '', review: 'Pending review', reviewer: '', approvalDate: '' });
        draft.commit(); sweepUrls(); changed('Updated leaflet image', item, 'Image saved. Review required before sending.'); finish(item, 'Image saved. Review required before sending.');
      });
    }
    function review(item) {
      if (!scope(item) || item.publication === 'Archived') return;
      openStep('Review & publish', '<form class="lf-form" data-lf-form novalidate><h3>' + esc(item.title) + '</h3><p>Approve and publish as ' + esc(context.administrator) + '.</p><p class="lf-note">Demo approval only. No clinical verification takes place.</p>'
        + field('approval-date', 'Next review date', 'date', item.reviewDate, 'min="' + today(1) + '" required autofocus aria-describedby="lf-review-error"')
        + '<p class="admin-error" data-lf-error id="lf-review-error" role="alert"></p><div class="lf-dialog-footer">' + button('Cancel', 'back') + '<button type="submit" class="submit-btn">Approve & publish</button></div></form>', 'review');
      const form = dialog.querySelector('[data-lf-form]');
      form.addEventListener('submit', (event) => {
        event.preventDefault(); clearErrors(form); const date = form.elements['approval-date'];
        if (!currentForSave(item)) { error(form, 'Your department access has changed. Reopen this leaflet.'); return; }
        if (!date.checkValidity() || date.value <= today()) { error(form, 'Choose a future review date.', date); return; }
        Object.assign(item, { review: 'Reviewed', reviewer: context.administrator, approvalDate: today(), reviewDate: date.value, publication: 'Published' });
        changed('Reviewed and published leaflet', item, 'Leaflet reviewed and published.'); finish(item, 'Leaflet reviewed and published.');
      });
    }
    function confirmAction(item, action) {
      const copy = {
        archive: ['Archive leaflet?', 'Keep this leaflet in the archive and stop it being sent.', 'Archive leaflet'],
        restore: ['Restore leaflet?', 'Restore as a draft. Review and approval are needed before sending.', 'Restore as draft'],
        outdated: ['Mark leaflet outdated?', 'Stop this leaflet being sent until it has been reviewed again.', 'Mark outdated'],
        remove: ['Remove leaflet?', 'Remove the leaflet and its files from this demo. Use Archive to keep it for later.', 'Remove leaflet'],
        'remove-image': ['Remove image?', 'Use the PDF cover instead. The leaflet will need review again.', 'Remove image']
      }[action];
      openStep(copy[0], '<form class="lf-form" data-lf-form><h3>' + esc(item.title) + '</h3><p>' + copy[1] + '</p><p class="admin-error" data-lf-error role="alert"></p><div class="lf-dialog-footer">' + button('Cancel', 'back') + '<button type="submit" class="admin-button' + (['remove', 'remove-image', 'archive'].includes(action) ? ' admin-danger' : '') + '">' + copy[2] + '</button></div></form>', 'confirm');
      const form = dialog.querySelector('[data-lf-form]');
      form.addEventListener('submit', (event) => {
        event.preventDefault();
        if (get(item.id) !== item || !scope(item) || (item.publication === 'Archived' && !['restore', 'remove'].includes(action)) || (action === 'restore' && item.publication !== 'Archived')) { error(form, 'The leaflet or your access has changed. Reopen it to continue.'); return; }
        const message = { archive: 'Leaflet archived.', restore: 'Restored as a draft. Review required before sending.', outdated: 'Leaflet marked outdated.', remove: 'Leaflet removed.', 'remove-image': 'Image removed. Review required before sending.' }[action];
        if (action === 'archive') item.publication = 'Archived';
        if (action === 'restore' || action === 'remove-image') Object.assign(item, { review: 'Pending review', reviewer: '', approvalDate: '' });
        if (action === 'restore') { item.publication = 'Draft'; if (!managedId) clearFilters(false); }
        if (action === 'outdated') item.review = 'Outdated';
        if (action === 'remove-image') { item.image = null; item.imageId = ''; }
        if (action === 'remove') { release(item); context.setLeaflets(records().filter((record) => record !== item)); expanded.delete(item.id); }
        sweepUrls(); changed(copy[2], item, message); finish(item, message);
      });
    }
    function handleClick(event) {
      const control = event.target.closest('[data-lf-action], [data-lf-view]'); if (!control) return;
      if (control.dataset.lfView) { setView(control.dataset.lfView); return; }
      const action = control.dataset.lfAction;
      if (action === 'draft-remove-image') return; // Form-local handler owns the unsaved image.
      if (action === 'clear') { clearFilters(); return; }
      if (action === 'add') { add(); return; }
      if (action === 'back') { cancel(); return; }
      if (action === 'close') { dialog.close(); return; }
      const item = get(control.dataset.lfId);
      if (!scope(item)) { notify('You can only manage your department’s leaflets.'); return; }
      if (managedId && dialog.contains(control)) returnAction = action;
      if (action === 'manage') manage(item.id);
      else if (action === 'edit') leafletForm(item);
      else if (action === 'image') imageForm(item);
      else if (action === 'review') review(item);
      else if (['archive', 'restore', 'outdated', 'remove', 'remove-image'].includes(action)) confirmAction(item, action);
    }
    function handleFilter(event) {
      const key = event.target.id?.replace(/^lf-/, '');
      if (Object.hasOwn(filters, key)) { filters[key] = event.target.value; render(); }
    }
    function handleToggle(event) {
      const details = event.target;
      if (details.dataset.lfRow) { if (details.open) expanded.add(details.dataset.lfRow); else expanded.delete(details.dataset.lfRow); }
      if (details.matches('.lf-pdf-preview') && details.open) {
        const frame = details.querySelector('[data-lf-pdf-url]'); if (frame && !frame.hasAttribute('src')) frame.src = frame.dataset.lfPdfUrl;
      }
    }
    function setView(next) { if (['grid', 'compressed'].includes(next)) { view = next; render(); } }
    function clearFilters(refresh = true) { filters = { search: '', department: '', status: 'active', review: '' }; if (refresh) render(); }
    function filter(values) { Object.keys(filters).forEach((key) => { if (Object.hasOwn(values, key)) filters[key] = String(values[key]); }); render(); }
    function reset(options = {}) {
      if (dialog?.open) dialog.close(); cleanupStep?.(); cleanupStep = null; managedId = null; expanded.clear(); sweepUrls();
      clearFilters(false); if (options.view) view = ['grid', 'compressed'].includes(options.view) ? options.view : 'compressed'; render();
    }
    function init() {
      if (initialized) return;
      if (!root || !q('#lf-list')) throw new Error('Mount leafletUI.markup() in the leaflet section before init().');
      dialog = document.createElement('dialog'); dialog.id = 'lf-dialog'; dialog.className = 'lf-dialog modal-scroll-surface'; dialog.setAttribute('aria-labelledby', 'lf-dialog-title');
      dialog.innerHTML = '<div class="lf-dialog-panel modal-scroll-panel"><div class="lf-dialog-header"><h2 id="lf-dialog-title" tabindex="-1"></h2>' + button('<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg><span class="lf-sr-only">Close leaflet dialog</span>', 'close', '', 'lf-close') + '</div><div class="lf-dialog-body" data-lf-body></div></div>';
      document.body.append(dialog);
      root.addEventListener('click', handleClick); root.addEventListener('input', handleFilter); root.addEventListener('change', handleFilter); root.addEventListener('toggle', handleToggle, true);
      dialog.addEventListener('click', handleClick); dialog.addEventListener('toggle', handleToggle, true);
      dialog.addEventListener('cancel', (event) => { if (managedId && step !== 'manage') { event.preventDefault(); cancel(); } });
      dialog.addEventListener('close', () => {
        // Ignore a queued close event if a fresh dialog has already opened.
        if (dialog.open) return;
        cleanupStep?.(); cleanupStep = null; managedId = null;
        dialog.querySelector('[data-lf-body]').replaceChildren();
        const id = initialFocus?.dataset.lfId, action = initialFocus?.dataset.lfAction;
        const replacement = [...root.querySelectorAll('[data-lf-id]')].find((item) => item.dataset.lfId === id && item.dataset.lfAction === action);
        const focusable = initialFocus?.isConnected && initialFocus.matches('button, a[href], input, select, textarea, summary, [tabindex]');
        const target = focusable ? initialFocus : replacement || q('[data-lf-action="add"]');
        if (target && !target.disabled && !root.hidden) target.focus();
      });
      window.addEventListener('pagehide', sweepUrls);
      initialized = true; render();
    }
    function destroy() {
      if (!initialized) return;
      cleanupStep?.(); cleanupStep = null;
      root.removeEventListener('click', handleClick); root.removeEventListener('input', handleFilter); root.removeEventListener('change', handleFilter); root.removeEventListener('toggle', handleToggle, true);
      window.removeEventListener('pagehide', sweepUrls); dialog.remove(); initialized = false;
      sweepUrls();
    }
    return { markup, init, render, add, manage, setView, clearFilters, filter, reset, release, destroy };
  }
  window.PatientPigeonAdminLeaflets = createLeafletWorkspace;
})();
