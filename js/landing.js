(function () {
  // Prototype: every login / sign up goes straight here, no validation
  var HOME_URL = 'pages/clinician/home.html';

  var overlay = document.getElementById('loginOverlay');
  var openBtn = document.getElementById('clinicianBtn');
  var closeBtn = document.getElementById('modalClose');
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tab'));
  var panels = Array.prototype.slice.call(document.querySelectorAll('.panel'));

  function openModal() {
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    var first = document.querySelector('.panel.active input');
    if (first) first.focus();
  }

  function closeModal() {
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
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

  openBtn.addEventListener('click', openModal);
  // Coming back from the admin login page (index.html#login) reopens the popup
  if (window.location.hash === '#login') { document.body.classList.add('page-enter'); openModal(); }
  // Fade out before heading to the admin login page
  var adminLink = document.querySelector('.admin-link');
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
    if (e.key === 'Escape' && overlay.classList.contains('open')) closeModal();
  });

  tabs.forEach(function (t) {
    t.addEventListener('click', function () { showTab(t.getAttribute('data-tab')); });
  });

  // Login and Sign up both just continue to the clinician home page
  panels.forEach(function (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      window.location.href = HOME_URL;
    });
  });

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
