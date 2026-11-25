/* Shared, tab-scoped account records. */
(function () {
  'use strict';
  const key = 'patient-pigeon-demo-accounts';
  const identityKey = 'patient-pigeon-clinician-email';
  const hospitals = ['Aberdeen Royal Infirmary', 'Raigmore Hospital', 'Ninewells Hospital']
    .map((name, index) => ({ id: 'hospital-' + (index + 1), name }));
  const emailKey = (email) => String(email || '').trim().toLowerCase();
  const isNHSEmail = (email) => /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:nhs\.scot|nhs\.net|(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)*nhs\.uk)$/i.test(emailKey(email));
  let fallback, identity = '';

  function samples() {
    const names = ['Emergency Department (ED)', 'Rheumatology', 'AMIA'];
    const details = [
      { description: 'Patient advice for injuries, urgent treatment and recovery after an emergency visit.', contact: 'Emergency department team' },
      { description: 'Information about joint conditions, rheumatology medicines and ongoing care.', contact: 'Rheumatology team' },
      { description: 'Appointment preparation, clinic information and follow-up advice.', contact: 'AMIA team' }
    ];
    return {
      departments: hospitals.flatMap((hospital, hospitalIndex) => names.map((name, index) => ({
        id: 'department-' + (hospitalIndex * 3 + index + 1), hospitalId: hospital.id, name, active: true, history: [name], ...details[index], sample: true
      }))),
      users: [
        { id: 'clinician-jordan', name: 'Jordan Taylor', email: 'jordan.taylor@nhs.scot', departmentId: 'department-1', isClinician: true, isDepartmentAdmin: false, canDistribute: true },
        { id: 'clinician-2', name: 'Daniel Fraser', email: 'daniel.fraser@nhs.scot', departmentId: 'department-9', isClinician: true, isDepartmentAdmin: false, canDistribute: true },
        { id: 'clinician-emma', name: 'Emma Wilson', email: 'emma.wilson@nhs.scot', departmentId: 'department-1', isClinician: true, isDepartmentAdmin: false, canDistribute: true },
        { id: 'clinician-amir', name: 'Amir Khan', email: 'amir.khan@nhs.scot', departmentId: 'department-5', isClinician: true, isDepartmentAdmin: false, canDistribute: true },
        { id: 'user-jordan', name: 'John Doe', email: 'john.doe@nhs.scot', departmentId: 'department-1', isClinician: true, isDepartmentAdmin: true, canDistribute: true }
      ],
      requests: [{ id: 'request-3', name: 'Sophie Campbell', email: 'sophie.campbell@nhs.scot', departmentId: 'department-2', role: 'Department admin', status: 'Pending' }]
    };
  }

  function save(state) {
    fallback = state;
    try { sessionStorage.setItem(key, JSON.stringify(state)); } catch (_) { /* Page-local demo when storage is unavailable. */ }
    return state;
  }
  function read() {
    try {
      const state = JSON.parse(sessionStorage.getItem(key));
      if (state && ['departments', 'users', 'requests'].every((field) => Array.isArray(state[field]))) return state;
    } catch (_) { /* Use sample records. */ }
    return fallback || save(samples());
  }
  function current() {
    try { identity = sessionStorage.getItem(identityKey) || ''; } catch (_) { /* Use the current page's identity. */ }
    return read().users.find((user) => emailKey(user.email) === identity) || null;
  }
  const hasAccess = (user) => Boolean(user);
  function signIn(details) {
    const email = emailKey(details.email) || 'john.doe@nhs.scot';
    const state = read();
    let user = state.users.find((item) => emailKey(item.email) === email);
    if (!user) {
      const department = state.departments.find((item) => item.id === details.departmentId && item.active) || state.departments[0];
      user = { id: 'user-' + Date.now(), email, name: details.name?.trim() || email.split('@')[0].replace(/[._-]+/g, ' '),
        departmentId: department.id, isClinician: true, isDepartmentAdmin: false, canDistribute: true };
      state.users.push(user);
    }
    save(state);
    identity = email;
    try { sessionStorage.setItem(identityKey, email); } catch (_) { /* Keep the identity for this page. */ }
    return { user };
  }
  function signOut() {
    identity = '';
    try { sessionStorage.removeItem(identityKey); } catch (_) { /* No saved session. */ }
  }
  window.PatientPigeonAccounts = { hospitals, emailKey, isNHSEmail, read, save, current, hasAccess, signIn, signOut, reset: () => save(samples()) };
})();
