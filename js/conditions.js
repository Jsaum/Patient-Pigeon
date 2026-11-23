/* Leaflets shared by the clinician page and the visitor page. Each department has its own set. */
(function () {
  // ----- Leaflet cards: each department has its own set -----
  var IMG = '../../assets/conditionImages/';
  var SIZES = ['1.2 MB', '840 KB', '2.1 MB', '960 KB', '1.5 MB', '780 KB', '1.8 MB', '620 KB', '1.1 MB', '1.4 MB', '2.4 MB', '530 KB'];
  var made = 0;
  function L(title, image, text) { return { title: title, image: image ? encodeURI(IMG + image) : '', text: text, size: SIZES[made++ % SIZES.length] }; }
  var conditionsByDept = {
    'Emergency Department (ED)': [
      L('Shoulder dislocation', 'shoulderDislocation.png', 'Advice after the ball of the upper arm bone has come out of the shoulder socket.'),
      L('First seizure clinic (adults)', 'seizure.png', 'What to expect and what to do after a first seizure, including follow-up clinic information.'),
      L('Nose injury (paediatric)', 'noseInjury.png', 'Advice for parents and carers after a child has injured their nose.'),
      L('Transient ischaemic attack (TIA)', 'thransientisheamic attack.png', 'Information about a "mini-stroke", its warning signs and the follow-up needed.'),
      L('Penthrox (methoxyflurane) Paediatric', 'penthrox.png', 'Information on using inhaled Penthrox for pain relief in children.'),
      L('Plastic surgery assessment (children)', 'pasticSurgeryAssesmentChild.png', 'What to expect when a child is referred for a plastic surgery assessment.'),
      L('Afternoon fasting instructions (children)', 'Fasting.png', 'When a child should stop eating and drinking before an afternoon procedure.'),
      L('Morning fasting instructions (children)', 'Fasting2.png', 'When a child should stop eating and drinking before a morning procedure.'),
      L('Ankle sprain (children)', 'AnkleSprain.png', 'Home care and recovery advice for a child with a sprained ankle.'),
      L('Croup', 'Thrope.png', 'A common childhood infection causing a barking cough and noisy breathing, and how to manage it.'),
      L('Bronchiolitis', 'Brankiolitus.png', 'A chest infection in babies and young children, and when to seek further help.'),
      L('Clavicle fracture (children)', 'clavical faturin.png', 'Care and recovery advice for a child with a broken collarbone.'),
      L('Asthma and pre-school wheeze management plan', 'ahsthma.png', 'A plan for managing asthma and wheeze in young children, including when to get help.'),
      L('Head injury (concussion in children)', 'head injury.png', 'What to watch for and how to look after a child after a bump to the head.'),
      L('Metacarpal fracture (adults)', 'metecrapul fracture.png', 'Care and recovery advice for a broken bone in the hand.')
    ],
    'AMIA': [
      L('Suspected DVT', 'SuspectedDVT.png', 'Information for people who may have a blood clot (deep vein thrombosis) in the leg.'),
      L('DVT: Direct to scan', 'DVT Direct to scan.png', 'What to expect when you are sent straight for an ultrasound scan for a suspected DVT.'),
      L('DVT: Negative ultrasound scan', 'DVT Negative Ultrasound.png', 'What a negative ultrasound result means and what to do next.'),
      L('DVT: Negative D-dimer', 'DVT negative d-dimer.png', 'What a negative D-dimer blood test result means and what to do next.')
    ],
    'Rheumatology': [
      L('Fatigue and arthritis', 'fatuigeorarthritis.png', 'Understanding and managing tiredness that comes with arthritis.'),
      L('Methotrexate', 'methotrexate.png', 'Information about taking methotrexate safely, including monitoring and side effects.'),
      L('Flare up of inflammatory arthritis', 'arthritisflareup.png', 'What to do when inflammatory arthritis flares up and when to contact the team.')
    ]
  };
  function conditionsFor(dept) {
    var key = (dept || '').trim().toLowerCase();
    for (var name in conditionsByDept) {
      if (name.toLowerCase() === key) return conditionsByDept[name];
    }
    return [];
  }
  window.PPConditions = { byDept: conditionsByDept, forDepartment: conditionsFor };
})();
