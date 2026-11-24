(function () {
  'use strict';
  const key = 'patient-pigeon-demo-deliveries';
  const sampleVersionKey = key + '-sample-version';
  const sampleVersion = '3';
  let fallback;
  function sampleRecords() {
    const hospitals = ['Aberdeen Royal Infirmary', 'Raigmore Hospital', 'Ninewells Hospital'];
    const departments = ['Emergency Department (ED)', 'Rheumatology', 'AMIA'];
    const titles = [
      ['Head injury: advice for adults', 'Methotrexate: patient information', 'Preparing for your appointment'],
      ['Wrist injury: patient information', 'Joint care: patient information', 'Preparing for your appointment'],
      ['After your hospital visit', 'Rheumatology: follow-up advice', 'Preparing for your appointment']
    ];
    return hospitals.flatMap((hospital, hospitalIndex) => departments.flatMap((department, departmentIndex) => {
      const group = hospitalIndex * 3 + departmentIndex;
      return Array.from({ length: 6 + (8 - group) * 2 }, (_, index) => {
        const method = ['email', 'email', 'sms', 'qr'][index % 4];
        const ageInDays = (index * 5 + group * 3) % 56;
        const sent = new Date(); sent.setDate(sent.getDate() - ageInDays); sent.setHours(9 + index % 8, 10 + group * 3, 0, 0);
        if (sent > new Date()) sent.setDate(sent.getDate() - 1);
        return {
          id: 'sample-delivery-' + group + '-' + index, sample: true, hospital, department,
          departmentId: 'department-' + (group + 1),
          title: group === 0 && index % 3 === 1 ? 'Ankle injury: patient information' : titles[hospitalIndex][departmentIndex],
          clinician: ['John Doe', 'Priya Shah', 'Alex Murray'][group % 3], method, sentAt: sent.toISOString()
        };
      });
    }));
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
            const updated = visible.filter((item) => !item.sample).concat(sampleRecords());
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
      const user = window.PatientPigeonAccounts?.current();
      if (!window.PatientPigeonAccounts?.hasAccess(user)) return;
      const records = titles.map((title) => ({ title, hospital, department, method, clinician: user.name, sentAt: new Date().toISOString() })).filter(valid);
      save(list().concat(records)); // Store document snapshots only, without recipient contact details.
    },
    reset(scope) {
      const samples = sampleRecords();
      save(scope ? list().filter((item) => !scope(item)).concat(samples.filter(scope)) : samples);
    }
  };
})();
