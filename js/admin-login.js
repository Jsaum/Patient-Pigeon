(function () {
  'use strict';
  const form = document.getElementById('admin-login-form');
  if (!form) return;
  const error = document.getElementById('admin-login-error');
  const submit = document.getElementById('admin-login-submit');
  const roleInputs = Array.from(form.querySelectorAll('input[name="adminRole"]'));
  const roles = {
    department: { label: 'Department admin', scope: 'Manage leaflets, clinician access and sent history for your assigned department.' },
    site: { label: 'Site admin', scope: 'Manage admin roles, departments and leaflets across the site.' }
  };
  let mode = 'department';
  function setMode(next) {
    if (!Object.prototype.hasOwnProperty.call(roles, next)) return;
    mode = next;
    roleInputs.forEach((input) => { input.checked = input.value === mode; });
    document.getElementById('admin-login-scope').textContent = roles[mode].scope;
    submit.textContent = 'Log in as ' + roles[mode].label.toLowerCase();
    error.textContent = '';
  }
  roleInputs.forEach((input) => input.addEventListener('change', () => { if (input.checked) setMode(input.value); }));
  setMode(mode);
  form.addEventListener('admin-login-open', (event) => {
    submit.disabled = false;
    setMode(Object.prototype.hasOwnProperty.call(roles, event.detail?.role) ? event.detail.role : 'department');
  });
  form.addEventListener('input', () => { error.textContent = ''; });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    const selected = roleInputs.find((input) => input.checked)?.value;
    if (!Object.prototype.hasOwnProperty.call(roles, selected)) {
      error.textContent = 'Choose an admin role.';
      roleInputs[0].focus();
      return;
    }
    try {
      // The prototype selects a workspace; it does not authenticate credentials.
      sessionStorage.setItem('patient-pigeon-admin-role', selected);
      submit.disabled = true;
      submit.textContent = 'Opening ' + roles[selected].label.toLowerCase() + '…';
      window.location.href = form.action;
    } catch (_) {
      submit.disabled = false;
      setMode(selected);
      error.textContent = 'Session storage is unavailable. Allow it in this browser and try again.';
    }
  });
  // Restore the button when returning through the browser back/forward cache.
  window.addEventListener('pageshow', () => { submit.disabled = false; setMode(mode); });
  // Enable native submission only after the role and submit handlers are ready.
  submit.disabled = false;
})();
