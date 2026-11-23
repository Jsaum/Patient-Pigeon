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
    }, firstRun ? 0 : 200);
  }
  var initialised = false;

  // ----- Condition cards (placeholder data) -----
  var conditions = [
    { title: 'Rheumatoid Arthritis', image: '', text: 'A long-term autoimmune condition causing painful swelling in the joints, mostly the hands and feet.' },
    { title: 'Asthma', image: '', text: 'A common lung condition that causes occasional breathlessness, wheezing and a tight chest.' },
    { title: 'Type 2 Diabetes', image: '', text: 'A condition where the body does not use insulin properly, leading to high blood sugar levels.' },
    { title: 'Hypertension', image: '', text: 'Persistently high blood pressure that increases the risk of heart disease and stroke.' },
    { title: 'Migraine', image: '', text: 'Recurring headaches, often with nausea and sensitivity to light and sound.' },
    { title: 'Fractured Wrist', image: '', text: 'A break in one or more of the bones in the wrist, often caused by a fall onto an outstretched hand.' },
    { title: 'Psoriasis', image: '', text: 'A skin condition that causes red, flaky patches covered with silvery scales.' },
    { title: 'Gout', image: '', text: 'A form of arthritis causing sudden, severe pain and swelling, commonly in the big toe.' },
    { title: 'Chest Pain', image: '', text: 'Discomfort or tightness in the chest that can have many causes, from muscle strain to heart problems.' },
    { title: 'Osteoarthritis', image: '', text: 'Wear and tear of the joints leading to pain, stiffness and reduced movement.' },
    { title: 'Lupus', image: '', text: 'An autoimmune condition where the immune system attacks healthy tissue throughout the body.' },
    { title: 'Minor Burns', image: '', text: 'Superficial burns affecting the top layer of skin, usually from hot liquids or surfaces.' }
  ];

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
  conditions.forEach(function (c) {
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
