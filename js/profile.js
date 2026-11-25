(function () {
  'use strict';
  const user = window.PatientPigeonClinician.requireAccess();
  if (!user) return;
  const $ = (id) => document.getElementById(id);
  const key = 'patient-pigeon-clinician-preferences:' + user.email;
  const dialog = $('profile-dialog');
  const choices = (id) => Array.from($(id).closest('.combo').querySelectorAll('[role="option"]')).map((option) => option.textContent);
  const hospitals = choices('hospital'), departments = choices('department');
  const defaults = () => ({ hospital: $('hospital').value, department: $('department').value, method: 'qr' });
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
    if (window.applyDepartmentFilter) window.applyDepartmentFilter(); // saving the profile applies immediately
  }
  function fill() {
    $('profile-hospital').value = current.hospital; $('profile-department').value = current.department;
  }
  $('profile-open').addEventListener('click', () => { fill(); dialog.showModal(); dialog.scrollTop = 0; $('profile-hospital').focus(); });
  $('profile-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => $('profile-open').focus());
  $('profile-form').addEventListener('submit', (event) => {
    event.preventDefault();
    current = { hospital: $('profile-hospital').value, department: $('profile-department').value, method: current.method };
    let saved = true;
    try { sessionStorage.setItem(key, JSON.stringify(current)); } catch (_) { saved = false; }
    apply(); dialog.close();
  });
  apply();
})();
