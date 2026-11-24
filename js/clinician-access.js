(function () {
  'use strict';
  const accounts = window.PatientPigeonAccounts;
  function requireAccess() {
    const user = accounts.current();
    const department = accounts.read().departments.find((item) => item.id === user?.departmentId && item.active);
    if (accounts.hasAccess(user) && department) return user;
    window.location.replace('../../index.html' + (user?.accessRevoked ? '?access=revoked' : '') + '#login');
    return null;
  }
  window.PatientPigeonClinician = { requireAccess };
  const user = requireAccess();
  if (!user) return;
  const state = accounts.read();
  const department = state.departments.find((item) => item.id === user.departmentId);
  // Populate before script.js attaches the existing combobox behaviour.
  for (const [id, values, selected] of [
    ['hospital', accounts.hospitals.map((item) => item.name), accounts.hospitals.find((item) => item.id === department.hospitalId)?.name],
    ['department', [...new Set(state.departments.filter((item) => item.active).map((item) => item.name))], department.name]
  ]) {
    const input = document.getElementById(id);
    const list = input.closest('.combo').querySelector('.options');
    list.replaceChildren();
    values.forEach((value) => { const option = document.createElement('li'); option.setAttribute('role', 'option'); option.textContent = value; list.append(option); });
    input.value = selected;
  }
  document.getElementById('profile-name').textContent = user.name;
  document.getElementById('profile-email').textContent = user.email;
  document.getElementById('profile-assignment').textContent = department.name;
  document.getElementById('clinician-signout').addEventListener('click', accounts.signOut);
  window.addEventListener('pageshow', requireAccess);
  window.addEventListener('focus', requireAccess);
})();
