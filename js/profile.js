(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const key = 'patient-pigeon-clinician-preferences';
  const dialog = $('profile-dialog');
  const choices = (id) => Array.from($(id).closest('.combo').querySelectorAll('[role="option"]')).map((option) => option.textContent);
  const hospitals = choices('hospital'), departments = choices('department');
  const defaults = () => ({ hospital: hospitals[0], department: departments[0], method: 'qr' });
  let current = defaults();
  try {
    const stored = JSON.parse(sessionStorage.getItem(key));
    if (stored && hospitals.includes(stored.hospital) && departments.includes(stored.department) && ['qr', 'email', 'sms'].includes(stored.method)) current = stored;
  } catch (_) { /* Use the defaults when storage is unavailable. */ }
  for (const [id, values] of [['profile-hospital', hospitals], ['profile-department', departments]]) {
    values.forEach((value) => { const option = document.createElement('option'); option.value = option.textContent = value; $(id).appendChild(option); });
  }
  function apply() {
    ['hospital', 'department'].forEach((id) => {
      $(id).value = current[id];
      $(id).closest('.combo').querySelectorAll('[role="option"]').forEach((option) => option.classList.toggle('selected', option.textContent === current[id]));
      $(id).dispatchEvent(new Event('change', { bubbles: true }));
    });
    const radio = document.querySelector('input[name="sendMethod"][value="' + current.method + '"]');
    radio.checked = true; radio.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function fill() {
    $('profile-hospital').value = current.hospital; $('profile-department').value = current.department; $('profile-method').value = current.method;
  }
  $('profile-open').addEventListener('click', () => { fill(); dialog.showModal(); $('profile-hospital').focus(); });
  $('profile-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => $('profile-open').focus());
  $('profile-form').addEventListener('submit', (event) => {
    event.preventDefault();
    current = { hospital: $('profile-hospital').value, department: $('profile-department').value, method: $('profile-method').value };
    let saved = true;
    try { sessionStorage.setItem(key, JSON.stringify(current)); } catch (_) { saved = false; }
    apply(); dialog.close();
    $('profile-feedback').textContent = saved ? 'Preferences saved for this browser tab.' : 'Preferences applied. This browser could not save them for a revisit.';
  });
  $('profile-reset').addEventListener('click', () => {
    current = defaults(); try { sessionStorage.removeItem(key); } catch (_) { /* Defaults still apply. */ }
    fill(); apply(); dialog.close(); $('profile-feedback').textContent = 'Preferences reset. QR is the default distribution method.';
  });
  apply();
})();
