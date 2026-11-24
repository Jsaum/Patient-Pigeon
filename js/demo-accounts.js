/* Shared, tab-scoped prototype accounts. NHS email ownership is not verified. */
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
        { id: 'clinician-1', name: 'John Doe', email: 'john.doe@nhs.scot', departmentId: 'department-1', isClinician: true, isDepartmentAdmin: false, canDistribute: true },
        { id: 'clinician-2', name: 'Daniel Fraser', email: 'daniel.fraser@nhs.scot', departmentId: 'department-9', isClinician: true, isDepartmentAdmin: false, canDistribute: true },
        { id: 'clinician-emma', name: 'Emma Wilson', email: 'emma.wilson@nhs.scot', departmentId: 'department-1', isClinician: true, isDepartmentAdmin: false, canDistribute: true },
        { id: 'clinician-amir', name: 'Amir Khan', email: 'amir.khan@nhs.scot', departmentId: 'department-5', isClinician: true, isDepartmentAdmin: false, canDistribute: true },
        { id: 'user-jordan', name: 'Jordan Taylor', email: 'jordan.taylor@nhs.scot', departmentId: 'department-1', isClinician: true, isDepartmentAdmin: true, canDistribute: true }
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
  const hasAccess = (user) => Boolean(user?.isClinician && !user.accessRevoked && user.canDistribute && isNHSEmail(user.email));
  function signIn(details) {
    const email = emailKey(details.email);
    if (!isNHSEmail(email)) return { error: 'Use an NHS email ending in @nhs.scot, @nhs.net or nhs.uk.' };
    const state = read();
    let user = state.users.find((item) => emailKey(item.email) === email);
    // A new sign-in or sign-up must never undo a department administrator's decision.
    if (user?.accessRevoked) return { error: 'Your clinician access has been revoked. Contact your department admin.' };
    if (!user) {
      if (!details.departmentId) return { error: 'No account found for this NHS email. Sign up first to choose your department.' };
      if (!state.departments.some((department) => department.id === details.departmentId && department.active)) return { error: 'Choose your hospital and department to continue.' };
      user = { id: 'user-' + crypto.randomUUID(), email, name: details.name?.trim() || email.split('@')[0].replace(/[._-]+/g, ' '),
        departmentId: details.departmentId, isDepartmentAdmin: false };
      state.users.push(user);
    }
    if (!state.departments.some((department) => department.id === user.departmentId && department.active)) return { error: 'Your department is unavailable. Contact your department admin.' };
    Object.assign(user, { isClinician: true, canDistribute: true, accessRevoked: false });
    save(state);
    identity = email;
    try { sessionStorage.setItem(identityKey, email); } catch (_) { return { error: 'Allow session storage in this browser to continue.' }; }
    return { user };
  }
  function signOut() {
    identity = '';
    try { sessionStorage.removeItem(identityKey); } catch (_) { /* No saved session. */ }
  }
  window.PatientPigeonAccounts = { hospitals, emailKey, isNHSEmail, read, save, current, hasAccess, signIn, signOut, reset: () => save(samples()) };
})();
