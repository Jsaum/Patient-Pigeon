(function () {
  'use strict';
  const role = new URLSearchParams(window.location.search).get('role');
  if (role === 'site' || role === 'department') {
    document.getElementById(role + '-login').classList.add('admin-login-selected');
    document.getElementById(role + '-email').focus();
  }
  document.querySelectorAll('[data-admin-role]').forEach((form) => {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!form.reportValidity()) return;
      try {
        // Role selection only: this prototype does not authenticate credentials.
        sessionStorage.setItem('patient-pigeon-admin-role', form.dataset.adminRole);
        window.location.href = 'home.html';
      } catch (_) {
        document.getElementById('login-error').textContent = 'Allow browser session storage to enter the admin demo.';
      }
    });
  });
})();
