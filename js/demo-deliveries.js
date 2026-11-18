(function () {
  'use strict';
  const key = 'patient-pigeon-demo-deliveries';
  const sampleVersionKey = key + '-sample-version';
  const sampleVersion = '2';
  let fallback;
  function sampleRecords() {
    const hospitals = ['Aberdeen Royal Infirmary', 'Raigmore Hospital', 'Ninewells Hospital'];
    const departments = ['Emergency Department (ED)', 'Rheumatology', 'SAC'];
    const titles = [
      ['Head injury: advice for adults', 'Methotrexate: patient information', 'Preparing for your appointment'],
      ['Wrist injury: patient information', 'Joint care: patient information', 'Preparing for your appointment'],
      ['After your hospital visit', 'Rheumatology: follow-up advice', 'Preparing for your appointment']
    ];
    return hospitals.flatMap((hospital, hospitalIndex) => departments.flatMap((department, departmentIndex) =>
      ['email', 'sms', 'qr'].map((method, methodIndex) => {
        const index = hospitalIndex * 9 + departmentIndex * 3 + methodIndex;
        return {
          id: 'sample-delivery-' + index, sample: true, hospital, department,
          departmentId: 'department-' + (hospitalIndex * 3 + departmentIndex + 1),
          title: index === 1 ? 'Ankle injury: patient information' : titles[hospitalIndex][departmentIndex],
          clinician: hospitalIndex === 0 && departmentIndex === 0 ? 'Dr Rowan Stewart' : 'Sample clinician',
          method, sentAt: new Date(Date.now() - (25 + index * 720) * 60000).toISOString()
        };
      })
    ));
  }
  function valid(record) {
    return record && ['title', 'hospital', 'department', 'clinician', 'sentAt'].every((field) => typeof record[field] === 'string')
      && ['email', 'sms', 'qr'].includes(record.method) && Number.isFinite(Date.parse(record.sentAt));
  }
  function save(records) {
    fallback = records;
    try {
      sessionStorage.setItem(key, JSON.stringify(records));
      sessionStorage.setItem(sampleVersionKey, sampleVersion);
    } catch (_) { /* Keep a page-local fallback. */ }
  }
  function list() {
    try {
      const stored = sessionStorage.getItem(key);
      if (stored !== null) {
        const records = JSON.parse(stored);
        if (Array.isArray(records)) {
          const visible = records.filter(valid);
          // Add the richer examples once, retaining sends already made in this tab.
          if (sessionStorage.getItem(sampleVersionKey) !== sampleVersion) {
            const updated = visible.concat(sampleRecords().filter((sample) => !visible.some((item) => item.id === sample.id)));
            save(updated);
            return updated;
          }
          return visible;
        }
      }
    } catch (_) { /* Use sample data if browser storage is unavailable. */ }
    if (!fallback) save(sampleRecords());
    return fallback.slice();
  }
  window.PatientPigeonDeliveries = {
    list,
    record(titles, hospital, department, method) {
      const records = titles.map((title) => ({ title, hospital, department, method, clinician: 'Demo clinician', sentAt: new Date().toISOString() })).filter(valid);
      save(list().concat(records)); // Store document snapshots only, without recipient contact details.
    },
    reset(scope) {
      const samples = sampleRecords();
      save(scope ? list().filter((item) => !scope(item)).concat(samples.filter(scope)) : samples);
    }
  };
})();
