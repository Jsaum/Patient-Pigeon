(function () {
  // ----- Placeholder leaflets (swap `image` / `file` for real URLs and `size` for the real file size later) -----
  var HOSP = {
    ari: 'Aberdeen Royal Infirmary (Aberdeen)',
    rai: 'Raigmore Hospital (Inverness)',
    nin: 'Ninewells Hospital (Dundee)'
  };
  var leaflets = [
    { title: 'Living with Rheumatoid Arthritis', image: '', file: '', size: '1.2 MB', hospital: HOSP.ari, dept: 'Rheumatology', text: 'A long-term autoimmune condition causing painful swelling in the joints, mostly the hands and feet.', body: 'Rheumatoid arthritis causes pain, swelling and stiffness, especially in the morning. This leaflet explains common treatments, how to pace your day and when to contact your care team.' },
    { title: 'Managing Asthma', image: '', file: '', size: '840 KB', hospital: HOSP.rai, dept: 'Emergency Department (ED)', text: 'A common lung condition that causes occasional breathlessness, wheezing and a tight chest.', body: 'Learn how to use your inhalers correctly, spot your triggers and follow a personal action plan. It also explains what to do during an asthma attack.' },
    { title: 'Type 2 Diabetes Guide', image: '', file: '', size: '2.1 MB', hospital: HOSP.nin, dept: 'AMIA', text: 'A condition where the body does not use insulin properly, leading to high blood sugar levels.', body: 'This guide covers healthy eating, staying active, taking medication and the regular checks you should expect for your feet, eyes and kidneys.' },
    { title: 'High Blood Pressure', image: '', file: '', size: '960 KB', hospital: HOSP.ari, dept: 'Emergency Department (ED)', text: 'Persistently high blood pressure that increases the risk of heart disease and stroke.', body: 'High blood pressure often has no symptoms. Find out how lifestyle changes and medication can bring it under control, and how to measure it at home.' },
    { title: 'Coping with Migraine', image: '', file: '', size: '1.5 MB', hospital: HOSP.rai, dept: 'AMIA', text: 'Recurring headaches, often with nausea and sensitivity to light and sound.', body: 'Keep a trigger diary, learn which treatments help during an attack and understand the options for preventing migraines.' },
    { title: 'Caring for a Fractured Wrist', image: '', file: '', size: '780 KB', hospital: HOSP.ari, dept: 'Emergency Department (ED)', text: 'A break in one or more of the bones in the wrist, often caused by a fall onto an outstretched hand.', body: 'How to look after your cast or splint, manage swelling and pain, and what to expect at your follow-up appointments.' },
    { title: 'Understanding Psoriasis', image: '', file: '', size: '1.8 MB', hospital: HOSP.nin, dept: 'Rheumatology', text: 'A skin condition that causes red, flaky patches covered with silvery scales.', body: 'Explains the types of psoriasis, everyday skin care, treatment options and the link with psoriatic arthritis.' },
    { title: 'Gout: Preventing Flare-ups', image: '', file: '', size: '620 KB', hospital: HOSP.rai, dept: 'Rheumatology', text: 'A form of arthritis causing sudden, severe pain and swelling, commonly in the big toe.', body: 'Gout is caused by a build-up of uric acid. Find out which foods and drinks to limit and how medication reduces attacks.' },
    { title: 'Chest Pain: When to Seek Help', image: '', file: '', size: '1.1 MB', hospital: HOSP.ari, dept: 'Emergency Department (ED)', text: 'Discomfort or tightness in the chest that can have many causes, from muscle strain to heart problems.', body: 'Know the warning signs that need an urgent response, and what tests such as an ECG and blood tests involve.' },
    { title: 'Osteoarthritis Self-care', image: '', file: '', size: '1.4 MB', hospital: HOSP.nin, dept: 'AMIA', text: 'Wear and tear of the joints leading to pain, stiffness and reduced movement.', body: 'Gentle exercise, weight management and pain relief can all help. This leaflet includes simple exercises for knees, hips and hands.' },
    { title: 'Living with Lupus', image: '', file: '', size: '2.4 MB', hospital: HOSP.ari, dept: 'Rheumatology', text: 'An autoimmune condition where the immune system attacks healthy tissue throughout the body.', body: 'Symptoms flare and settle. Learn about long-term care, sun protection and how to plan around flare-ups.' },
    { title: 'First Aid for Minor Burns', image: '', file: '', size: '530 KB', hospital: HOSP.rai, dept: 'Emergency Department (ED)', text: 'Superficial burns affecting the top layer of skin, usually from hot liquids or surfaces.', body: 'Cool the burn under running water for 20 minutes, then cover it loosely. Seek review for large or blistering burns.' }
  ];

  // ----- Cards -----
  var grid = document.getElementById('leafletGrid');
  var cells = [];

  function imageHtml(l) {
    if (!l.image) return '<div class="card-img card-img-empty" role="img" aria-label="' + l.title + '"></div>';
    return '<img class="card-img" alt="' + l.title + '" src="' + l.image + '">';
  }

  leaflets.forEach(function (l) {
    var cell = document.createElement('div');
    cell.className = 'grid-box';
    cell.innerHTML =
      '<article class="card" tabindex="0" role="button" aria-label="Read ' + l.title + '">' +
        imageHtml(l) +
        '<div class="card-body">' +
          '<h3 class="card-title">' + l.title + '</h3>' +
          '<p class="card-text">' + l.text + '</p>' +
        '</div>' +
      '</article>';
    var card = cell.firstChild;
    card.addEventListener('click', function () { openLeaflet(l); });
    card.addEventListener('keydown', function (e) {
      if ((e.key === 'Enter' || e.key === ' ') && e.target === card) {
        e.preventDefault();
        openLeaflet(l);
      }
    });
    grid.appendChild(cell);
    cells.push({ el: cell, data: l });
  });

  var noMatches = document.createElement('p');
  noMatches.className = 'grid-empty';
  noMatches.textContent = 'No leaflets match your search.';
  noMatches.hidden = true;
  grid.parentNode.appendChild(noMatches);

  // ----- Search + filters -----
  var searchInput = document.getElementById('search');
  var hospital = document.getElementById('hospital');
  var department = document.getElementById('department');

  // Only text that exactly matches a dropdown option counts as a filter
  function optionMatch(input) {
    var v = input.value.trim().toLowerCase();
    if (!v) return '';
    var opts = input.closest('.combo').querySelectorAll('li:not(.no-results)');
    for (var i = 0; i < opts.length; i++) {
      if (opts[i].textContent.trim().toLowerCase() === v) return opts[i].textContent.trim();
    }
    return '';
  }

  function applyAll() {
    var q = searchInput.value.trim().toLowerCase();
    var h = optionMatch(hospital);
    var d = optionMatch(department);
    var shown = 0;
    cells.forEach(function (c) {
      var l = c.data;
      var ok = (!q || (l.title + ' ' + l.text + ' ' + l.body).toLowerCase().indexOf(q) !== -1) &&
               (!h || l.hospital === h) &&
               (!d || l.dept === d);
      c.el.hidden = !ok;
      if (ok) shown++;
    });
    noMatches.hidden = shown > 0;
  }

  searchInput.addEventListener('input', applyAll);
  searchInput.addEventListener('search', applyAll);
  hospital.addEventListener('change', applyAll);
  department.addEventListener('change', applyAll);
  hospital.addEventListener('input', applyAll);
  department.addEventListener('input', applyAll);

  // ----- Filters dropdown -----
  var filtersBtn = document.getElementById('filtersBtn');
  var panel = document.getElementById('filtersPanel');

  function setOpen(open) {
    panel.classList.toggle('open', open);
    filtersBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  filtersBtn.addEventListener('click', function () { setOpen(!panel.classList.contains('open')); });
  document.getElementById('filtersApply').addEventListener('click', function () {
    applyAll();
    setOpen(false);
    filtersBtn.focus();
  });
  document.getElementById('filtersClear').addEventListener('click', function () {
    hospital.value = '';
    department.value = '';
    Array.prototype.forEach.call(panel.querySelectorAll('.options li'), function (li) { li.classList.remove('selected'); });
    applyAll();
  });
  document.addEventListener('mousedown', function (e) {
    if (!panel.classList.contains('open')) return;
    if (panel.contains(e.target) || filtersBtn.contains(e.target)) return;
    setOpen(false);
  });

  // ----- Leaflet reader popup -----
  var overlay = document.getElementById('leafletOverlay');
  var current = null;

  function openLeaflet(l) {
    current = l;
    var hero = document.getElementById('leafletHero');
    hero.innerHTML = l.image ? '<img alt="" src="' + l.image + '">' : '';
    document.getElementById('leafletSize').textContent = l.size;
    document.getElementById('leafletTitle').textContent = l.title;
    document.getElementById('leafletMeta').textContent = l.hospital + ' · ' + l.dept;
    document.getElementById('leafletContent').textContent = l.text + ' ' + l.body;
    overlay.classList.add('open');
  }
  function closeLeaflet() { overlay.classList.remove('open'); }

  document.getElementById('leafletClose').addEventListener('click', closeLeaflet);
  overlay.addEventListener('mousedown', function (e) { if (e.target === overlay) closeLeaflet(); });

  // Download: the leaflet's file if one is set, otherwise a placeholder text file
  document.getElementById('leafletDownload').addEventListener('click', function () {
    if (!current) return;
    var slug = current.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    var a = document.createElement('a');
    var blobUrl = null;
    if (current.file) {
      a.href = current.file;
      a.download = slug;
    } else {
      var text = current.title + '\n' + current.hospital + ' - ' + current.dept + '\n\n' + current.text + '\n\n' + current.body + '\n';
      blobUrl = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
      a.href = blobUrl;
      a.download = slug + '.txt';
    }
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    if (blobUrl) setTimeout(function () { URL.revokeObjectURL(blobUrl); }, 1000);
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (overlay.classList.contains('open')) { closeLeaflet(); return; }
    if (panel.classList.contains('open') && !panel.querySelector('.combo.open')) {
      setOpen(false);
      filtersBtn.focus();
    }
  }, true);
})();
