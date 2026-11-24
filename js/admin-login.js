(function () {
  'use strict';
  const form = document.getElementById('admin-login-form');
  const error = document.getElementById('login-error');
  const submit = document.getElementById('admin-login-submit');
  const roleInputs = Array.from(form.querySelectorAll('input[name="adminRole"]'));
  const roles = {
    department: { label: 'Department admin', scope: 'Manage leaflets and sent history for your assigned department.' },
    site: { label: 'Site admin', scope: 'Approve accounts, manage departments and oversee leaflets across the site.' }
  };
  const initialRole = new URLSearchParams(window.location.search).get('role');
  let mode = Object.prototype.hasOwnProperty.call(roles, initialRole) ? initialRole : 'department';
  function setMode(next) {
    if (!Object.prototype.hasOwnProperty.call(roles, next)) return;
    mode = next;
    roleInputs.forEach((input) => { input.checked = input.value === mode; });
    document.getElementById('admin-login-title').textContent = roles[mode].label + ' login';
    document.getElementById('admin-login-scope').textContent = roles[mode].scope;
    submit.textContent = 'Log in as ' + roles[mode].label.toLowerCase();
    error.textContent = '';
  }
  roleInputs.forEach((input) => input.addEventListener('change', () => { if (input.checked) setMode(input.value); }));
  setMode(mode);
  // Fade out before heading back to the landing page login popup
  const backLink = document.querySelector('.admin-back');
  if (backLink) backLink.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    document.body.classList.add('page-leave');
    setTimeout(() => { window.location.href = backLink.href; }, 200);
  });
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
      window.location.href = 'home.html';
    } catch (_) {
      submit.disabled = false;
      setMode(selected);
      error.textContent = 'Session storage is unavailable. Allow it in this browser and try again.';
    }
  });
  // Restore the button when returning through the browser back/forward cache.
  window.addEventListener('pageshow', () => { submit.disabled = false; setMode(mode); });
})();
