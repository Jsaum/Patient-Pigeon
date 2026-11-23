(function () {
  var stage = document.getElementById('stage');
  var hospital = document.getElementById('hospital');
  var department = document.getElementById('department');
  var hospitalField = hospital.closest('.field');
  var departmentField = department.closest('.field');

  var filtersBtn = document.getElementById('filtersBtn');
  var panel = document.getElementById('filtersPanel');
  var applyBtn = document.getElementById('filtersApply');

  var activated = false;

  // A field counts as filled when its text matches one of its options
  function isFilled(input) {
    var value = input.value.trim().toLowerCase();
    if (!value) return false;
    var options = input.closest('.combo').querySelectorAll('li:not(.no-results)');
    return Array.prototype.some.call(options, function (li) {
      return li.textContent.trim().toLowerCase() === value;
    });
  }

  // Both filled -> dropdowns fade out and move into the Filters dropdown panel,
  // then the logo slides up and the search bar + Filters button appear.
  // (One-way: once slid up it stays up; changes are made in the Filters dropdown.)
  function update() {
    if (activated) return;
    if (!(isFilled(hospital) && isFilled(department))) return;
    activated = true;
    var firstRun = !initialised;
    if (!firstRun) stage.classList.add('leaving');
    setTimeout(function () {
      try {
        // Insert above the Apply button (or at the end if it's missing)
        var before = applyBtn ? applyBtn.parentNode : null;
        panel.insertBefore(hospitalField, before);
        panel.insertBefore(departmentField, before);
      } catch (err) {
        if (window.console) console.error(err);
      }
      // Always finish the slide, even if the move above failed
      stage.classList.remove('leaving');
      stage.classList.add('active');
      if (window.applyDepartmentFilter) window.applyDepartmentFilter(); // first confirmation of the dropdowns
    }, firstRun ? 0 : 200);
  }
  var initialised = false;

  // ----- Leaflet cards: each department has its own set -----
  var IMG = '../../assets/conditionImages/';
  function L(title, image, text) { return { title: title, image: image ? encodeURI(IMG + image) : '', text: text }; }
  var conditionsByDept = {
    'Emergency Department (ED)': [
      L('Shoulder dislocation', 'shoulderDislocation.png', 'Advice after the ball of the upper arm bone has come out of the shoulder socket.'),
      L('First seizure clinic (adults)', 'seizure.png', 'What to expect and what to do after a first seizure, including follow-up clinic information.'),
      L('Nose injury (paediatric)', 'noseInjury.png', 'Advice for parents and carers after a child has injured their nose.'),
      L('Transient ischaemic attack (TIA)', 'thransientisheamic attack.png', 'Information about a "mini-stroke", its warning signs and the follow-up needed.'),
      L('Penthrox (methoxyflurane) Paediatric', 'penthrox.png', 'Information on using inhaled Penthrox for pain relief in children.'),
      L('Plastic surgery assessment (children)', 'pasticSurgeryAssesmentChild.png', 'What to expect when a child is referred for a plastic surgery assessment.'),
      L('Afternoon fasting instructions (children)', 'Fasting.png', 'When a child should stop eating and drinking before an afternoon procedure.'),
      L('Morning fasting instructions (children)', 'Fasting2.png', 'When a child should stop eating and drinking before a morning procedure.'),
      L('Ankle sprain (children)', 'AnkleSprain.png', 'Home care and recovery advice for a child with a sprained ankle.'),
      L('Croup', 'Thrope.png', 'A common childhood infection causing a barking cough and noisy breathing, and how to manage it.'),
      L('Bronchiolitis', 'Brankiolitus.png', 'A chest infection in babies and young children, and when to seek further help.'),
      L('Clavicle fracture (children)', 'clavical faturin.png', 'Care and recovery advice for a child with a broken collarbone.'),
      L('Asthma and pre-school wheeze management plan', 'ahsthma.png', 'A plan for managing asthma and wheeze in young children, including when to get help.'),
      L('Head injury (concussion in children)', 'head injury.png', 'What to watch for and how to look after a child after a bump to the head.'),
      L('Metacarpal fracture (adults)', 'metecrapul fracture.png', 'Care and recovery advice for a broken bone in the hand.')
    ],
    'AMIA': [
      L('Suspected DVT', 'SuspectedDVT.png', 'Information for people who may have a blood clot (deep vein thrombosis) in the leg.'),
      L('DVT: Direct to scan', 'DVT Direct to scan.png', 'What to expect when you are sent straight for an ultrasound scan for a suspected DVT.'),
      L('DVT: Negative ultrasound scan', 'DVT Negative Ultrasound.png', 'What a negative ultrasound result means and what to do next.'),
      L('DVT: Negative D-dimer', 'DVT negative d-dimer.png', 'What a negative D-dimer blood test result means and what to do next.')
    ],
    'Rheumatology': [
      L('Fatigue and arthritis', 'fatuigeorarthritis.png', 'Understanding and managing tiredness that comes with arthritis.'),
      L('Methotrexate', 'methotrexate.png', 'Information about taking methotrexate safely, including monitoring and side effects.'),
      L('Flare up of inflammatory arthritis', 'arthritisflareup.png', 'What to do when inflammatory arthritis flares up and when to contact the team.')
    ]
  };
  function conditionsFor(dept) {
    var key = (dept || '').trim().toLowerCase();
    for (var name in conditionsByDept) {
      if (name.toLowerCase() === key) return conditionsByDept[name];
    }
    return [];
  }

  // Put an image URL in each condition's `image` field above.
  // Until then an empty placeholder block is shown.
  function cardImage(c) {
    if (!c.image) return '<div class="card-img card-img-empty" role="img" aria-label="' + c.title + '"></div>';
    return '<img class="card-img" alt="' + c.title + '" src="' + c.image + '">';
  }

  // ----- Send button + popup -----
  var sendBtn = document.getElementById('sendBtn');
  var sendOverlay = document.getElementById('sendOverlay');
  var sendClose = document.getElementById('sendClose');

  // Show the Send button only while at least one card is added
  function updateSend() {
    var count = document.querySelectorAll('.card.added').length;
    sendBtn.classList.toggle('show', count > 0);
  }

  function setSendOpen(open) {
    sendOverlay.classList.toggle('open', open);
  }
  var sendFinal = document.getElementById('sendFinal');
  var sendError = document.getElementById('sendError');
  var sendOptions = document.querySelector('.send-options');
  var radios = document.querySelectorAll('input[name="sendMethod"]');
  var fields = { sms: document.getElementById('smsField'), email: document.getElementById('emailField') };

  function selectedMethod() {
    var checked = document.querySelector('input[name="sendMethod"]:checked');
    return checked ? checked.value : null;
  }
  function clearErrors() {
    sendError.textContent = '';
    sendOptions.classList.remove('invalid');
    fields.sms.classList.remove('invalid');
    fields.email.classList.remove('invalid');
  }

  // Button reads "Generate QR" when the QR option is picked
  Array.prototype.forEach.call(radios, function (r) {
    r.addEventListener('change', function () {
      sendFinal.textContent = selectedMethod() === 'qr' ? 'Generate QR' : 'Send';
      clearErrors();
    });
  });

  // Typing or clicking in a text field selects its option
  Object.keys(fields).forEach(function (key) {
    var f = fields[key];
    var radio = f.closest('.send-option').querySelector('input[type="radio"]');
    function pick() {
      if (!radio.checked) {
        radio.checked = true;
        radio.dispatchEvent(new Event('change'));
      }
    }
    f.addEventListener('focus', pick);
    f.addEventListener('input', function () { pick(); f.classList.remove('invalid'); sendError.textContent = ''; });
  });

  // ----- QR view -----
  var sendForm = document.getElementById('sendForm');
  var qrView = document.getElementById('qrView');
  var qrBox = document.getElementById('qrBox');
  var QR_URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

  function showQr() {
    qrBox.innerHTML = '';
    if (window.QRCode) {
      new QRCode(qrBox, { text: QR_URL, width: 220, height: 220, correctLevel: QRCode.CorrectLevel.M });
      recordDelivery('qr');
    } else {
      qrBox.textContent = 'Could not load the QR generator.';
    }
    var qrList = document.getElementById('qrList');
    qrList.innerHTML = '';
    Array.prototype.forEach.call(document.querySelectorAll('.card.added .card-title'), function (t) {
      var li = document.createElement('li');
      li.textContent = t.textContent;
      qrList.appendChild(li);
    });
    sendForm.hidden = true;
    confirmView.hidden = true;
    qrView.hidden = false;
  }
  function showForm() {
    // No default send method: start each time with nothing chosen
    Array.prototype.forEach.call(radios, function (r) { r.checked = false; });
    sendFinal.textContent = 'Send';
    clearErrors();
    qrView.hidden = true;
    confirmView.hidden = true;
    sendForm.hidden = false;
  }

  // Unselect every card (Send button then slides away)
  function clearBasket() {
    Array.prototype.forEach.call(document.querySelectorAll('.card.added'), function (card) {
      card.classList.remove('added');
      card.querySelector('.card-add').setAttribute('aria-pressed', 'false');
    });
    updateSend();
  }

  // ----- Confirmation view (after SMS / email) -----
  var confirmView = document.getElementById('confirmView');
  function recordDelivery(method) {
    if (!window.PatientPigeonDeliveries) return;
    var titles = Array.prototype.map.call(document.querySelectorAll('.card.added .card-title'), function (title) { return title.textContent; });
    var hospitalName = hospital.value.replace(/ \((Aberdeen|Inverness|Dundee)\)$/, '');
    window.PatientPigeonDeliveries.record(titles, hospitalName, department.value, method);
  }
  function showConfirm(method, target) {
    recordDelivery(method);
    var isSms = method === 'sms';
    document.getElementById('confirmSub').textContent =
      'Your leaflets were sent by ' + (isSms ? 'SMS.' : 'email.');
    document.getElementById('confirmMethodLabel').textContent = isSms ? 'Phone number' : 'Email address';
    document.getElementById('confirmTarget').textContent = target;
    var list = document.getElementById('confirmList');
    list.innerHTML = '';
    Array.prototype.forEach.call(document.querySelectorAll('.card.added .card-title'), function (t) {
      var li = document.createElement('li');
      li.textContent = t.textContent;
      list.appendChild(li);
    });
    clearBasket();
    sendForm.hidden = true;
    qrView.hidden = true;
    confirmView.hidden = false;
  }
  document.getElementById('confirmDone').addEventListener('click', function () {
    setSendOpen(false);
  });
  document.getElementById('qrBack').addEventListener('click', showForm);
  // Done on the QR page: close the popup and unselect the cards
  document.getElementById('qrDone').addEventListener('click', function () {
    setSendOpen(false);
    clearBasket();
  });

  // Always clickable; SMS / Email need their text field filled in first
  sendFinal.addEventListener('click', function () {
    clearErrors();
    var method = selectedMethod();
    if (!method) {
      sendOptions.classList.add('invalid');
      sendError.textContent = 'Choose how you want to send.';
      return;
    }
    if (method !== 'qr' && !fields[method].value.trim()) {
      fields[method].classList.add('invalid');
      fields[method].focus();
      sendError.textContent = method === 'sms' ? 'Enter a phone number.' : 'Enter an email address.';
      return;
    }
    if (method === 'qr') { showQr(); return; }
    // Placeholder: SMS / email sending isn't wired up yet
    showConfirm(method, fields[method].value.trim());
  });

  document.getElementById('clearAll').addEventListener('click', clearBasket);
  sendBtn.addEventListener('click', function () { showForm(); setSendOpen(true); });
  sendClose.addEventListener('click', function () { setSendOpen(false); });
  sendOverlay.addEventListener('mousedown', function (e) {
    if (e.target === sendOverlay) setSendOpen(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') setSendOpen(false);
  });

  var grid = document.getElementById('conditionGrid');
  function renderCards() {
  grid.innerHTML = '';
  conditionsFor(department.value).forEach(function (c) {
    var cell = document.createElement('div');
    cell.className = 'grid-box';
    cell.innerHTML =
      '<article class="card" tabindex="0">' +
        '<button type="button" class="card-add" aria-label="Add ' + c.title + ' to send" aria-pressed="false"></button>' +
        cardImage(c) +
        '<div class="card-body">' +
          '<h3 class="card-title">' + c.title + '</h3>' +
          '<p class="card-text">' + c.text + '</p>' +
        '</div>' +
      '</article>';
    var card = cell.firstChild;
    var add = card.querySelector('.card-add');

    // Clicking anywhere on the card (including the +) adds / removes it from the "send" list
    card.addEventListener('click', function () {
      var on = card.classList.toggle('added');
      add.setAttribute('aria-pressed', on ? 'true' : 'false');
      updateSend();
    });
    card.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target === card) {
        e.preventDefault();
        card.click();
      }
    });
    grid.appendChild(cell);
  });
  }
  renderCards();


  // ----- Search: filters the cards by title or description as you type -----
  var searchInput = document.getElementById('search');
  var noMatches = document.createElement('p');
  noMatches.className = 'grid-empty';
  noMatches.textContent = 'No conditions match your search.';
  noMatches.hidden = true;
  grid.parentNode.appendChild(noMatches);

  function runSearch() {
    var q = searchInput.value.trim().toLowerCase();
    var shown = 0;
    Array.prototype.forEach.call(grid.children, function (cell) {
      var match = !q || cell.textContent.toLowerCase().indexOf(q) !== -1;
      cell.hidden = !match;
      if (match) shown++;
    });
    noMatches.hidden = shown > 0;
  }
  searchInput.addEventListener('input', runSearch);
  searchInput.addEventListener('search', runSearch);

  // The department's leaflets only change when the filters are applied (Apply button),
  // not while the dropdown is being changed.
  var lastDept = department.value.trim().toLowerCase();
  function applyDepartment() {
    var now = department.value.trim().toLowerCase();
    if (now === lastDept) return;
    lastDept = now;
    renderCards();
    updateSend();
    runSearch();
  }
  window.applyDepartmentFilter = applyDepartment;
  hospital.addEventListener('change', update);
  department.addEventListener('change', update);
  update();
  initialised = true;

  // ----- Filters dropdown -----
  function setOpen(open) {
    panel.classList.toggle('open', open);
    filtersBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }

  filtersBtn.addEventListener('click', function () {
    setOpen(!panel.classList.contains('open'));
  });

  // "Apply filters" confirms the choices and closes the dropdown
  applyBtn.addEventListener('click', function () {
    applyDepartment();
    setOpen(false);
    filtersBtn.focus();
  });

  // Click anywhere else closes it
  document.addEventListener('mousedown', function (e) {
    if (!panel.classList.contains('open')) return;
    if (panel.contains(e.target) || filtersBtn.contains(e.target)) return;
    setOpen(false);
  });

  // Escape closes it (but first closes an open hospital/department list)
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape' || !panel.classList.contains('open')) return;
    if (panel.querySelector('.combo.open')) return;
    setOpen(false);
    filtersBtn.focus();
  }, true);
})();
