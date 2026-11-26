import {
  User,
  Patient,
  Doctor,
  Appointment,
  Medicine,
  Bill,
  MedicalRecord,
  Bed,
  Department,
  AuditLog,
  DischargeSummary,
  ShiftHandoverReport,
  OnlineConsultation,
  UserRole
} from '../types';

const BASE_URL = '/api/v1';

// In-memory session token (never stored in localStorage/sessionStorage)
let inMemoryAuthToken: string | null = null;

export function setAuthToken(token: string | null) {
  inMemoryAuthToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryAuthToken;
}

async function fetchJson<T>(url: string, options?: RequestInit): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...(options?.headers as Record<string, string> | undefined)
  };
  if (inMemoryAuthToken && !headers.Authorization) {
    headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }

  const res = await fetch(url, {
    credentials: 'same-origin',
    ...options,
    headers
  });

  if (!res.ok) {
    let errorMsg = `API Error ${res.status}: ${res.statusText}`;
    try {
      const data = await res.json();
      if (data.error) errorMsg = data.error;
    } catch {}
    throw new Error(errorMsg);
  }

  return res.json();
}

export const api = {
  // Auth (distinct ID + password per role)
  login: async (identifier: string, password: string, role?: UserRole) => {
    const res = await fetchJson<{ token: string; user: User }>(`${BASE_URL}/auth/login`, {
      method: 'POST',
      body: JSON.stringify({ username: identifier, email: identifier, password, role })
    });
    if (res.token) {
      setAuthToken(res.token);
    }
    return res;
  },

  logout: async () => {
    setAuthToken(null);
    return fetchJson<{ success: boolean }>(`${BASE_URL}/auth/logout`, {
      method: 'POST'
    }).catch(() => ({ success: true }));
  },

  getCurrentProfile: () => fetchJson<{ user: User }>(`${BASE_URL}/auth/me`),

  getUserProfile: (id: string) =>
    fetchJson<{ user: User }>(`${BASE_URL}/users/${encodeURIComponent(id)}/profile`),

  updateUserProfile: (
    id: string,
    data: {
      name: string;
      email: string;
      phone?: string;
      department?: string;
      specialty?: string;
      bio?: string;
      avatar?: string;
      avatarDataUrl?: string;
      removeAvatar?: boolean;
    }
  ) =>
    fetchJson<{ success: boolean; user: User }>(`${BASE_URL}/users/${encodeURIComponent(id)}/profile`, {
      method: 'PUT',
      body: JSON.stringify(data)
    }),

  // Overview / Reports
  getReportsOverview: () => fetchJson<any>(`${BASE_URL}/reports/overview`),

  // Patients
  getPatients: (search?: string, status?: string, doctorId?: string) => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (status) params.append('status', status);
    if (doctorId) params.append('doctorId', doctorId);
    return fetchJson<{ patients: Patient[]; total: number }>(`${BASE_URL}/patients?${params}`);
  },
  getPatientById: (id: string) => fetchJson<{ patient: Patient }>(`${BASE_URL}/patients/${id}`),
  createPatient: (patient: Partial<Patient>) =>
    fetchJson<{ patient: Patient }>(`${BASE_URL}/patients`, {
      method: 'POST',
      body: JSON.stringify(patient)
    }),
  updatePatient: (id: string, updates: Partial<Patient>) =>
    fetchJson<{ patient: Patient }>(`${BASE_URL}/patients/${id}`, {
      method: 'PUT',
      body: JSON.stringify(updates)
    }),
  deletePatient: (id: string) =>
    fetchJson<{ message: string; patient: Patient }>(`${BASE_URL}/patients/${id}`, {
      method: 'DELETE'
    }),

  // Doctors
  getDoctors: () => fetchJson<{ doctors: Doctor[] }>(`${BASE_URL}/doctors`),
  createDoctor: (doc: Partial<Doctor>) =>
    fetchJson<{ doctor: Doctor }>(`${BASE_URL}/doctors`, {
      method: 'POST',
      body: JSON.stringify(doc)
    }),

  // Departments
  getDepartments: () => fetchJson<{ departments: Department[] }>(`${BASE_URL}/departments`),

  // Appointments
  getAppointments: (doctorId?: string, date?: string, status?: string) => {
    const params = new URLSearchParams();
    if (doctorId) params.append('doctorId', doctorId);
    if (date) params.append('date', date);
    if (status) params.append('status', status);
    return fetchJson<{ appointments: Appointment[]; total: number }>(`${BASE_URL}/appointments?${params}`);
  },
  createAppointment: (data: {
    patientId: string;
    patientName?: string;
    doctorId: string;
    doctorName?: string;
    department?: string;
    date: string;
    timeSlot: string;
    reason?: string;
    notes?: string;
    bookingSource?: 'real-doctor-site' | 'hospital-internal';
  }) =>
    fetchJson<{ appointment: Appointment }>(`${BASE_URL}/appointments`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  updateAppointmentStatus: (id: string, status: string, notes?: string) =>
    fetchJson<{ appointment: Appointment }>(`${BASE_URL}/appointments/${id}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status, notes })
    }),
  deleteAppointment: (id: string) =>
    fetchJson<{ success: boolean; deletedId: string }>(`${BASE_URL}/appointments/${encodeURIComponent(id)}`, {
      method: 'DELETE'
    }),

  // Pharmacy
  getPharmacy: () => fetchJson<{ medicines: Medicine[]; totalItems: number; lowStockCount: number }>(`${BASE_URL}/pharmacy`),
  createMedicine: (data: Partial<Medicine>) =>
    fetchJson<{ medicine: Medicine }>(`${BASE_URL}/pharmacy`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  dispenseMedicine: (medicineId: string, quantity: number, patientId?: string) =>
    fetchJson<{ success: boolean; medicine: Medicine; remainingStock: number }>(`${BASE_URL}/pharmacy/dispense`, {
      method: 'POST',
      body: JSON.stringify({ medicineId, quantity, patientId })
    }),

  // Billing
  getBilling: () => fetchJson<{ bills: Bill[]; totalRevenue: number; pendingTotal: number }>(`${BASE_URL}/billing`),
  createBill: (bill: Partial<Bill>) =>
    fetchJson<{ bill: Bill }>(`${BASE_URL}/billing`, {
      method: 'POST',
      body: JSON.stringify(bill)
    }),
  payBill: (id: string, paymentMethod: string) =>
    fetchJson<{ bill: Bill }>(`${BASE_URL}/billing/${id}/pay`, {
      method: 'PUT',
      body: JSON.stringify({ paymentMethod })
    }),

  // Medical Records & Discharge Summary
  getMedicalRecords: (patientId?: string) => {
    const q = patientId ? `?patientId=${patientId}` : '';
    return fetchJson<{ records: MedicalRecord[] }>(`${BASE_URL}/medical-records${q}`);
  },
  createMedicalRecord: (rec: Partial<MedicalRecord>) =>
    fetchJson<{ record: MedicalRecord }>(`${BASE_URL}/medical-records`, {
      method: 'POST',
      body: JSON.stringify(rec)
    }),
  generateDischargeSummary: (data: { patientId: string; recordId?: string; customNotes?: string }) =>
    fetchJson<{ dischargeSummary: DischargeSummary }>(`${BASE_URL}/medical-records/generate-discharge-summary`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),
  saveDischargeSummary: (summary: Partial<DischargeSummary>) =>
    fetchJson<{ success: boolean; dischargeSummary: DischargeSummary }>(`${BASE_URL}/medical-records/save-discharge-summary`, {
      method: 'POST',
      body: JSON.stringify(summary)
    }),
  getDischargeSummaries: (patientId?: string) => {
    const q = patientId ? `?patientId=${patientId}` : '';
    return fetchJson<{ dischargeSummaries: DischargeSummary[] }>(`${BASE_URL}/medical-records/discharge-summaries${q}`);
  },

  // Beds
  getBeds: () => fetchJson<{ beds: Bed[]; total: number; occupied: number; available: number; occupancyRate: number }>(`${BASE_URL}/beds`),

  // Audit Logs
  getAuditLogs: () => fetchJson<{ logs: AuditLog[] }>(`${BASE_URL}/audit-logs`),

  // --- 10 AI MODULES ---
  aiChat: (message: string, language?: string) =>
    fetchJson<{ reply: string; intent: string; relevantDepartment: string; suggestedAction: string | null; language: string }>(
      `${BASE_URL}/ai/chat`,
      { method: 'POST', body: JSON.stringify({ message, language }) }
    ),

  aiTriage: (vitals: { bloodPressure: string; heartRate: number; spO2: number; temperature: number; respiratoryRate: number; symptoms: string; age: number }) =>
    fetchJson<{ urgencyLevel: string; urgencyScore: number; color: string; factors: string[]; requiresImmediatePhysician: boolean; vitalsSummary: any; recommendedZone: string; clinicalDisclaimer: string }>(
      `${BASE_URL}/ai/triage`,
      { method: 'POST', body: JSON.stringify(vitals) }
    ),

  aiScribe: (transcript: string, patientName?: string, chiefComplaint?: string) =>
    fetchJson<{ soapNotes: { subjective: string; objective: string; assessment: string; plan: string }; status: string; noteDisclaimer: string }>(
      `${BASE_URL}/ai/scribe`,
      { method: 'POST', body: JSON.stringify({ transcript, patientName, chiefComplaint }) }
    ),

  aiCoding: (text: string) =>
    fetchJson<{ matches: { icd: { code: string; description: string; category: string }; cpt: { code: string; description: string; fee: number }; confidence: number; rationale: string }[] }>(
      `${BASE_URL}/ai/coding`,
      { method: 'POST', body: JSON.stringify({ text }) }
    ),

  aiDrugSafety: (medications: string[], patientAllergies: string[], egfr?: number) =>
    fetchJson<{ passed: boolean; warningsCount: number; criticalCount: number; warnings: any[]; verifiedKnowledgeBase: string }>(
      `${BASE_URL}/ai/drug-safety`,
      { method: 'POST', body: JSON.stringify({ medications, patientAllergies, egfr }) }
    ),

  aiImaging: (modality?: string, patientId?: string, view?: string) =>
    fetchJson<{ modality: string; view: string; status: string; findings: any[]; heatmapAvailable: boolean; radiologistReviewStatus: string; disclaimer: string }>(
      `${BASE_URL}/ai/imaging`,
      { method: 'POST', body: JSON.stringify({ modality, patientId, view }) }
    ),

  aiBedPrediction: (data: { diagnosis?: string; age?: number; admissionAcuity?: string; comorbidityCount?: number }) =>
    fetchJson<{ estimatedLosDays: number; confidenceInterval: number[]; wardForecast: any; modelType: string; disclaimer: string }>(
      `${BASE_URL}/ai/bed-prediction`,
      { method: 'POST', body: JSON.stringify(data) }
    ),

  aiNoShow: (data: { priorNoShows?: number; priorCompleted?: number; leadTimeDays?: number; dayOfWeek?: string; timeSlot?: string; distanceMiles?: number }) =>
    fetchJson<{ noShowProbability: number; riskTier: string; contributingFactors: any[]; suggestedInterventions: string[]; operationalSafetyRule: string }>(
      `${BASE_URL}/ai/no-show`,
      { method: 'POST', body: JSON.stringify(data) }
    ),

  aiMonitoring: (data: { respiratoryRate?: number; spO2?: number; temperature?: number; systolicBp?: number; heartRate?: number; consciousness?: string; onOxygen?: boolean }) =>
    fetchJson<{ totalScore: number; clinicalRisk: string; responseProtocol: string; scoreBreakdown: any[]; sepsisScreeningTrigger: string; disclaimer: string }>(
      `${BASE_URL}/ai/monitoring`,
      { method: 'POST', body: JSON.stringify(data) }
    ),

  aiReadmission: (data: { lengthOfStayDays?: number; acuteAdmission?: boolean; comorbidityScore?: number; edVisitsPast6Months?: number; patientAge?: number }) =>
    fetchJson<{ laceScore: number; maxScore: number; readmissionProbability: number; riskCategory: string; breakdown: any; transitionOfCarePlan: string[]; disclaimer: string }>(
      `${BASE_URL}/ai/readmission`,
      { method: 'POST', body: JSON.stringify(data) }
    ),

  aiLabAnalyzer: (data: { panelType?: string; testResults?: any[]; patientId?: string }) =>
    fetchJson<{
      panelType: string;
      analyzedTests: any[];
      abnormalCount: number;
      criticalCount: number;
      urgencyTier: string;
      computedBiomarkers: any;
      differentialDiagnoses: any[];
      actionableDirectives: string[];
      verifiedAt: string;
      regulatoryDisclaimer: string;
    }>(`${BASE_URL}/ai/lab-analyzer`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  aiClinicalTrials: (data: { diagnosis?: string; patientAge?: number; ejectionFraction?: number; eGFR?: number; biomarkers?: string[]; priorTreatments?: string[] }) =>
    fetchJson<{
      patientProfileSummary: any;
      gdmtScore: number;
      gdmtStatus: string;
      matchedGuidelines: any[];
      matchedTrials: any[];
      totalMatchedTrials: number;
      clinicalRecommendation: string;
      disclaimer: string;
    }>(`${BASE_URL}/ai/clinical-trials`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  aiTranslateDischarge: (data: { text?: string; targetLanguage: string; summaryId?: string }) =>
    fetchJson<{
      summaryId: string;
      targetLanguage: string;
      translatedContent: {
        title: string;
        patientGreeting: string;
        medicationsSection: string;
        emergencySection: string;
        followupSection: string;
        plainLanguageSummary: string;
      };
      translationEngine: string;
      timestamp: string;
    }>(`${BASE_URL}/ai/translate-discharge`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  // AI Shift Handover
  generateShiftHandover: (data: {
    shiftType?: string;
    department?: string;
    outgoingDoctor?: string;
    incomingDoctor?: string;
    priorityFilter?: string;
    additionalNotes?: string;
  }) =>
    fetchJson<{ report: ShiftHandoverReport }>(`${BASE_URL}/ai/shift-handover`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  getLatestShiftHandover: () =>
    fetchJson<{ report: ShiftHandoverReport | null }>(`${BASE_URL}/ai/shift-handover/latest`),

  acknowledgeShiftHandover: (reportId: string, incomingDoctorName: string) =>
    fetchJson<{ success: boolean; report: ShiftHandoverReport }>(`${BASE_URL}/ai/shift-handover/acknowledge`, {
      method: 'POST',
      body: JSON.stringify({ reportId, incomingDoctorName })
    }),

  // Datasets & File Vault (Persisted in SQLite + uploads/)
  getDatasetsInfo: () =>
    fetchJson<{ files: any[]; total: number }>(`${BASE_URL}/datasets/info`),

  uploadDatasetFile: (data: {
    name: string;
    size: string;
    type: string;
    recordCount?: number;
    description?: string;
    textContent?: string;
    contentBase64?: string;
    uploadedBy?: string;
  }) =>
    fetchJson<{ success: boolean; file: any }>(`${BASE_URL}/datasets/upload`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  deleteDatasetFile: (id: string) =>
    fetchJson<{ success: boolean; deletedId: string }>(`${BASE_URL}/datasets/${id}`, {
      method: 'DELETE'
    }),

  // SQLite Database Diagnostics & Export
  getDatabaseStats: () =>
    fetchJson<{
      engine: string;
      dbFile: string;
      fileSizeBytes: number;
      journalMode: string;
      foreignKeys: boolean;
      tables: { table: string; label: string; count: number }[];
      totalRecords: number;
    }>(`${BASE_URL}/database/stats`),

  exportDatabaseSnapshot: () =>
    fetchJson<any>(`${BASE_URL}/database/export`),

  getPatientsCsvDataset: () =>
    fetchJson<{
      totalRows: number;
      columns: string[];
      avgSatisfaction: number;
      serviceDistribution: Record<string, number>;
      ageDistribution: Record<string, number>;
      sampleRecords: any[];
      allRecords: any[];
    }>(`${BASE_URL}/datasets/patients-csv`),

  batchImportPatients: (patients: any[]) =>
    fetchJson<{
      success: boolean;
      importedCount: number;
      totalPatientsNow: number;
      message: string;
    }>(`${BASE_URL}/patients/batch-import`, {
      method: 'POST',
      body: JSON.stringify({ patients })
    }),

  // Location & Google Earth Pins (SQLite saved_locations)
  getLocationConfig: () =>
    fetchJson<{ configured: boolean; apiKey: string }>(`${BASE_URL}/location/config`),

  detectNetworkLocation: () =>
    fetchJson<{
      lat: number;
      lng: number;
      label: string;
      address: string;
      city?: string;
      region?: string;
      country?: string;
      accuracyMeters: number;
      source: 'network-ip';
    }>(`${BASE_URL}/location/ip-detect`),

  reverseGeocodeLocation: (lat: number, lng: number) =>
    fetchJson<{ label: string; address: string; lat: number; lng: number }>(
      `${BASE_URL}/location/reverse?lat=${encodeURIComponent(String(lat))}&lng=${encodeURIComponent(String(lng))}`
    ),

  searchPlacesByText: (query: string) =>
    fetchJson<{ results: Array<{ label: string; address: string; lat: number; lng: number }> }>(
      `${BASE_URL}/location/search?q=${encodeURIComponent(query)}`
    ),

  getSavedLocations: () =>
    fetchJson<{ locations: import('../types').SavedLocation[] }>(`${BASE_URL}/locations`),

  createSavedLocation: (data: {
    name: string;
    category: import('../types').LocationCategory;
    address?: string;
    lat: number;
    lng: number;
    altitude?: number;
    heading?: number;
    tilt?: number;
    range?: number;
    placeId?: string;
    notes?: string;
    createdBy?: string;
  }) =>
    fetchJson<{ success: boolean; location: import('../types').SavedLocation }>(`${BASE_URL}/locations`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  deleteSavedLocation: (id: string) =>
    fetchJson<{ success: boolean; deletedId: string }>(`${BASE_URL}/locations/${id}`, {
      method: 'DELETE'
    }),

  // Practo-Style Online Doctor Consultations (SQLite persisted)
  getOnlineConsultations: () =>
    fetchJson<{ consultations: OnlineConsultation[] }>(`${BASE_URL}/consultations`),

  createOnlineConsultation: (data: {
    patientName: string;
    patientAge: number;
    patientGender: 'Male' | 'Female' | 'Other';
    patientId?: string;
    doctorId: string;
    doctorName: string;
    specialty: string;
    qualification: string;
    mode: 'Video Call' | 'Live Chat';
    slot: string;
    issueSummary: string;
    consultationFee: number;
  }) =>
    fetchJson<{ success: boolean; consultation: OnlineConsultation }>(`${BASE_URL}/consultations`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  sendConsultationMessage: (id: string, data: { text: string; sender?: 'patient' | 'doctor'; senderName?: string }) =>
    fetchJson<{ success: boolean; consultation: OnlineConsultation }>(`${BASE_URL}/consultations/${id}/messages`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  updateOnlineConsultation: (id: string, data: Partial<OnlineConsultation>) =>
    fetchJson<{ success: boolean; consultation: OnlineConsultation }>(`${BASE_URL}/consultations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data)
    }),

  // Server-Side Gemini AI (Multi-turn Chat, Audio Transcription, Maps & Search Grounding)
  geminiChat: (data: {
    message: string;
    history?: Array<{ role: 'user' | 'model'; text: string }>;
    mode?: GeminiChatMode;
    userRole?: UserRole;
    userName?: string;
    location?: { lat: number; lng: number; label?: string } | null;
  }) =>
    fetchJson<{
      reply: string;
      model: string;
      mode: GeminiChatMode;
      grounding: GroundingSources;
    }>(`${BASE_URL}/gemini/chat`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  geminiTranscribeAudio: (data: {
    audioBase64: string;
    mimeType: string;
    contextHint?: string;
  }) =>
    fetchJson<{ transcript: string; model: string }>(`${BASE_URL}/gemini/transcribe`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  geminiMapsInsights: (data: {
    patientName?: string;
    age?: number;
    gender?: string;
    issue: string;
    recommendedSpecialty?: string;
    lat: number;
    lng: number;
    locationLabel?: string;
    radiusKm?: number;
  }) =>
    fetchJson<{
      summary: string;
      model: string;
      grounding: GroundingSources;
    }>(`${BASE_URL}/gemini/maps-insights`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  geminiSearchClinical: (data: { query: string; patientContext?: string }) =>
    fetchJson<{
      summary: string;
      model: string;
      grounding: GroundingSources;
    }>(`${BASE_URL}/gemini/search-clinical`, {
      method: 'POST',
      body: JSON.stringify(data)
    }),

  consultAiDoctorAgent: (data: {
    patientStatement: string;
    age?: number;
    gender?: string;
    history?: Array<{ patientStatement: string; conditionTitle: string }>;
  }) =>
    fetchJson<{
      success: boolean;
      assessment: import('../utils/aiDoctorAgentLogic').AiDoctorAssessment;
    }>(`${BASE_URL}/ai-doctor-agent`, {
      method: 'POST',
      body: JSON.stringify(data)
    })
};

export type GeminiChatMode = 'general' | 'fast' | 'search' | 'maps';

export interface GroundingSources {
  webSources: Array<{ title: string; uri: string }>;
  mapsSources: Array<{
    title: string;
    uri: string;
    placeId?: string;
    reviewSnippets: Array<{ text: string; uri?: string }>;
  }>;
  searchQueries: string[];
}



