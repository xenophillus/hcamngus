// Hand-curated choices layered on top of the Career Explorer snapshot.
//
// Every fact the game asks about comes from the Explorer itself. This file
// only decides WHICH careers and facts are used, and how an education route
// is converted to a keypad digit. scripts/build-bank.mjs checks each choice
// against the snapshot and stops the build if anything no longer matches.
//
//   tier      1 = familiar careers (standard missions), 2 = challenge only
//   edu       education level digit, judged from the profile's
//             "Preparation" text (see EDU_LEVELS). Only set when that text
//             names one clear level.
//   growth    true = use the profile's "projected to grow N% from 2025 to
//             2035" sentence. Careers whose outlook is a decline, a range or
//             a category are left out.
//   duties    labels of bullet points in the profile's "Duties and
//             Responsibilities" section; the text after the label is used.
//   twin      careers in the same twin group share identical Explorer text
//             or figures, so a mission never uses two of them together.

export const EDU_LEVELS = {
  1: 'Training program, certificate or on-the-job training (no college degree)',
  2: 'Associate degree',
  3: "Bachelor's degree",
  4: "Master's degree",
  5: 'Doctoral or professional doctorate (for example PharmD, MD/DO, DDS, Au.D.)',
};

export const CAREERS = {
  // Therapeutic Services
  registerednurse: {
    tier: 1,
    growth: true,
    duties: ['Assessment and planning'],
  },
  licensedpracticalnurse: {
    tier: 1,
    growth: true,
    duties: ['Observation and reporting'],
  },
  certifiednursingassistant: { tier: 1, edu: 1, growth: true },
  emergencymedicaltechnician: {
    tier: 1,
    edu: 1,
    growth: true,
    duties: ['Stabilization and transport'],
    twin: 'ems',
  },
  paramedic: {
    tier: 1,
    growth: true,
    duties: ['Providing emergency treatment'],
    twin: 'ems',
  },
  dentalhygienist: { tier: 1, edu: 2, growth: true },
  dentalassistant: {
    tier: 1,
    edu: 1,
    growth: true,
    duties: ['Chairside support'],
  },
  dentist: { tier: 1, edu: 5, growth: true },
  pharmacist: { tier: 1, edu: 5, growth: true },
  pharmacytechnician: { tier: 1, growth: true },
  physicianmddo: { tier: 1, edu: 5, growth: true, twin: 'physician' },
  surgeon: { tier: 2, growth: true, twin: 'physician' },
  physicianassistant: { tier: 1, growth: true },
  athletictrainer: {
    tier: 1,
    edu: 4,
    growth: true,
    duties: ['Return to activity'],
  },
  surgicaltechnologist: {
    tier: 1,
    growth: true,
    duties: ['Participating in counts'],
  },
  massagetherapist: { tier: 1, growth: true, duties: ['Provide massage'] },
  speechlanguagepathologist: { tier: 1, edu: 4, growth: true },
  veterinarian: { tier: 1, edu: 5, growth: true },
  veterinariantechnician: { tier: 1, edu: 2, growth: true },
  homehealthaide: {
    tier: 1,
    edu: 1,
    growth: true,
    duties: ['Assist with daily care'],
    twin: 'aide',
  },
  personalcareaide: { tier: 2, edu: 1, growth: true, twin: 'aide' },
  chiropractor: { tier: 1, edu: 5, growth: true },
  psychologist: { tier: 1, edu: 5, growth: true, duties: ['Assessment'] },
  audiologist: { tier: 1, edu: 5 },
  podiatrist: { tier: 2, edu: 5, growth: true },
  orthotistprosthetist: {
    tier: 2,
    edu: 4,
    growth: true,
    duties: ['Design and fitting'],
  },
  recreationaltherapist: {
    tier: 2,
    edu: 3,
    growth: true,
  },
  rehabilitationcounselor: { tier: 2, edu: 4, growth: true },
  dosimetrist: { tier: 2, growth: true, duties: ['Design dose delivery'] },
  mortician: { tier: 2, edu: 2, growth: true },
  radiationtherapist: { tier: 2, growth: true },
  psychiatrist: { tier: 2, growth: true },
  socialworker: { tier: 1, growth: true },
  occupationaltherapyassistant: { tier: 2, growth: true, twin: 'ota' },

  // Diagnostic Services
  phlebotomist: { tier: 1, edu: 1, growth: true, duties: ['Collection'] },
  radiologictechnician: {
    tier: 1,
    edu: 2,
    growth: true,
    duties: ['Positioning and exposure'],
  },
  magneticresonancemrtechnologist: {
    tier: 1,
    edu: 2,
    duties: ['Image acquisition'],
  },
  diagnosticmedicalsonographer: {
    tier: 1,
    duties: ['Ultrasound examination and image acquisition'],
    twin: 'sono',
  },
  medicallaboratoryscientist: { tier: 1, edu: 3, twin: 'lab' },
  medicallaboratorytechnician: { tier: 1, edu: 2, twin: 'lab' },
  nuclearmedicinetechnologist: { tier: 1 },
  exercisephysiologist: { tier: 1, edu: 3, growth: true },
  optometrist: { tier: 1, edu: 5, duties: ['Examination'] },
  ophthalmicdispensingoptician: {
    tier: 2,
    duties: ['Selection and measurement'],
  },
  cardiovasculartechnologist: { tier: 2 },
  computertomographycttechnologist: {
    tier: 2,
    growth: true,
    twin: 'radiography',
  },
  mammographer: { tier: 2, twin: 'radiography' },

  // Health Informatics
  medicalrecordstechnician: {
    tier: 1,
    growth: true,
    duties: ['Record quality'],
    twin: 'records',
  },
  healthinformationtechnician: { tier: 2, growth: true, twin: 'records' },
  clinicalcoder: { tier: 2, twin: 'records' },
  cancerregistrar: {
    tier: 1,
    growth: true,
    duties: ['Quality review'],
    twin: 'registrar',
  },
  medicaltranscriptionist: { tier: 1, duties: ['Speech-recognition editing'] },
  medicalinformationtechnologist: {
    tier: 2,
    growth: true,
    duties: ['Implementation and improvement'],
    twin: 'registrar',
  },
  healtheducator: { tier: 1, edu: 3, duties: ['Program design and delivery'] },
  medicallibrarian: { tier: 1, edu: 4, duties: ['Searching and guidance'] },
  epidemiologist: { tier: 1, edu: 4, growth: true },
  healthinformationadministrator: {
    tier: 1,
    edu: 3,
    growth: true,
    twin: 'hsm',
  },
  admittingclerk: { tier: 1, edu: 1 },
  informationsecurityofficer: { tier: 2 },
  projectmanager: { tier: 2 },
  unitcoordinator: { tier: 2 },
  medicalillustrator: { tier: 2 },

  // Support Services
  communityhealthworker: {
    tier: 1,
    edu: 1,
    growth: true,
    duties: ['Navigation and follow-up'],
  },
  centralserviceorsterileprocessingtechnician: {
    tier: 1,
    duties: ['Inspection and equipment care'],
  },
  substanceabusecounselor: { tier: 1, edu: 3, growth: true, twin: 'counselor' },
  behavioraldisordercounselor: {
    tier: 2,
    edu: 3,
    growth: true,
    twin: 'counselor',
  },
  facilitiesmanager: { tier: 1, edu: 3, growth: true },
  dietarymanager: { tier: 1, growth: true },
  industrialhygienist: { tier: 1, edu: 3, growth: true },
  interpreter: { tier: 1, growth: true },
  maintenanceengineer: { tier: 2, growth: true },
  healthcareeconomist: { tier: 2, edu: 4 },
  materialsmanager: { tier: 2 },

  // Biotechnology Research and Development
  biochemist: {
    tier: 1,
    duties: ['Investigate molecules and reactions'],
    twin: 'biochem',
  },
  bioinformaticsscientist: {
    tier: 1,
    duties: ['Develop and test tools'],
    twin: 'biosci',
  },
  biostatistician: { tier: 1, edu: 4, duties: ['Design studies'] },
  geneticist: {
    tier: 1,
    twin: 'biosci',
  },
  microbiologist: { tier: 1, edu: 3, growth: true },
  researchscientist: { tier: 1, edu: 5, twin: 'medsci' },
  biomedicalchemist: { tier: 1, edu: 3, twin: 'chem' },
  regulatoryaffairsspecialist: { tier: 1, edu: 3 },
  pharmaceuticalsalesrepresentative: { tier: 1, edu: 3 },
  biotechnicianassistant: { tier: 2, twin: 'biotech' },
  qualitycontroltechnician: { tier: 2 },
  medicaleditorwriter: { tier: 2 },
  pharmacologist: { tier: 2, twin: 'medsci' },
  cellbiologist: { tier: 2, twin: 'biochem' },
};

// Profiles the Explorer lists under two different pathways or with text that
// duplicates another pathway's profile. Pathway missions never use them.
export const PATHWAY_EXCLUDE = [
  'dietitiannutritionist',
  'nutritionistdietitian',
  'occupationaltherapyassistant',
  'occupationaltherapistassistant',
];
