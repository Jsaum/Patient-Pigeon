(function () {
  // ----- Leaflets: the same ones (and images) as the clinician page, from js/conditions.js -----
  // They are not tied to one hospital, so `hospital` is empty and they show for any hospital filter.
  var leaflets = [];
  Object.keys(window.PPConditions.byDept).forEach(function (dept) {
    window.PPConditions.byDept[dept].forEach(function (c) {
      leaflets.push({ title: c.title, image: c.image, file: '', size: c.size, hospital: '', dept: dept, text: c.text, body: '' });
    });
  });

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
               (!h || !l.hospital || l.hospital === h) &&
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
    document.getElementById('leafletMeta').textContent = (l.hospital ? l.hospital + ' · ' : '') + l.dept;
    document.getElementById('leafletContent').textContent = (l.text + ' ' + l.body).trim();
    overlay.classList.add('open');
    overlay.scrollTop = 0;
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
      var text = current.title + '\n' + (current.hospital ? current.hospital + ' - ' : '') + current.dept + '\n\n' + current.text + '\n\n' + current.body + '\n';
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
