document.querySelectorAll('.combo').forEach(function (combo) {
  var input = combo.querySelector('input');
  var list = combo.querySelector('.options');
  var items = Array.prototype.slice.call(list.querySelectorAll('li'));
  var noResults = document.createElement('li');
  noResults.className = 'no-results';
  noResults.textContent = 'No matches';
  noResults.style.display = 'none';
  list.appendChild(noResults);
  var activeIndex = -1;

  function visibleItems() {
    return items.filter(function (li) { return li.style.display !== 'none'; });
  }

  function setActive(index) {
    var vis = visibleItems();
    items.forEach(function (li) { li.classList.remove('active'); });
    activeIndex = index;
    if (vis[index]) {
      vis[index].classList.add('active');
      vis[index].scrollIntoView({ block: 'nearest' });
    }
  }

  function filter(showAll) {
    var q = showAll ? '' : input.value.trim().toLowerCase();
    var count = 0;
    items.forEach(function (li) {
      var match = li.textContent.toLowerCase().indexOf(q) !== -1;
      li.style.display = match ? '' : 'none';
      if (match) count++;
    });
    noResults.style.display = count ? 'none' : '';
    setActive(-1);
  }

  function open(showAll) {
    filter(showAll);
    combo.classList.add('open');
    input.setAttribute('aria-expanded', 'true');
  }

  function close() {
    combo.classList.remove('open');
    input.setAttribute('aria-expanded', 'false');
    setActive(-1);
  }

  function choose(li) {
    input.value = li.textContent;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    items.forEach(function (x) { x.classList.toggle('selected', x === li); });
    close();
  }

  // Clicking/focusing shows the full list; typing filters it
  input.addEventListener('focus', function () { open(true); });
  input.addEventListener('click', function () { if (!combo.classList.contains('open')) open(true); });
  input.addEventListener('input', function () { open(false); });

  input.addEventListener('keydown', function (e) {
    var vis = visibleItems();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!combo.classList.contains('open')) open(true);
      setActive(Math.min(activeIndex + 1, vis.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive(Math.max(activeIndex - 1, 0));
    } else if (e.key === 'Enter') {
      if (combo.classList.contains('open') && vis[activeIndex]) {
        e.preventDefault();
        choose(vis[activeIndex]);
      }
    } else if (e.key === 'Escape' || e.key === 'Tab') {
      close();
    }
  });

  items.forEach(function (li) {
    // mousedown so it fires before the input loses focus
    li.addEventListener('mousedown', function (e) {
      e.preventDefault();
      choose(li);
    });
  });

  document.addEventListener('mousedown', function (e) {
    if (!combo.contains(e.target)) close();
  });
});
