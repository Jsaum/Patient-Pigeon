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
    stage.classList.add('leaving');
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
    }, 300);
  }

  hospital.addEventListener('change', update);
  department.addEventListener('change', update);
  update();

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
