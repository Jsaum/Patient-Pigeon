(function () {
  'use strict';
  const role = new URLSearchParams(window.location.search).get('role');
  const panels = { department: document.getElementById('department-login'), site: document.getElementById('site-login') };
  const switchBtn = document.getElementById('login-switch');
  const labels = { department: 'Site admin login', site: 'Department admin login' };
  let mode = 'department'; // default mode
  function setMode(next, focus) {
    mode = next;
    panels.department.hidden = next !== 'department';
    panels.site.hidden = next !== 'site';
    switchBtn.textContent = labels[next];
    document.getElementById('login-error').textContent = '';
    if (focus) document.getElementById(next + '-email').focus();
  }
  switchBtn.addEventListener('click', () => setMode(mode === 'department' ? 'site' : 'department', true));
  setMode(role === 'site' ? 'site' : 'department', role === 'site' || role === 'department');
  // Fade out before heading back to the landing page login popup
  const backLink = document.querySelector('.admin-back');
  if (backLink) backLink.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    document.body.classList.add('page-leave');
    setTimeout(() => { window.location.href = backLink.href; }, 200);
  });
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
