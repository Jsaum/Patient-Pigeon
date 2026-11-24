(function () {
  // Prototype credentials are simulated; NHS eligibility and revoked access are enforced locally.
  var HOME_URL = 'pages/clinician/home.html';
  var accounts = window.PatientPigeonAccounts;

  var overlay = document.getElementById('loginOverlay');
  var openBtn = document.getElementById('clinicianBtn');
  var closeBtn = document.getElementById('modalClose');
  var modal = overlay.querySelector('.modal');
  var main = document.querySelector('main');
  var clinicianAccess = document.getElementById('clinician-access');
  var tabs = Array.prototype.slice.call(clinicianAccess.querySelectorAll('.tab'));
  var panels = Array.prototype.slice.call(clinicianAccess.querySelectorAll('.panel'));

  function focusFirstField() {
    var first = clinicianAccess.querySelector('.panel.active input');
    if (first) first.focus();
  }

  function showAccess() {
    modal.setAttribute('aria-label', 'Clinician access');
    overlay.scrollTop = 0;
    showTab('login');
    if (overlay.classList.contains('open')) focusFirstField();
  }

  function openModal() {
    overlay.classList.add('open');
    overlay.scrollTop = 0;
    overlay.setAttribute('aria-hidden', 'false');
    main.inert = true;
    document.body.classList.add('access-open');
    focusFirstField();
  }

  function closeModal() {
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    main.inert = false;
    document.body.classList.remove('access-open');
    if (window.location.hash === '#login') {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    openBtn.focus();
  }

  function showTab(name) {
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-tab') === name;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    panels.forEach(function (p) {
      p.classList.toggle('active', p.getAttribute('data-panel') === name);
    });
  }

  openBtn.addEventListener('click', function () { showAccess(); openModal(); });
  function openLinkedAccess() {
    if (window.location.hash === '#login') {
      document.body.classList.add('page-enter');
      showAccess();
      openModal();
    }
  }
  openLinkedAccess();
  window.addEventListener('hashchange', openLinkedAccess);
  var adminLink = overlay.querySelector('.admin-link');
  if (adminLink) adminLink.addEventListener('click', function (e) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    document.body.classList.add('page-leave');
    setTimeout(function () { window.location.href = adminLink.href; }, 200);
  });
  closeBtn.addEventListener('click', closeModal);

  // Click on the dark background closes the popup
  overlay.addEventListener('mousedown', function (e) {
    if (e.target === overlay) closeModal();
  });

  document.addEventListener('keydown', function (e) {
    if (!overlay.classList.contains('open')) return;
    if (e.key === 'Escape') { e.preventDefault(); closeModal(); }
    if (e.key === 'Tab') {
      var controls = Array.from(modal.querySelectorAll('button, input, select, a[href], [tabindex]')).filter(function (control) {
        return !control.disabled && control.tabIndex >= 0 && control.getClientRects().length;
      });
      var first = controls[0], last = controls[controls.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });

  tabs.forEach(function (t) {
    t.addEventListener('click', function () { showTab(t.getAttribute('data-tab')); });
  });

  function emailFor(form) {
    var email = form.elements.email.value.trim();
    return email && email.indexOf('@') === -1 ? email + '@nhs.scot' : email;
  }
  function fillDepartments(form) {
    var select = form.elements.department;
    var previous = select.value;
    select.replaceChildren(new Option('Choose a department', ''));
    accounts.read().departments.filter(function (department) { return department.active && department.hospitalId === form.elements.hospital.value; })
      .forEach(function (department) { select.add(new Option(department.name, department.id)); });
    if (Array.from(select.options).some(function (option) { return option.value === previous; })) select.value = previous;
  }
  panels.forEach(function (form) {
    if (form.dataset.panel === 'signup') {
      form.elements.hospital.replaceChildren(new Option('Choose a hospital', ''));
      accounts.hospitals.forEach(function (hospital) { form.elements.hospital.add(new Option(hospital.name, hospital.id)); });
      fillDepartments(form);
      form.elements.hospital.addEventListener('change', function () { fillDepartments(form); });
    }
    form.addEventListener('input', function (event) { document.getElementById(form.dataset.panel + '-error').textContent = ''; event.target.removeAttribute('aria-invalid'); });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var error = document.getElementById(form.dataset.panel + '-error');
      var result = accounts.signIn({ email: emailFor(form), name: form.elements.fullname?.value, departmentId: form.elements.department?.value });
      if (result.error) { error.textContent = result.error; return; }
      window.location.href = HOME_URL;
    });
  });
  if (new URLSearchParams(window.location.search).get('access') === 'revoked') {
    openModal(); document.getElementById('login-error').textContent = 'Your clinician access has been revoked. Contact your department admin.';
  }

  // Email fields: "@nhs.scot" stays on the end so users only need to type the first part.
  // If they type their own "@domain" the suffix hides and what they typed is used instead.
  Array.prototype.forEach.call(document.querySelectorAll('.email-wrap'), function (wrap) {
    var input = wrap.querySelector('input');
    var suffix = wrap.querySelector('.email-suffix');

    function sync() { suffix.hidden = input.value.indexOf('@') !== -1; }
    input.addEventListener('input', sync);

    // Clicking the suffix focuses the field
    suffix.addEventListener('mousedown', function (e) { e.preventDefault(); input.focus(); });

    // Typing "@" right after the name just means "I'm typing my own domain"; nothing else to do
    sync();
  });
})();
