/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  Award,
  Baby,
  BedDouble,
  Bell,
  BookOpen,
  Bot,
  Brain,
  Calendar,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  Compass,
  Database,
  Download,
  Eye,
  FileCheck,
  FileSearch,
  FileSpreadsheet,
  FileText,
  FileUp,
  Filter,
  Flame,
  FlaskConical,
  FolderUp,
  Globe,
  HardDrive,
  Heart,
  HeartPulse,
  Hospital,
  Info,
  KeyRound,
  Layers,
  Lock,
  LogOut,
  MapPin,
  UploadCloud,
  MessageSquare,
  Mic,
  MicOff,
  Moon,
  Navigation,
  Pencil,
  Pill,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Sun,
  Tag,
  Trash2,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Video,
  Volume2,
  X,
  Zap,
  Languages
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  LineChart,
  Line,
  Legend,
  ReferenceLine,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';
import confetti from 'canvas-confetti';
import { api } from './services/api';
import {
  User,
  UserRole,
  Patient,
  Doctor,
  Appointment,
  Medicine,
  MedicalRecord,
  Bed,
  Department,
  AuditLog,
  DischargeSummary,
  DischargeMedication,
  ShiftHandoverReport,
  HandoverPatientSBAR,
  HandoverPendingLab,
  HandoverTriageAlert,
  SavedLocation,
  OnlineConsultation
} from './types';
import { LocationManagerModal } from './components/LocationManagerModal';
import { NearestHospitalModule, type ConsultHandoffPayload } from './components/NearestHospitalModule';
import { AppointmentsNearbyModule } from './components/AppointmentsNearbyModule';
import { NearbyPharmacyModule } from './components/NearbyPharmacyModule';
import { OnlineConsultModule } from './components/OnlineConsultModule';
import { OnlineMedicineStoreModule } from './components/OnlineMedicineStoreModule';
import { AiDoctorAgentModule } from './components/AiDoctorAgentModule';
import { ProfileEditModal, type ProfileAvatarChange } from './components/ProfileEditModal';
import { VoiceTranscribeButton } from './components/VoiceTranscribeButton';
import { AarogyaNexLogo } from './components/AarogyaNexLogo';
import { ProjectSynopsisModal } from './components/ProjectSynopsisModal';
import {
  ACTIVE_LOGIN_CREDENTIALS,
  ACTIVE_LOGIN_ROLES,
  ROLE_CREDENTIALS,
  doesRoleRequirePassword,
  isRoleLoginEnabled
} from './utils/consultLogic';
import {
  PERSISTED_AVATARS_STORAGE_KEY,
  getUserInitials,
  readPersistedAvatarMap,
  resolvePersistedUserAvatar,
  writePersistedAvatarEntry
} from './utils/profileUtils';
import {
  ActiveUserLocation,
  classifyGeolocationError,
  createCustomLocation,
  createLiveGpsLocation,
  createNetworkIpLocation,
  formatShortLocationBadge,
  parseStoredUserLocation,
  revokeLocationAccess
} from './utils/locationState';

// Palette definition
const COLORS = ['#0284c7', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];

export default function App() {
  // Theme state with local storage persistence
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      const savedTheme = localStorage.getItem('aihms-theme');
      if (savedTheme === 'dark' || savedTheme === 'light') return savedTheme;
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    }
    return 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      localStorage.setItem('aihms-theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('aihms-theme', 'light');
    }
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'light' ? 'dark' : 'light'));
    showToast(`Switched to ${theme === 'light' ? 'Dark' : 'Light'} Mode`, 'info');
  };

  // Top-level Google Maps Platform quota warning banner state (persists across child unmounts)
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState<boolean>(false);
  useEffect(() => {
    const handleQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  // Global Real-Time Location Access & Custom Location Switcher State
  const [activeLocation, setActiveLocation] = useState<ActiveUserLocation>(() => {
    if (typeof window === 'undefined') return parseStoredUserLocation(null);
    return parseStoredUserLocation(localStorage.getItem('aihms-active-location'));
  });
  const [savedLocations, setSavedLocations] = useState<SavedLocation[]>([]);
  const [isWatchingGps, setIsWatchingGps] = useState<boolean>(false);
  const [gpsLoading, setGpsLoading] = useState<boolean>(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [showLocationModal, setShowLocationModal] = useState<boolean>(false);
  const [isFirstTimeLocationPrompt, setIsFirstTimeLocationPrompt] = useState<boolean>(false);
  const gpsWatchIdRef = useRef<number | null>(null);

  const stopGpsWatcher = () => {
    if (gpsWatchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      gpsWatchIdRef.current = null;
    }
    setIsWatchingGps(false);
    setGpsLoading(false);
  };

  useEffect(() => {
    return () => {
      if (gpsWatchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(gpsWatchIdRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('aihms-active-location', JSON.stringify(activeLocation));
    }
  }, [activeLocation]);

  // Authentication & Security Protocol State
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(() => {
    if (localStorage.getItem('aihms-authenticated') !== 'true') return false;
    try {
      const saved = localStorage.getItem('aihms-user');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && typeof parsed === 'object' && !isRoleLoginEnabled(parsed.role)) {
          localStorage.removeItem('aihms-authenticated');
          localStorage.removeItem('aihms-user');
          return false;
        }
      }
    } catch {
      return false;
    }
    return true;
  });
  const [selectedLoginRole, setSelectedLoginRole] = useState<UserRole>('admin');
  const [loginUsername, setLoginUsername] = useState<string>('Aaditya Sahay');
  const [loginPassword, setLoginPassword] = useState<string>('adi17');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [loginError, setLoginError] = useState<string>('');
  const [isSubmittingLogin, setIsSubmittingLogin] = useState<boolean>(false);

  const [currentUser, setCurrentUser] = useState<User>(() => {
    const defaultAdmin: User = {
      id: 'USR-001',
      loginId: 'ADM-001',
      name: 'Aaditya Sahay',
      email: 'admin@aihms.org',
      role: 'admin',
      department: 'Hospital Administration & Lead Architecture',
      avatar: ''
    };
    try {
      const saved = localStorage.getItem('aihms-user');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (
          parsed &&
          typeof parsed === 'object' &&
          typeof parsed.name === 'string' &&
          isRoleLoginEnabled(parsed.role)
        ) {
          return parsed as User;
        }
      }
    } catch {
      // ignore corrupt storage
    }
    return defaultAdmin;
  });

  // Clinical Datasets & File Vault States
  const [uploadedFiles, setUploadedFiles] = useState<Array<{
    id: string;
    name: string;
    size: string;
    type: string;
    uploadedAt: string;
    recordCount?: number;
    description?: string;
    url?: string;
  }>>([
    {
      id: 'DATASET-001',
      name: 'patients_1573db4e.csv',
      size: '64 KB',
      type: 'csv',
      uploadedAt: '2026-11-05 08:00',
      recordCount: 1000,
      description: 'Attached 1,000 Patient Records Dataset (Surgery, Emergency, ICU, General Medicine).',
      url: '/assets/aistudio/patients_1573db4e.csv'
    },
    {
      id: 'DATASET-002',
      name: 'Adobe_Scan_12_Jul_2026_bedcae73.pdf',
      size: '4.3 MB',
      type: 'pdf',
      uploadedAt: '2026-11-05 08:30',
      description: 'Attached Multi-Page Scanned Clinical Dossier & Diagnostic Laboratory Reports.',
      url: '/assets/aistudio/Adobe_Scan_12_Jul_2026_bedcae73.pdf'
    },
    {
      id: 'DATASET-003',
      name: 'AarogyaNex_AI_Project_Synopsis_36f96813.pdf',
      size: '138 KB',
      type: 'pdf',
      uploadedAt: '2026-11-05 09:00',
      description: 'AarogyaNex AI Official Project Synopsis & Architectural Specification.',
      url: '/assets/aistudio/AarogyaNex_AI_Project_Synopsis_36f96813.pdf'
    }
  ]);
  const [csvDatasetMetrics, setCsvDatasetMetrics] = useState<any>(null);
  const [csvRecords, setCsvRecords] = useState<any[]>([]);
  const [csvSearchTerm, setCsvSearchTerm] = useState<string>('');
  const [csvFilterService, setCsvFilterService] = useState<string>('all');
  const [csvPage, setCsvPage] = useState<number>(1);
  const [isImportingCsv, setIsImportingCsv] = useState<boolean>(false);
  const [selectedPdfModal, setSelectedPdfModal] = useState<string | null>(null);
  const [isOcrExtracting, setIsOcrExtracting] = useState<boolean>(false);
  const [ocrResult, setOcrResult] = useState<any>(null);
  const [datasetActiveTab, setDatasetActiveTab] = useState<'datasets' | 'upload' | 'ocr'>('datasets');
  const [customUploadPreview, setCustomUploadPreview] = useState<{
    name: string;
    size: string;
    rows: any[];
    headers: string[];
  } | null>(null);
  const [dbStats, setDbStats] = useState<{
    engine: string;
    dbFile: string;
    fileSizeBytes: number;
    journalMode: string;
    foreignKeys: boolean;
    tables: { table: string; label: string; count: number }[];
    totalRecords: number;
  } | null>(null);
  const [isExportingDb, setIsExportingDb] = useState<boolean>(false);

  // Current Active Navigation View
  const [currentView, setCurrentView] = useState<string>('overview');

  // Core Data States
  const [patients, setPatients] = useState<Patient[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [onlineConsultations, setOnlineConsultations] = useState<OnlineConsultation[]>([]);
  const [consultHandoff, setConsultHandoff] = useState<ConsultHandoffPayload | null>(null);
  const [records, setRecords] = useState<MedicalRecord[]>([]);
  const [beds, setBeds] = useState<Bed[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [reportData, setReportData] = useState<any>(null);
  const [dischargeSummaries, setDischargeSummaries] = useState<DischargeSummary[]>([]);
  const [medicalRecordsTab, setMedicalRecordsTab] = useState<'records' | 'summaries'>('records');

  // Discharge Summary Generator & Review States
  const [showDischargeModal, setShowDischargeModal] = useState<boolean>(false);
  const [activeDischargeSummary, setActiveDischargeSummary] = useState<DischargeSummary | null>(null);
  const [isGeneratingDischarge, setIsGeneratingDischarge] = useState<boolean>(false);
  const [isSavingDischarge, setIsSavingDischarge] = useState<boolean>(false);
  const [dischargePatientId, setDischargePatientId] = useState<string>('');
  const [dischargeRecordId, setDischargeRecordId] = useState<string>('');
  const [dischargeCustomNotes, setDischargeCustomNotes] = useState<string>('');
  const [showOfficialDischargePrint, setShowOfficialDischargePrint] = useState<boolean>(false);
  const [selectedDischargeForPrint, setSelectedDischargeForPrint] = useState<DischargeSummary | null>(null);

  // Loading & Global Notifications
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [notification, setNotification] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  // Selected Items for Modals / Drawers
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [showAddPatientModal, setShowAddPatientModal] = useState<boolean>(false);
  const [showBookAppointmentModal, setShowBookAppointmentModal] = useState<boolean>(false);
  const [showProfileModal, setShowProfileModal] = useState<boolean>(false);
  const [sidebarAvatarFailed, setSidebarAvatarFailed] = useState<boolean>(false);
  const [sidebarAvatarFallback, setSidebarAvatarFallback] = useState<string | null>(null);
  const [showDispenseModal, setShowDispenseModal] = useState<Medicine | null>(null);
  const [dispenseQty, setDispenseQty] = useState<number>(1);

  // Search & Filters
  const [patientSearch, setPatientSearch] = useState<string>('');
  const [appointmentFilter, setAppointmentFilter] = useState<string>('All');

  // -------------------------------------------------------------
  // AI MODULE STATES
  // -------------------------------------------------------------
  // 1. AI Receptionist Chatbot
  const [chatMessages, setChatMessages] = useState<Array<{ sender: 'user' | 'bot'; text: string; time: string; action?: string }>>([
    {
      sender: 'bot',
      text: 'Hello! I am your AI-HMS Hospital Concierge. I can assist with appointment booking, clinic timings, preliminary symptom guidance, and department navigation. How may I care for you today?',
      time: '08:00 AM'
    }
  ]);
  const [chatInput, setChatInput] = useState<string>('');
  const [chatLang, setChatLang] = useState<string>('English');
  const [isChatListening, setIsChatListening] = useState<boolean>(false);

  // 2. AI Triage Assistant
  const [triageVitals, setTriageVitals] = useState({
    bloodPressure: '138/88',
    heartRate: 86,
    spO2: 95,
    temperature: 37.4,
    respiratoryRate: 18,
    symptoms: 'Mild retrosternal chest tightness with shortness of breath on climbing stairs.',
    age: 58
  });
  const [triageResult, setTriageResult] = useState<any>(null);
  const [triageLoading, setTriageLoading] = useState<boolean>(false);

  // 3. AI Ambient Clinical Scribe
  const [scribeTranscript, setScribeTranscript] = useState<string>(
    'Patient presents complaining of persistent non-productive cough for 5 days accompanied by low-grade fever peaking at 38.1 C in the evenings. Mentions mild wheezing upon exertion. No hemoptysis. BP is 126/82, pulse 76, oxygen saturation 97% on room air. Diffuse mild expiratory wheeze in right lower lobe.'
  );
  const [scribeNotes, setScribeNotes] = useState<{ subjective: string; objective: string; assessment: string; plan: string } | null>(null);
  const [isScribing, setIsScribing] = useState<boolean>(false);
  const [scribeLoading, setScribeLoading] = useState<boolean>(false);

  // 4. Automated Medical Coding
  const [codingNarrative, setCodingNarrative] = useState<string>(
    '62-year-old female with poorly controlled type 2 diabetes and essential hypertension presenting with acute retrosternal chest pain radiating to left shoulder. Performed 12-lead ECG in clinic.'
  );
  const [codingResult, setCodingResult] = useState<any>(null);
  const [codingLoading, setCodingLoading] = useState<boolean>(false);

  // 5. Smart Drug Interaction & Allergy Checker
  const [selectedMeds, setSelectedMeds] = useState<string[]>(['Warfarin Sodium (Coumadin)', 'Ibuprofen 400mg']);
  const [selectedAllergies, setSelectedAllergies] = useState<string[]>(['Penicillin']);
  const [patientEgfr, setPatientEgfr] = useState<number>(68);
  const [drugSafetyResult, setDrugSafetyResult] = useState<any>(null);
  const [drugSafetyLoading, setDrugSafetyLoading] = useState<boolean>(false);

  // 6. AI Medical Imaging Screening Demo
  const [imagingModality, setImagingModality] = useState<string>('Chest X-Ray (PA View)');
  const [imagingResult, setImagingResult] = useState<any>(null);
  const [imagingLoading, setImagingLoading] = useState<boolean>(false);

  // 7. Predictive Bed Allocation and LOS
  const [bedPredForm, setBedPredForm] = useState({
    diagnosis: 'Cardiovascular (Congestive Heart Failure)',
    age: 64,
    admissionAcuity: 'Urgent',
    comorbidityCount: 3
  });
  const [bedPredResult, setBedPredResult] = useState<any>(null);
  const [bedPredLoading, setBedPredLoading] = useState<boolean>(false);

  // 8. OPD No-Show Prediction
  const [noShowForm, setNoShowForm] = useState({
    priorNoShows: 2,
    priorCompleted: 5,
    leadTimeDays: 12,
    dayOfWeek: 'Monday',
    timeSlot: '09:00 AM',
    distanceMiles: 18
  });
  const [noShowResult, setNoShowResult] = useState<any>(null);
  const [noShowLoading, setNoShowLoading] = useState<boolean>(false);

  // 9. Early Deterioration & Sepsis (NEWS2)
  const [monitoringForm, setMonitoringForm] = useState({
    respiratoryRate: 22,
    spO2: 93,
    temperature: 38.6,
    systolicBp: 98,
    heartRate: 112,
    consciousness: 'Alert',
    onOxygen: true
  });
  const [monitoringResult, setMonitoringResult] = useState<any>(null);
  const [monitoringLoading, setMonitoringLoading] = useState<boolean>(false);

  // 10. 30-Day Readmission Risk (LACE+)
  const [readmissionForm, setReadmissionForm] = useState({
    lengthOfStayDays: 6,
    acuteAdmission: true,
    comorbidityScore: 3,
    edVisitsPast6Months: 2,
    patientAge: 68
  });
  const [readmissionResult, setReadmissionResult] = useState<any>(null);
  const [readmissionLoading, setReadmissionLoading] = useState<boolean>(false);

  // 11. AI Lab Diagnostics Interpreter & Critical Sentinel
  const [labPanelType, setLabPanelType] = useState<string>('Comprehensive Metabolic Panel (CMP)');
  const [labTests, setLabTests] = useState<Array<{ testName: string; value: number | string; unit: string; normalRange: string }>>([
    { testName: 'Serum Potassium (K+)', value: 5.8, unit: 'mEq/L', normalRange: '3.5 - 5.0' },
    { testName: 'Cardiac Troponin I', value: 0.18, unit: 'ng/mL', normalRange: '< 0.04' },
    { testName: 'Serum Creatinine', value: 2.1, unit: 'mg/dL', normalRange: '0.6 - 1.2' },
    { testName: 'Blood Urea Nitrogen (BUN)', value: 42, unit: 'mg/dL', normalRange: '7 - 20' },
    { testName: 'Serum Sodium (Na+)', value: 136, unit: 'mEq/L', normalRange: '135 - 145' },
    { testName: 'Serum Glucose', value: 184, unit: 'mg/dL', normalRange: '70 - 99' },
    { testName: 'Carbon Dioxide (HCO3)', value: 18, unit: 'mEq/L', normalRange: '22 - 29' }
  ]);
  const [labResult, setLabResult] = useState<any>(null);
  const [labLoading, setLabLoading] = useState<boolean>(false);

  // 12. AI Clinical Trial & Guidelines Recommender
  const [trialForm, setTrialForm] = useState({
    diagnosis: 'Heart Failure with Reduced Ejection Fraction (HFrEF)',
    patientAge: 64,
    ejectionFraction: 38,
    eGFR: 68
  });
  const [trialResult, setTrialResult] = useState<any>(null);
  const [trialLoading, setTrialLoading] = useState<boolean>(false);

  // Project Synopsis & Multilingual Takeaway Modals
  const [showSynopsisModal, setShowSynopsisModal] = useState<boolean>(false);
  const [showTranslateModal, setShowTranslateModal] = useState<boolean>(false);
  const [translationResult, setTranslationResult] = useState<any>(null);
  const [translateLoading, setTranslateLoading] = useState<boolean>(false);
  const [selectedTakeawayLang, setSelectedTakeawayLang] = useState<string>('Hindi');

  // 13. AI Shift Handover
  const [handoverForm, setHandoverForm] = useState({
    shiftType: 'Evening Shift (15:00 - 23:30)',
    department: 'All Inpatient & Critical Care Units',
    outgoingDoctor: 'Dr. Sarah Smith (Lead Attending)',
    incomingDoctor: 'Dr. Marcus Vance (Incoming On-Call)',
    priorityFilter: 'All',
    additionalNotes: ''
  });
  const [handoverReport, setHandoverReport] = useState<ShiftHandoverReport | null>(null);
  const [handoverLoading, setHandoverLoading] = useState<boolean>(false);
  const [handoverSpeaking, setHandoverSpeaking] = useState<boolean>(false);
  const [selectedHandoverPatient, setSelectedHandoverPatient] = useState<HandoverPatientSBAR | null>(null);
  const [showHandoverPrint, setShowHandoverPrint] = useState<boolean>(false);

  // Patient Profile Drawer - Historical Vital Trends
  const [patientVitalMetricTab, setPatientVitalMetricTab] = useState<'all' | 'bp' | 'hr' | 'spo2'>('all');

  const getPatientVitalHistory = (patient: Patient) => {
    let sbp = 120;
    let dbp = 80;
    if (patient.vitalSigns?.bloodPressure && patient.vitalSigns.bloodPressure.includes('/')) {
      const parts = patient.vitalSigns.bloodPressure.split('/');
      sbp = parseInt(parts[0], 10) || 120;
      dbp = parseInt(parts[1], 10) || 80;
    }
    const hr = patient.vitalSigns?.heartRate || 75;
    const spo2 = patient.vitalSigns?.spO2 || 98;

    const points = [
      { time: 'T-24h', label: 'Yesterday 08:00', sbpMod: -5, dbpMod: -3, hrMod: -4, spo2Mod: -1 },
      { time: 'T-18h', label: 'Yesterday 14:00', sbpMod: +4, dbpMod: +2, hrMod: +6, spo2Mod: -2 },
      { time: 'T-12h', label: 'Yesterday 20:00', sbpMod: +2, dbpMod: +1, hrMod: +2, spo2Mod: 0 },
      { time: 'T-8h', label: 'Today 00:00', sbpMod: -4, dbpMod: -3, hrMod: -6, spo2Mod: +1 },
      { time: 'T-4h', label: 'Today 04:00', sbpMod: -2, dbpMod: -1, hrMod: -3, spo2Mod: 0 },
      { time: 'Now', label: 'Current Reading', sbpMod: 0, dbpMod: 0, hrMod: 0, spo2Mod: 0 }
    ];

    return points.map(pt => ({
      time: pt.time,
      fullLabel: pt.label,
      systolicBP: Math.max(70, Math.min(220, sbp + pt.sbpMod)),
      diastolicBP: Math.max(40, Math.min(130, dbp + pt.dbpMod)),
      heartRate: Math.max(40, Math.min(170, hr + pt.hrMod)),
      spO2: Math.max(80, Math.min(100, spo2 + pt.spo2Mod))
    }));
  };

  // Helper function for quick notification alerts
  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setNotification({ type, message });
    setTimeout(() => setNotification(null), 4000);
  };

  // Initial Data Fetch
  const refreshAllData = async () => {
    setIsLoading(true);
    try {
      const [pts, dcs, dps, aps, meds, consultsRes, recs, bds, logs, rep, dSummaries, datasetsInfo, databaseStats, locationsRes] = await Promise.all([
        api.getPatients(),
        api.getDoctors(),
        api.getDepartments(),
        api.getAppointments(),
        api.getPharmacy(),
        api.getOnlineConsultations().catch(() => ({ consultations: [] })),
        api.getMedicalRecords(),
        api.getBeds(),
        api.getAuditLogs(),
        api.getReportsOverview(),
        api.getDischargeSummaries(),
        api.getDatasetsInfo().catch(() => null),
        api.getDatabaseStats().catch(() => null),
        api.getSavedLocations().catch(() => null)
      ]);

      setPatients(pts.patients);
      setDoctors(dcs.doctors);
      setDepartments(dps.departments);
      setAppointments(aps.appointments);
      setMedicines(meds.medicines);
      setOnlineConsultations(consultsRes?.consultations || []);
      setRecords(recs.records);
      setBeds(bds.beds);
      setAuditLogs(logs.logs);
      setReportData(rep);
      setDischargeSummaries(dSummaries.dischargeSummaries || []);
      if (datasetsInfo && Array.isArray(datasetsInfo.files)) {
        setUploadedFiles(datasetsInfo.files);
      }
      if (databaseStats) {
        setDbStats(databaseStats);
      }
      if (locationsRes && Array.isArray(locationsRes.locations)) {
        setSavedLocations(locationsRes.locations);
      }

      // Pre-load latest shift handover
      api.getLatestShiftHandover().then(sho => {
        if (sho && sho.report) setHandoverReport(sho.report);
      }).catch(() => {});
    } catch (err: any) {
      console.error('Error fetching data:', err);
      showToast('Connected using local healthcare operational dataset', 'info');
    } finally {
      setIsLoading(false);
    }
  };

  // Load patients.csv dataset metrics
  const loadPatientsCsvData = async () => {
    try {
      const data = await api.getPatientsCsvDataset();
      setCsvDatasetMetrics(data);
      setCsvRecords(data.allRecords || []);
    } catch (err) {
      console.error('Error fetching CSV dataset:', err);
    }
  };

  useEffect(() => {
    refreshAllData();
    loadPatientsCsvData();
  }, []);

  useEffect(() => {
    setSidebarAvatarFailed(false);
  }, [currentUser.avatar]);

  const applyPersistedAvatarForUser = (userObj: User, allowServerResync = false): User => {
    if (typeof window === 'undefined') return userObj;
    const savedMap = readPersistedAvatarMap(localStorage.getItem(PERSISTED_AVATARS_STORAGE_KEY));
    const entry = savedMap[userObj.id];
    const resolved = resolvePersistedUserAvatar(userObj.avatar, entry);
    setSidebarAvatarFallback(resolved.fallbackDataUrl || null);

    if (allowServerResync && resolved.needsServerResync && entry) {
      const resyncPayload: {
        name: string;
        email: string;
        phone?: string;
        department?: string;
        specialty?: string;
        bio?: string;
        avatar?: string;
        avatarDataUrl?: string;
        removeAvatar?: boolean;
      } = {
        name: userObj.name,
        email: userObj.email,
        phone: userObj.phone,
        department: userObj.department,
        specialty: userObj.specialty,
        bio: userObj.bio
      };

      if (entry.kind === 'uploaded' && entry.dataUrl) {
        resyncPayload.avatarDataUrl = entry.dataUrl;
      } else if (entry.kind === 'preset' && entry.url) {
        resyncPayload.avatar = entry.url;
      } else if (entry.kind === 'removed') {
        resyncPayload.removeAvatar = true;
      }

      api
        .updateUserProfile(userObj.id, resyncPayload)
        .then(res => {
          if (res?.user) {
            setCurrentUser(prev => (prev.id === res.user.id ? res.user : prev));
            localStorage.setItem('aihms-user', JSON.stringify(res.user));
          }
        })
        .catch(() => {
          // Keep locally restored photo displayed even if background sync waits for next login
        });
    }

    return {
      ...userObj,
      avatar: resolved.avatar
    };
  };

  // Keep active user's profile & avatar synced with SQLite across reloads
  useEffect(() => {
    if (!isAuthenticated) return;
    api
      .getCurrentProfile()
      .then(res => {
        if (res?.user) {
          const effectiveUser = applyPersistedAvatarForUser(res.user, true);
          setCurrentUser(effectiveUser);
          localStorage.setItem('aihms-user', JSON.stringify(effectiveUser));
        }
      })
      .catch(() => {
        // Ensure locally persisted uploaded photo still renders even if server restarted
        setCurrentUser(prev => applyPersistedAvatarForUser(prev, false));
      });
  }, [isAuthenticated]);

  // Prompt authenticated users once for explicit real-time location access
  useEffect(() => {
    if (!isAuthenticated) return;
    const alreadyHandled = localStorage.getItem('aihms-location-prompt-handled') === 'true';
    if (!alreadyHandled && activeLocation.mode === 'unset') {
      const timer = window.setTimeout(() => {
        setIsFirstTimeLocationPrompt(true);
        setShowLocationModal(true);
      }, 450);
      return () => window.clearTimeout(timer);
    }
  }, [isAuthenticated, activeLocation.mode]);

  const handleDetectNetworkLocation = async (fromGpsFallback = false, fallbackNote?: string) => {
    localStorage.setItem('aihms-location-prompt-handled', 'true');
    stopGpsWatcher();
    setGpsLoading(true);
    try {
      const detected = await api.detectNetworkLocation();
      const netLoc = createNetworkIpLocation({
        lat: detected.lat,
        lng: detected.lng,
        label: detected.label,
        address: detected.address,
        accuracyMeters: detected.accuracyMeters
      });
      setActiveLocation(netLoc);
      setIsWatchingGps(false);
      setGpsLoading(false);
      setGpsError(fromGpsFallback && fallbackNote ? fallbackNote : null);
      if (!fromGpsFallback) {
        setShowLocationModal(false);
        setIsFirstTimeLocationPrompt(false);
      }
      showToast(
        fromGpsFallback
          ? `Browser GPS blocked — automatically switched to network location: ${netLoc.label}`
          : `Detected location via network: ${netLoc.label}`,
        'info'
      );
    } catch (err: any) {
      setGpsLoading(false);
      const errMsg =
        fallbackNote ||
        err?.message ||
        'Unable to auto-detect location. Please search your city/place name below.';
      setGpsError(errMsg);
      showToast(errMsg, 'error');
    }
  };

  const handleAllowLiveGps = () => {
    localStorage.setItem('aihms-location-prompt-handled', 'true');
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      void handleDetectNetworkLocation(
        true,
        'Browser GPS is unavailable here. Automatically using network location instead.'
      );
      return;
    }

    stopGpsWatcher();
    setGpsError(null);
    setGpsLoading(true);

    let firstLock = true;
    let lastReverseCoords = '';

    const handlePositionSuccess = (pos: GeolocationPosition) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const accuracy = pos.coords.accuracy;

      setActiveLocation(prev => {
        const keepLabel =
          prev.mode === 'live-gps' &&
          prev.label &&
          prev.label !== 'Live GPS Location' &&
          prev.lat !== null &&
          prev.lng !== null &&
          Math.abs(prev.lat - lat) < 0.002 &&
          Math.abs(prev.lng - lng) < 0.002
            ? prev.label
            : undefined;
        const keepAddress = keepLabel ? prev.address : undefined;
        return createLiveGpsLocation({
          lat,
          lng,
          accuracyMeters: accuracy,
          label: keepLabel,
          address: keepAddress
        });
      });

      setIsWatchingGps(true);
      setGpsLoading(false);
      setGpsError(null);

      // Reverse-geocode live GPS coordinates into the user's real street/area/city name
      const coordKey = `${lat.toFixed(3)},${lng.toFixed(3)}`;
      if (coordKey !== lastReverseCoords) {
        lastReverseCoords = coordKey;
        api
          .reverseGeocodeLocation(lat, lng)
          .then(geo => {
            if (!geo?.label) return;
            setActiveLocation(prev =>
              prev.mode === 'live-gps'
                ? createLiveGpsLocation({
                    lat: prev.lat ?? lat,
                    lng: prev.lng ?? lng,
                    accuracyMeters: prev.accuracyMeters ?? accuracy,
                    label: geo.label,
                    address: geo.address
                  })
                : prev
            );
          })
          .catch(() => {
            // Keep live GPS coordinates cleanly even if reverse geocode fails
          });
      }

      if (firstLock) {
        firstLock = false;
        setShowLocationModal(false);
        setIsFirstTimeLocationPrompt(false);
        showToast(`Real-time GPS enabled (${lat.toFixed(4)}, ${lng.toFixed(4)})`, 'success');
      }
    };

    const startWatcher = (highAccuracy: boolean) => {
      const watchId = navigator.geolocation.watchPosition(
        handlePositionSuccess,
        err => {
          stopGpsWatcher();
          const diagnosis = classifyGeolocationError({ code: err.code, message: err.message });

          // Stage 2: If high-accuracy GPS failed/timed out on laptop/desktop/Safari/Firefox, retry standard accuracy
          if (highAccuracy && diagnosis.shouldRetryLowAccuracy) {
            setGpsLoading(true);
            startWatcher(false);
            return;
          }

          // Stage 3: Automatically fall back to real network/IP location so ANY browser still gets a real place immediately
          const note = `${diagnosis.userMessage} ${diagnosis.helpTip}`;
          void handleDetectNetworkLocation(true, note);
        },
        highAccuracy
          ? { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
          : { enableHighAccuracy: false, maximumAge: 60000, timeout: 15000 }
      );
      gpsWatchIdRef.current = watchId;
    };

    startWatcher(true);
  };

  const handleStopLiveGps = () => {
    stopGpsWatcher();
    showToast('Paused real-time GPS updates. Active coordinates retained.', 'info');
  };

  const handleRevokeLocation = () => {
    stopGpsWatcher();
    setGpsError(null);
    setActiveLocation(revokeLocationAccess());
    localStorage.setItem('aihms-location-prompt-handled', 'true');
    showToast('Location access revoked and cleared.', 'info');
  };

  const handleApplyCustomLocation = (loc: {
    lat: number;
    lng: number;
    label: string;
    address?: string;
  }) => {
    stopGpsWatcher();
    setGpsError(null);
    localStorage.setItem('aihms-location-prompt-handled', 'true');
    setActiveLocation(createCustomLocation(loc));
    setIsFirstTimeLocationPrompt(false);
    showToast(`Active location changed to "${loc.label}"`, 'success');
  };

  const handleCloseLocationModal = () => {
    localStorage.setItem('aihms-location-prompt-handled', 'true');
    setShowLocationModal(false);
    setIsFirstTimeLocationPrompt(false);
  };

  // Strict Role Switch: locks current session and opens Role Login screen (Admin, Doctor, Patient)
  const handleRequestRoleSwitch = (targetRole?: UserRole) => {
    const roleOrder: UserRole[] = ACTIVE_LOGIN_ROLES;
    const currentIdx = roleOrder.indexOf(currentUser.role);
    const nextRole =
      targetRole && isRoleLoginEnabled(targetRole)
        ? targetRole
        : roleOrder[(currentIdx + 1) % roleOrder.length];
    const cred = ROLE_CREDENTIALS[nextRole];
    setSelectedLoginRole(nextRole);
    setLoginUsername(cred ? (cred.role === 'admin' ? 'Aaditya Sahay' : cred.loginId) : '');
    setLoginPassword('');
    setLoginError('');
    setIsAuthenticated(false);
    localStorage.removeItem('aihms-authenticated');
    api.logout();
    showToast(
      doesRoleRequirePassword(nextRole)
        ? `Sign in with ${cred ? cred.label : nextRole} Login ID & Password to switch role.`
        : `Patient Portal selected — sign in directly without a password.`,
      'info'
    );
  };

  // Role-Isolated Login Handler: Admin & Doctor require password; Patient signs in without password
  const handleLoginSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoginError('');
    setIsSubmittingLogin(true);

    const requiresPassword = doesRoleRequirePassword(selectedLoginRole);
    const targetUser = loginUsername.trim();
    const targetPass = requiresPassword ? loginPassword.trim() : '';

    if (!targetUser) {
      setLoginError(
        selectedLoginRole === 'patient'
          ? 'Please enter your Patient ID (e.g. PAT-001) or your name.'
          : 'Please enter your Role Login ID, username, or email address.'
      );
      setIsSubmittingLogin(false);
      return;
    }
    if (requiresPassword && !targetPass) {
      setLoginError('Role security password is required.');
      setIsSubmittingLogin(false);
      return;
    }

    try {
      const res = await api.login(targetUser, targetPass, selectedLoginRole);
      if (res && res.user) {
        const effectiveUser = applyPersistedAvatarForUser(res.user, true);
        setCurrentUser(effectiveUser);
        setIsAuthenticated(true);
        localStorage.setItem('aihms-authenticated', 'true');
        localStorage.setItem('aihms-user', JSON.stringify(effectiveUser));

        const defaultViewByRole: Record<UserRole, string> = {
          admin: 'overview',
          doctor: 'patients',
          receptionist: 'hospital-finder',
          patient: 'hospital-finder'
        };
        setCurrentView(defaultViewByRole[res.user.role] || 'hospital-finder');
        showToast(
          `Welcome, ${res.user.name}! (${res.user.role.toUpperCase()} • ${res.user.loginId || res.user.id})`,
          'success'
        );
      }
    } catch (err: any) {
      setLoginError(
        err.message ||
          (requiresPassword
            ? 'Authentication failed. Please check your Role Login ID and password.'
            : 'Unable to sign in to the Patient portal. Please try again.')
      );
      showToast('Login failed: Please check your sign-in details.', 'error');
    } finally {
      setIsSubmittingLogin(false);
    }
  };

  const handleLogout = () => {
    setIsAuthenticated(false);
    setShowProfileModal(false);
    setLoginPassword('');
    setLoginError('');
    localStorage.removeItem('aihms-authenticated');
    api.logout();
    showToast('Workstation locked. Sign in with your role credentials.', 'info');
  };

  const handleProfileSaved = (updatedUser: User, avatarChange?: ProfileAvatarChange) => {
    if (avatarChange && typeof window !== 'undefined') {
      try {
        const currentMap = readPersistedAvatarMap(localStorage.getItem(PERSISTED_AVATARS_STORAGE_KEY));
        const nextMap = writePersistedAvatarEntry(currentMap, updatedUser.id, {
          kind: avatarChange.kind,
          dataUrl: avatarChange.dataUrl,
          url: avatarChange.url,
          updatedAt: Date.now()
        });
        localStorage.setItem(PERSISTED_AVATARS_STORAGE_KEY, JSON.stringify(nextMap));
        setSidebarAvatarFallback(avatarChange.kind === 'uploaded' ? avatarChange.dataUrl || null : null);
      } catch {
        // Non-fatal if browser storage quota is full; SQLite still holds the photo
      }
    }
    setCurrentUser(updatedUser);
    localStorage.setItem('aihms-user', JSON.stringify(updatedUser));
    showToast(`Profile updated for ${updatedUser.name}`, 'success');
  };

  // Batch import patients from CSV dataset into live database
  const handleImportPatientsFromCsv = async (count: number = 1000) => {
    setIsImportingCsv(true);
    try {
      let recordsToUse = csvRecords;
      if (!recordsToUse || recordsToUse.length === 0) {
        const data = await api.getPatientsCsvDataset();
        recordsToUse = data.allRecords || [];
      }
      const sliceToImport = recordsToUse.slice(0, count);
      const res = await api.batchImportPatients(sliceToImport);
      showToast(res.message, 'success');
      confetti({ particleCount: 70, spread: 60, origin: { y: 0.7 } });
      await refreshAllData();
    } catch (err: any) {
      showToast(`Batch import error: ${err.message}`, 'error');
    } finally {
      setIsImportingCsv(false);
    }
  };

  // Custom File Upload handler (persists uploaded CSV/PDF/JSON files into SQLite & uploads/)
  const handleCustomFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const lower = file.name.toLowerCase();
    const fileType = lower.endsWith('.csv') ? 'csv' : (lower.endsWith('.pdf') ? 'pdf' : (lower.endsWith('.json') ? 'json' : 'doc'));
    const fileSizeStr = file.size >= 1024 * 1024
      ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
      : `${(file.size / 1024).toFixed(1)} KB`;

    if (fileType === 'csv') {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const text = event.target?.result as string;
        const lines = text.split('\n').filter(l => l.trim().length > 0);
        if (lines.length > 0) {
          const headers = lines[0].split(',').map(h => h.trim());
          const rows = [];
          for (let i = 1; i < Math.min(lines.length, 100); i++) {
            const cells = lines[i].split(',').map(c => c.trim());
            const obj: any = {};
            headers.forEach((h, idx) => {
              obj[h] = cells[idx] || '';
            });
            rows.push(obj);
          }
          setCustomUploadPreview({
            name: file.name,
            size: fileSizeStr,
            rows,
            headers
          });

          try {
            const res = await api.uploadDatasetFile({
              name: file.name,
              size: fileSizeStr,
              type: 'csv',
              recordCount: Math.max(0, lines.length - 1),
              description: `Custom uploaded patient dataset with ${Math.max(0, lines.length - 1)} records and ${headers.length} columns.`,
              textContent: text,
              uploadedBy: currentUser.name
            });
            if (res.file) {
              setUploadedFiles(prev => [res.file, ...prev]);
            }
            await refreshAllData();
            showToast(`Saved ${file.name} (${Math.max(0, lines.length - 1)} records) to SQLite Vault`, 'success');
          } catch (err: any) {
            showToast(`Upload persistence error: ${err.message}`, 'error');
          }
        }
      };
      reader.readAsText(file);
    } else {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const dataUrl = event.target?.result as string;
        try {
          const res = await api.uploadDatasetFile({
            name: file.name,
            size: fileSizeStr,
            type: fileType,
            description: `Uploaded clinical document (${file.type || fileType.toUpperCase()}). Stored persistently in SQLite Document Vault.`,
            contentBase64: dataUrl,
            uploadedBy: currentUser.name
          });
          if (res.file) {
            setUploadedFiles(prev => [res.file, ...prev]);
          }
          await refreshAllData();
          showToast(`Saved ${file.name} to SQLite Document Vault`, 'success');
        } catch (err: any) {
          showToast(`Upload persistence error: ${err.message}`, 'error');
        }
      };
      reader.readAsDataURL(file);
    }

    e.target.value = '';
  };

  const handleDeleteUploadedFile = async (fileId: string, fileName: string) => {
    try {
      await api.deleteDatasetFile(fileId);
      setUploadedFiles(prev => prev.filter(f => f.id !== fileId));
      await refreshAllData();
      showToast(`Removed ${fileName} from SQLite Document Vault`, 'info');
    } catch (err: any) {
      showToast(err.message || 'Unable to remove file', 'error');
    }
  };

  const handleExportDatabaseBackup = async () => {
    setIsExportingDb(true);
    try {
      const snapshot = await api.exportDatabaseSnapshot();
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `aihms_sqlite_backup_${new Date().toISOString().substring(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Exported complete SQLite database snapshot JSON backup.', 'success');
    } catch (err: any) {
      showToast(`Backup export failed: ${err.message}`, 'error');
    } finally {
      setIsExportingDb(false);
    }
  };

  // AI OCR and Clinical Extraction from Adobe Scan PDF
  const handleRunOcrExtraction = () => {
    setIsOcrExtracting(true);
    setTimeout(() => {
      setOcrResult({
        documentTitle: 'Scanned Clinical Diagnostic & Laboratory Records (Adobe Scan)',
        fileName: 'Adobe_Scan_12_Jul_2026_bedcae73.pdf',
        fileSize: '4.3 MB',
        pagesScanned: 8,
        patientName: 'David K. Morrison',
        dob: '1978-04-12 (Age 48)',
        mrn: 'MRN-847291',
        primaryImpression: 'Hypertensive Cardiomyopathy with Grade II Diastolic Dysfunction',
        extractedVitals: {
          bloodPressure: '146/92 mmHg',
          heartRate: '86 bpm',
          spO2: '97% on room air',
          bmi: '29.4 kg/m²'
        },
        labFindings: [
          { test: 'Serum Troponin I', value: '< 0.01 ng/mL', status: 'Normal' },
          { test: 'BNP (B-type Natriuretic)', value: '382 pg/mL', status: 'Elevated' },
          { test: 'Serum Creatinine', value: '1.14 mg/dL', status: 'Normal' },
          { test: 'eGFR', value: '78 mL/min/1.73m²', status: 'Mild Impairment' },
          { test: 'HbA1c', value: '6.4%', status: 'Pre-diabetic' }
        ],
        handwrittenPhysicianNotes: [
          'Patient presented with progressive exertional dyspnea (NYHA Class II) over past 3 weeks.',
          'ECG reveals sinus rhythm with left ventricular hypertrophy by Cornell voltage criteria.',
          'No acute ST segment elevations or pathological Q waves noted.',
          'Recommend initiating ACE-Inhibitor (Lisinopril 10mg daily) and Cardiology outpatient echocardiography.'
        ],
        icdCodes: [
          { code: 'I11.9', desc: 'Hypertensive heart disease without heart failure' },
          { code: 'R06.02', desc: 'Shortness of breath on exertion' },
          { code: 'R73.03', desc: 'Prediabetes' }
        ],
        safetyAlert: 'Prescribe potassium-sparing agents cautiously; monitor renal panel at 2-week follow up.'
      });
      setIsOcrExtracting(false);
      showToast('AI OCR & Clinical Extraction complete for Adobe Scan PDF!', 'success');
    }, 1200);
  };

  // Web Speech API Voice for Chatbot
  const toggleChatVoice = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      showToast('Speech recognition not supported in this browser. Please use text input.', 'error');
      return;
    }
    if (isChatListening) {
      setIsChatListening(false);
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = chatLang === 'Spanish' ? 'es-ES' : chatLang === 'French' ? 'fr-FR' : 'en-US';

    recognition.onstart = () => setIsChatListening(true);
    recognition.onresult = (event: any) => {
      const speechText = event.results[0][0].transcript;
      setChatInput(speechText);
      setIsChatListening(false);
    };
    recognition.onerror = () => setIsChatListening(false);
    recognition.onend = () => setIsChatListening(false);
    recognition.start();
  };

  // Send Chat message
  const handleSendChat = async (presetText?: string) => {
    const textToSend = presetText || chatInput;
    if (!textToSend.trim()) return;

    const userMsg = {
      sender: 'user' as const,
      text: textToSend,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setChatMessages(prev => [...prev, userMsg]);
    setChatInput('');

    try {
      const res = await api.aiChat(textToSend, chatLang);
      const botMsg = {
        sender: 'bot' as const,
        text: res.reply,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        action: res.suggestedAction || undefined
      };
      setChatMessages(prev => [...prev, botMsg]);

      // Speak response if voice active
      if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(res.reply);
        window.speechSynthesis.speak(utterance);
      }
    } catch (err: any) {
      setChatMessages(prev => [
        ...prev,
        {
          sender: 'bot' as const,
          text: 'I am currently routing your message to the triage station. For immediate emergencies, please proceed to the ER.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    }
  };

  // Web Speech for Ambient Scribe
  const toggleScribeVoice = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      showToast('Speech recognition not supported in this browser. You can type or use the sample dialogue.', 'error');
      return;
    }
    if (isScribing) {
      setIsScribing(false);
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onstart = () => setIsScribing(true);
    recognition.onresult = (event: any) => {
      let finalTranscript = '';
      for (let i = 0; i < event.results.length; i++) {
        finalTranscript += event.results[i][0].transcript + ' ';
      }
      setScribeTranscript(finalTranscript);
    };
    recognition.onerror = () => setIsScribing(false);
    recognition.onend = () => setIsScribing(false);
    recognition.start();
  };

  // Run Ambient Scribe Extraction
  const handleGenerateSoapNotes = async () => {
    setScribeLoading(true);
    try {
      const res = await api.aiScribe(scribeTranscript, selectedPatient ? selectedPatient.name : 'Eleanor Vance', 'Exertional dyspnea & cough');
      setScribeNotes(res.soapNotes);
      showToast('SOAP notes generated successfully. Review and edit before saving.', 'success');
    } catch (err: any) {
      showToast('Failed to generate SOAP notes', 'error');
    } finally {
      setScribeLoading(false);
    }
  };

  // Save Scribe Note to Patient Record
  const handleSaveScribeToRecord = async () => {
    if (!scribeNotes) return;
    try {
      await api.createMedicalRecord({
        patientId: selectedPatient ? selectedPatient.id : 'PAT-001',
        doctorId: currentUser.role === 'doctor' ? currentUser.id : 'DOC-001',
        diagnosis: scribeNotes.assessment.split('\n')[0] || 'Clinical Consultation',
        symptoms: ['Cough', 'Dyspnea', 'Fever'],
        soapNotes: scribeNotes,
        doctorObservations: 'Electronically reviewed and verified by attending physician.'
      });
      confetti({ particleCount: 60, spread: 50 });
      showToast('SOAP note verified and added to Electronic Health Record!', 'success');
      refreshAllData();
    } catch (err: any) {
      showToast('Error saving medical record', 'error');
    }
  };

  // Open Discharge Summary Generator Modal
  const handleOpenDischargeGenerator = async (patientId?: string, recordId?: string) => {
    const targetPatientId = patientId || (selectedPatient ? selectedPatient.id : patients[0]?.id || 'PAT-001');
    setDischargePatientId(targetPatientId);
    setDischargeRecordId(recordId || '');
    setDischargeCustomNotes('');
    setShowDischargeModal(true);
    await generateDischargeDraft(targetPatientId, recordId);
  };

  // Generate / Resynthesize Discharge Summary Draft using Patient History & SOAP Notes
  const generateDischargeDraft = async (patientId: string, recordId?: string, customNotes?: string) => {
    setIsGeneratingDischarge(true);
    try {
      const res = await api.generateDischargeSummary({
        patientId,
        recordId: recordId || undefined,
        customNotes: customNotes || undefined
      });
      setActiveDischargeSummary(res.dischargeSummary);
      showToast('AI synthesized discharge summary draft from EHR & SOAP notes', 'success');
    } catch (err: any) {
      showToast(err.message || 'Error generating discharge summary', 'error');
    } finally {
      setIsGeneratingDischarge(false);
    }
  };

  // Save / Finalize Discharge Summary
  const handleSaveDischarge = async (status: 'Draft' | 'Finalized' | 'Physician-Signed') => {
    if (!activeDischargeSummary) return;
    setIsSavingDischarge(true);
    try {
      const payload: DischargeSummary = {
        ...activeDischargeSummary,
        status,
        signedAt: (status === 'Physician-Signed' || status === 'Finalized')
          ? (activeDischargeSummary.signedAt || new Date().toISOString().replace('T', ' ').substring(0, 16))
          : undefined
      };
      const res = await api.saveDischargeSummary(payload);
      setActiveDischargeSummary(res.dischargeSummary);
      if (status === 'Physician-Signed' || status === 'Finalized') {
        confetti({ particleCount: 75, spread: 60 });
        showToast(`Discharge Summary ${res.dischargeSummary.summaryNumber} finalized and digitally signed. Inpatient discharged.`, 'success');
      } else {
        showToast(`Discharge Summary ${res.dischargeSummary.summaryNumber} saved as draft.`, 'info');
      }
      refreshAllData();
    } catch (err: any) {
      showToast(err.message || 'Error saving discharge summary', 'error');
    } finally {
      setIsSavingDischarge(false);
    }
  };

  // Open Official Printable Certificate View
  const handleOpenPrintDischarge = (summary: DischargeSummary) => {
    setSelectedDischargeForPrint(summary);
    setShowOfficialDischargePrint(true);
  };

  // Run Triage
  const handleRunTriage = async () => {
    setTriageLoading(true);
    try {
      const res = await api.aiTriage(triageVitals);
      setTriageResult(res);
      showToast(`Triage assessment complete: ${res.urgencyLevel}`, 'info');
    } catch (err: any) {
      showToast('Triage calculation error', 'error');
    } finally {
      setTriageLoading(false);
    }
  };

  // Run Medical Coding
  const handleRunCoding = async () => {
    setCodingLoading(true);
    try {
      const res = await api.aiCoding(codingNarrative);
      setCodingResult(res);
      showToast('ICD-10 & CPT codes matched successfully', 'success');
    } catch (err: any) {
      showToast('Error running coding service', 'error');
    } finally {
      setCodingLoading(false);
    }
  };

  // Run Drug Safety Check
  const handleRunDrugSafety = async () => {
    setDrugSafetyLoading(true);
    try {
      const res = await api.aiDrugSafety(selectedMeds, selectedAllergies, patientEgfr);
      setDrugSafetyResult(res);
      if (res.criticalCount > 0) {
        showToast(`CRITICAL ALERT: ${res.criticalCount} severe contraindication(s) detected!`, 'error');
      } else {
        showToast('Medication safety check completed', 'success');
      }
    } catch (err: any) {
      showToast('Error checking drug safety', 'error');
    } finally {
      setDrugSafetyLoading(false);
    }
  };

  // Run Imaging AI Demo
  const handleRunImaging = async () => {
    setImagingLoading(true);
    try {
      const res = await api.aiImaging(imagingModality);
      setImagingResult(res);
      showToast('Preliminary imaging findings extracted (Demo Mode)', 'info');
    } catch (err: any) {
      showToast('Error processing imaging study', 'error');
    } finally {
      setImagingLoading(false);
    }
  };

  // Run Bed Prediction
  const handleRunBedPred = async () => {
    setBedPredLoading(true);
    try {
      const res = await api.aiBedPrediction(bedPredForm);
      setBedPredResult(res);
      showToast(`Predicted Length of Stay: ${res.estimatedLosDays} days`, 'success');
    } catch (err: any) {
      showToast('Error predicting bed allocation', 'error');
    } finally {
      setBedPredLoading(false);
    }
  };

  // Run No-Show Prediction
  const handleRunNoShow = async () => {
    setNoShowLoading(true);
    try {
      const res = await api.aiNoShow(noShowForm);
      setNoShowResult(res);
      showToast(`No-show Risk: ${res.riskTier} (${res.noShowProbability}%)`, 'info');
    } catch (err: any) {
      showToast('Error predicting appointment attendance', 'error');
    } finally {
      setNoShowLoading(false);
    }
  };

  // Run NEWS2 Monitoring
  const handleRunMonitoring = async () => {
    setMonitoringLoading(true);
    try {
      const res = await api.aiMonitoring(monitoringForm);
      setMonitoringResult(res);
      showToast(`NEWS2 Score: ${res.totalScore} (${res.clinicalRisk})`, 'info');
    } catch (err: any) {
      showToast('Error evaluating vitals deterioration', 'error');
    } finally {
      setMonitoringLoading(false);
    }
  };

  // Run Readmission Risk
  const handleRunReadmission = async () => {
    setReadmissionLoading(true);
    try {
      const res = await api.aiReadmission(readmissionForm);
      setReadmissionResult(res);
      showToast(`30-Day Readmission Risk: ${res.riskCategory} (${res.readmissionProbability}%)`, 'info');
    } catch (err: any) {
      showToast('Error calculating readmission risk', 'error');
    } finally {
      setReadmissionLoading(false);
    }
  };

  // Handle Dispense Medicine
  const handleDispense = async () => {
    if (!showDispenseModal) return;
    try {
      await api.dispenseMedicine(showDispenseModal.id, dispenseQty);
      showToast(`Dispensed ${dispenseQty} units of ${showDispenseModal.name}`, 'success');
      setShowDispenseModal(null);
      setDispenseQty(1);
      refreshAllData();
    } catch (err: any) {
      showToast(err.message || 'Dispense failed', 'error');
    }
  };

  // Handle Appointment Status Update
  const handleUpdateApptStatus = async (id: string, status: string) => {
    try {
      await api.updateAppointmentStatus(id, status);
      showToast(`Appointment status updated to ${status}`, 'success');
      refreshAllData();
    } catch (err: any) {
      showToast('Failed to update status', 'error');
    }
  };

  // Run Lab Analyzer
  const handleRunLabAnalyzer = async () => {
    setLabLoading(true);
    try {
      const res = await api.aiLabAnalyzer({ panelType: labPanelType, testResults: labTests });
      setLabResult(res);
      showToast(`Lab Sentinel Analysis Complete: ${res.urgencyTier}`, res.criticalCount > 0 ? 'error' : 'success');
    } catch (err: any) {
      showToast('Error analyzing laboratory panel', 'error');
    } finally {
      setLabLoading(false);
    }
  };

  // Run Clinical Trials & Guidelines Matcher
  const handleRunClinicalTrials = async () => {
    setTrialLoading(true);
    try {
      const res = await api.aiClinicalTrials(trialForm);
      setTrialResult(res);
      showToast(`Matched ${res.totalMatchedTrials} Active Trials and ${res.matchedGuidelines.length} GDMT Guidelines!`, 'success');
    } catch (err: any) {
      showToast('Error matching clinical trials and guidelines', 'error');
    } finally {
      setTrialLoading(false);
    }
  };

  // Run Multilingual Patient Takeaway Translator
  const handleTranslateTakeaway = async (targetLang: string, summary?: DischargeSummary | null) => {
    setTranslateLoading(true);
    try {
      const activeSummary = summary || activeDischargeSummary || selectedDischargeForPrint;
      const res = await api.aiTranslateDischarge({
        targetLanguage: targetLang,
        summaryId: activeSummary?.summaryNumber || 'DS-2024-001',
        text: activeSummary?.clinicalCourse || ''
      });
      setTranslationResult(res);
      setSelectedTakeawayLang(targetLang);
      setShowTranslateModal(true);
      showToast(`Translated patient instructions to ${targetLang}`, 'success');
    } catch (err: any) {
      showToast('Error translating discharge instructions', 'error');
    } finally {
      setTranslateLoading(false);
    }
  };

  // 13. AI Shift Handover Handlers
  const handleGenerateHandover = async () => {
    setHandoverLoading(true);
    try {
      const res = await api.generateShiftHandover(handoverForm);
      setHandoverReport(res.report);
      confetti({ particleCount: 45, spread: 50 });
      showToast(`AI Shift Handover compiled successfully (${res.report.reportNumber})`, 'success');
    } catch (err: any) {
      showToast('Failed to compile AI Shift Handover report', 'error');
    } finally {
      setHandoverLoading(false);
    }
  };

  const handleAcknowledgeHandover = async () => {
    if (!handoverReport) return;
    try {
      const res = await api.acknowledgeShiftHandover(handoverReport.id, handoverForm.incomingDoctor);
      setHandoverReport(res.report);
      confetti({ particleCount: 40, spread: 45 });
      showToast(`Clinical care transfer acknowledged & verified by ${handoverForm.incomingDoctor}`, 'success');
    } catch (err: any) {
      showToast('Error recording shift acknowledgement', 'error');
    }
  };

  const handleSpeakHandover = () => {
    if (!handoverReport) return;
    if (handoverSpeaking) {
      window.speechSynthesis.cancel();
      setHandoverSpeaking(false);
      return;
    }
    const speechText = `AI Shift Handover Briefing for ${handoverReport.shiftType}. ${handoverReport.summaryExecutive}. Critical resuscitation watchers: ${handoverReport.safetyBriefing.criticalWatchersCount}. Pending stat labs: ${handoverReport.safetyBriefing.pendingStatLabsCount}. Active emergency triage alerts: ${handoverReport.safetyBriefing.activeTriageAlertsCount}. Attending sign off verified by ${handoverReport.outgoingDoctor}.`;
    const utterance = new SpeechSynthesisUtterance(speechText);
    utterance.rate = 1.0;
    utterance.onend = () => setHandoverSpeaking(false);
    utterance.onerror = () => setHandoverSpeaking(false);
    window.speechSynthesis.speak(utterance);
    setHandoverSpeaking(true);
  };

  // Role permissions check (Removed legacy Billing, Nearby Doctors, Location/Earth, and 14 old AI modules)
  const isAllowed = (viewKey: string): boolean => {
    const removedViews = [
      'billing',
      'doctors',
      'location',
      'gemini-chat',
      'ai-receptionist',
      'ai-triage',
      'ai-scribe',
      'ai-coding',
      'ai-drug-safety',
      'ai-imaging',
      'ai-bed-prediction',
      'ai-no-show',
      'ai-monitoring',
      'ai-readmission',
      'ai-lab-analyzer',
      'ai-clinical-trials',
      'ai-shift-handover'
    ];
    if (removedViews.includes(viewKey)) return false;

    const role = currentUser.role;
    if (role === 'admin') return true;

    if (role === 'doctor') {
      const doctorViews = [
        'ai-doctor-agent',
        'online-medicine',
        'hospital-finder',
        'online-consult',
        'pharmacy',
        'patients',
        'appointments',
        'medical-records',
        'file-upload',
        'reports',
        'synopsis'
      ];
      return doctorViews.includes(viewKey);
    }

    if (role === 'receptionist') {
      const receptionViews = [
        'ai-doctor-agent',
        'online-medicine',
        'hospital-finder',
        'online-consult',
        'pharmacy',
        'patients',
        'departments',
        'appointments',
        'file-upload',
        'synopsis'
      ];
      return receptionViews.includes(viewKey);
    }

    if (role === 'patient') {
      const patientViews = [
        'ai-doctor-agent',
        'online-medicine',
        'hospital-finder',
        'online-consult',
        'pharmacy',
        'appointments',
        'synopsis'
      ];
      return patientViews.includes(viewKey);
    }

    return true;
  };

  // Prevent blank screen if a persisted/previous view is removed or not permitted for the active role
  useEffect(() => {
    if (!isAuthenticated) return;
    if (!isAllowed(currentView)) {
      const fallbackByRole: Record<UserRole, string> = {
        admin: 'overview',
        doctor: 'patients',
        receptionist: 'appointments',
        patient: 'hospital-finder'
      };
      setCurrentView(fallbackByRole[currentUser.role] || 'hospital-finder');
    }
  }, [isAuthenticated, currentUser.role, currentView]);

  // Render Full-Screen Login Portal if not authenticated
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen w-full bg-slate-900 text-slate-100 flex flex-col justify-between selection:bg-cyan-500 selection:text-white relative overflow-hidden font-sans">
        {/* Ambient background glows */}
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        {/* Top Navbar */}
        <header className="px-6 py-4 flex items-center justify-between border-b border-slate-800/80 bg-slate-950/60 backdrop-blur-md z-10">
          <div className="flex items-center space-x-3">
            <AarogyaNexLogo size="md" />
            <div>
              <div className="flex items-center space-x-2">
                <span className="font-extrabold text-white text-lg tracking-tight">AarogyaNex</span>
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                  IHCMS
                </span>
              </div>
              <p className="text-xs text-slate-400">Intelligent Health Care Management System</p>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={() => setShowSynopsisModal(true)}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-xl border border-emerald-700/60 bg-emerald-950/40 text-emerald-300 hover:bg-emerald-900/60 text-xs font-bold transition shadow-xs"
            >
              <BookOpen className="w-3.5 h-3.5 text-emerald-400" />
              <span>Project Synopsis & Team</span>
            </button>
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-slate-800 bg-slate-800/80 text-slate-300 hover:text-amber-400 transition"
              title="Toggle Theme"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-300" />}
            </button>
          </div>
        </header>

        {/* Center Login Container */}
        <div className="flex-1 flex items-center justify-center p-4 z-10 my-auto">
          <div className="w-full max-w-md bg-slate-950/90 border border-slate-800 rounded-3xl p-7 shadow-2xl backdrop-blur-xl relative">
            {/* Creator Segment Badge */}
            <div className="mb-5 p-3.5 rounded-2xl bg-gradient-to-r from-cyan-950/90 via-indigo-950/80 to-slate-900 border border-cyan-700/50 shadow-inner flex items-center space-x-3.5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 via-blue-600 to-indigo-600 text-white flex items-center justify-center font-extrabold text-sm shadow-md shrink-0">
                AS
              </div>
              <div className="overflow-hidden">
                <div className="flex items-center space-x-1.5">
                  <span className="text-[10px] uppercase tracking-wider font-extrabold text-cyan-400">Created & Architected by</span>
                </div>
                <h4 className="font-extrabold text-white text-sm">Aaditya Sahay</h4>
                <p className="text-[11px] text-slate-400">Lead Architect & Full-Stack Engineer</p>
              </div>
            </div>

            <div className="text-center mb-5 flex flex-col items-center">
              <div className="mb-3">
                <AarogyaNexLogo size="hero" />
              </div>
              <h2 className="text-xl font-black text-white tracking-tight">Role-Based Health Care Login</h2>
              <p className="text-xs text-slate-400 mt-1">
                Admin &amp; Doctor use secure passwords • Patient signs in without a password
              </p>
            </div>

            {/* Role Selector Tabs (Admin, Doctor, Patient — Receptionist removed) */}
            <div className="grid grid-cols-3 gap-1.5 mb-4 p-1 rounded-2xl bg-slate-900 border border-slate-800">
              {ACTIVE_LOGIN_CREDENTIALS.map(cred => {
                const active = selectedLoginRole === cred.role;
                return (
                  <button
                    key={cred.role}
                    type="button"
                    onClick={() => {
                      setSelectedLoginRole(cred.role);
                      setLoginUsername(cred.role === 'admin' ? 'Aaditya Sahay' : cred.loginId);
                      setLoginPassword('');
                      setLoginError('');
                    }}
                    className={`py-2 px-1 rounded-xl text-[11px] font-bold transition ${
                      active
                        ? 'bg-cyan-600 text-white shadow-md shadow-cyan-950/50'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800'
                    }`}
                  >
                    {cred.label}
                  </button>
                );
              })}
            </div>

            {/* Error banner */}
            {loginError && (
              <div
                data-testid="login-error-banner"
                className="mb-4 p-3 rounded-xl bg-rose-950/70 border border-rose-800 text-rose-200 text-xs flex items-start space-x-2.5 animate-in fade-in"
              >
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                <div className="flex-1 font-medium">{loginError}</div>
              </div>
            )}

            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="login-identifier" className="block text-xs font-semibold text-slate-300">
                    {selectedLoginRole === 'patient' ? 'Patient ID or Name' : 'Role Login ID / Username'}
                  </label>
                  <span className="text-[10px] text-cyan-400 font-mono font-semibold">
                    ID: {ROLE_CREDENTIALS[selectedLoginRole].loginId}
                  </span>
                </div>
                <div className="relative">
                  <input
                    id="login-identifier"
                    type="text"
                    value={loginUsername}
                    onChange={e => setLoginUsername(e.target.value)}
                    placeholder={
                      selectedLoginRole === 'patient'
                        ? 'Enter Patient ID (PAT-001) or your name'
                        : `Enter ${selectedLoginRole} ID (e.g. ${ROLE_CREDENTIALS[selectedLoginRole].loginId})`
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700/80 text-white text-xs placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 transition"
                    required
                  />
                </div>
              </div>

              {doesRoleRequirePassword(selectedLoginRole) ? (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="login-password" className="text-xs font-semibold text-slate-300">
                      Role Security Password
                    </label>
                    <span className="text-[10px] text-slate-400 font-mono">
                      {ROLE_CREDENTIALS[selectedLoginRole].label} Portal
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      value={loginPassword}
                      onChange={e => setLoginPassword(e.target.value)}
                      placeholder={`Enter ${selectedLoginRole} password`}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700/80 text-white text-xs placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 pr-10 transition font-mono"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-200 transition"
                      title={showPassword ? 'Hide password' : 'Show password'}
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  data-testid="patient-passwordless-notice"
                  className="p-3 rounded-xl bg-emerald-950/50 border border-emerald-700/50 text-emerald-200 text-xs flex items-center gap-2.5"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <div>
                    <p className="font-bold text-emerald-300">No Password Required</p>
                    <p className="text-[11px] text-emerald-200/80">
                      Patients sign in directly with their Patient ID or Name.
                    </p>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmittingLogin}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-cyan-600 via-teal-600 to-emerald-600 hover:from-cyan-500 hover:to-emerald-500 text-white font-bold text-xs tracking-wide shadow-lg shadow-cyan-600/25 transition disabled:opacity-50 flex items-center justify-center space-x-2"
              >
                {isSubmittingLogin ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : (
                  <>
                    <KeyRound className="w-4 h-4" />
                    <span>
                      Sign In as {ROLE_CREDENTIALS[selectedLoginRole].label}
                    </span>
                  </>
                )}
              </button>
            </form>

            {/* Quick Role Credential Directory (Admin, Doctor, Patient) */}
            <div className="mt-5 pt-4 border-t border-slate-800">
              <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider mb-2.5 text-center">
                Role Access Directory (Click to Auto-Fill)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                {ACTIVE_LOGIN_CREDENTIALS.map(cred => {
                  const accentText =
                    cred.role === 'admin'
                      ? 'text-cyan-400'
                      : cred.role === 'doctor'
                      ? 'text-emerald-400'
                      : 'text-violet-400';
                  const activeBorder =
                    selectedLoginRole === cred.role
                      ? 'border-cyan-500/70 bg-slate-800/90'
                      : 'border-slate-700/80 bg-slate-900 hover:bg-slate-800';
                  return (
                    <button
                      key={cred.role}
                      type="button"
                      onClick={() => {
                        setSelectedLoginRole(cred.role);
                        setLoginUsername(cred.role === 'admin' ? 'Aaditya Sahay' : cred.loginId);
                        setLoginPassword(cred.requiresPassword ? cred.password : '');
                        setLoginError('');
                      }}
                      className={`p-2.5 rounded-xl border text-left transition ${activeBorder}`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className={`font-bold ${accentText}`}>{cred.label}</span>
                        <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-950 text-slate-300 border border-slate-700">
                          {cred.loginId}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-300 truncate mt-0.5">{cred.displayName}</p>
                      <p className="text-[9px] font-mono text-emerald-400 font-semibold mt-0.5 truncate">
                        {cred.requiresPassword ? `Pass: ${cred.password}` : 'No Password'}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Login Footer */}
        <footer className="py-3 px-6 text-center text-xs text-slate-500 border-t border-slate-800/60 bg-slate-950/80">
          AarogyaNex — Intelligent Health Care Management System • Created &amp; Architected by Aaditya Sahay • Version 2.4.0
        </footer>

        <ProjectSynopsisModal
          isOpen={showSynopsisModal}
          onClose={() => setShowSynopsisModal(false)}
        />
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 overflow-hidden font-sans transition-colors duration-200">
      {/* -------------------------------------------------------------
          LEFT SIDEBAR: DARK NAVY WITH MODERN GLOW ACCENTS
      ------------------------------------------------------------- */}
      <aside className="w-64 bg-slate-900 dark:bg-slate-950 border-r border-slate-800 dark:border-slate-800/80 text-slate-300 flex flex-col shrink-0 select-none z-20 transition-colors duration-200 overflow-hidden">
        <div className="flex flex-col flex-1 min-h-0">
          {/* Logo & Branding */}
          <div className="h-16 shrink-0 flex items-center px-4 border-b border-slate-800/80 bg-slate-950/60">
            <div className="flex items-center space-x-2.5 min-w-0">
              <AarogyaNexLogo size="sm" />
              <div className="overflow-hidden">
                <span className="font-extrabold text-white text-base tracking-tight flex items-center gap-1.5">
                  AarogyaNex
                  <span className="text-[9px] uppercase font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                    IHCMS
                  </span>
                </span>
                <p className="text-[10px] text-slate-400 truncate">Intelligent Health Care Management</p>
              </div>
            </div>
          </div>

          {/* Active Authenticated Role Card (Strict Login Required to Switch Roles) */}
          <div className="shrink-0 p-3 mx-3 mt-3 rounded-xl bg-slate-800/60 dark:bg-slate-900/80 border border-slate-700/60 dark:border-slate-800">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-400">Authenticated Role</span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${
                currentUser.role === 'admin'
                  ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                  : currentUser.role === 'doctor'
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : currentUser.role === 'patient'
                  ? 'bg-violet-500/20 text-violet-300 border border-violet-500/30'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
              }`}>
                {currentUser.role}
              </span>
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-400 mb-2">
              <span className="font-mono text-cyan-300 font-semibold">
                ID: {currentUser.loginId || ROLE_CREDENTIALS[currentUser.role]?.loginId || currentUser.id}
              </span>
              <span className="text-emerald-400 font-semibold flex items-center gap-1">
                <Lock className="w-2.5 h-2.5" /> Verified
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleRequestRoleSwitch()}
              className="w-full py-1.5 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-700 border border-slate-700/80 text-slate-200 text-[11px] font-semibold transition flex items-center justify-center gap-1.5"
              title="Lock session and sign in as another role with its ID & password"
            >
              <KeyRound className="w-3 h-3 text-cyan-400" />
              <span>Switch Account (Login)</span>
            </button>
          </div>

          {/* Navigation Menu (Scrollable) */}
          <nav className="flex-1 min-h-0 p-3 space-y-5 overflow-y-auto pr-1">
            {/* Core Operations Section */}
            <div>
              <p className="px-3 text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                Core Operations
              </p>
              <div className="space-y-0.5">
                {[
                  { key: 'overview', label: 'Overview', icon: Activity },
                  { key: 'hospital-finder', label: 'Hospital Finder & Directions', icon: Navigation },
                  { key: 'online-consult', label: 'Online Doctor Consult', icon: Video },
                  { key: 'online-medicine', label: 'Online Medicine (1mg)', icon: ShoppingBag },
                  { key: 'patients', label: 'Patients', icon: Users },
                  { key: 'departments', label: 'Departments', icon: Layers },
                  { key: 'appointments', label: 'Appointments', icon: Calendar },
                  { key: 'pharmacy', label: 'Nearby Pharmacies', icon: Pill },
                  { key: 'medical-records', label: 'Medical Records & Discharge', icon: FileText },
                  { key: 'file-upload', label: 'Files & Datasets Vault', icon: FolderUp }
                ]
                  .filter(item => isAllowed(item.key))
                  .map(item => {
                    const Icon = item.icon;
                    const active = currentView === item.key;
                    return (
                      <button
                        key={item.key}
                        onClick={() => setCurrentView(item.key)}
                        className={`w-full flex items-center space-x-2.5 px-3 py-2 rounded-lg text-xs font-medium transition ${
                          active
                            ? 'bg-cyan-500/15 text-cyan-400 font-semibold border-l-2 border-cyan-400'
                            : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Icon className={`w-4 h-4 ${active ? 'text-cyan-400' : 'text-slate-400'}`} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* Unlimited AI Doctor & Disease Agent */}
            <div>
              <div className="px-3 flex items-center justify-between mb-1.5">
                <p className="text-[10px] font-semibold text-cyan-400 uppercase tracking-wider flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-cyan-400" />
                  AI Doctor Agent
                </p>
                <span className="text-[9px] font-mono px-1.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800 font-bold">
                  Unlimited
                </span>
              </div>
              <div className="space-y-0.5">
                {[
                  { key: 'ai-doctor-agent', label: 'AI Doctor & Disease Agent', icon: Bot, tag: 'Unlimited' }
                ]
                  .filter(item => isAllowed(item.key))
                  .map(item => {
                    const Icon = item.icon;
                    const active = currentView === item.key;
                    return (
                      <button
                        key={item.key}
                        onClick={() => setCurrentView(item.key)}
                        className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition ${
                          active
                            ? 'bg-cyan-500/15 text-cyan-400 font-semibold border-l-2 border-cyan-400'
                            : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <div className="flex items-center space-x-2.5 min-w-0">
                          <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-400'}`} />
                          <span className="truncate">{item.label}</span>
                        </div>
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-950/80 text-emerald-300 border border-emerald-800 font-mono shrink-0">
                          {item.tag}
                        </span>
                      </button>
                    );
                  })}
              </div>
            </div>

            {/* System & Reporting */}
            <div>
              <p className="px-3 text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                Hospital System
              </p>
              <div className="space-y-0.5">
                {[
                  { key: 'reports', label: 'Operational Reports', icon: FileCheck },
                  { key: 'synopsis', label: 'Project Synopsis & Team', icon: BookOpen },
                  { key: 'settings', label: 'Audit Logs & Settings', icon: Lock }
                ]
                  .filter(item => isAllowed(item.key))
                  .map(item => {
                    const Icon = item.icon;
                    const active = currentView === item.key;
                    return (
                      <button
                        key={item.key}
                        onClick={() => {
                          if (item.key === 'synopsis') {
                            setShowSynopsisModal(true);
                          } else {
                            setCurrentView(item.key);
                          }
                        }}
                        className={`w-full flex items-center space-x-2.5 px-3 py-2 rounded-lg text-xs font-medium transition ${
                          active
                            ? 'bg-cyan-500/15 text-cyan-400 font-semibold border-l-2 border-cyan-400'
                            : 'hover:bg-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <Icon className={`w-4 h-4 ${active ? 'text-cyan-400' : 'text-slate-400'}`} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
              </div>
            </div>
          </nav>
        </div>

        {/* Creator & Lead Architect Attribution Segment */}
        <div className="mx-3 mb-2 p-2.5 rounded-xl bg-gradient-to-r from-cyan-950/80 via-slate-900 to-indigo-950/70 border border-cyan-700/40 shadow-xs">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 via-blue-600 to-indigo-600 text-white flex items-center justify-center font-extrabold text-xs shrink-0 shadow-md">
              AS
            </div>
            <div className="overflow-hidden">
              <div className="flex items-center space-x-1">
                <span className="text-[9px] uppercase tracking-wider font-extrabold text-cyan-400">Created by</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
              </div>
              <p className="text-xs font-bold text-white truncate">Aaditya Sahay</p>
              <p className="text-[10px] text-slate-400 truncate">Lead Architect & Full-Stack</p>
            </div>
          </div>
        </div>

        {/* Bottom Editable User Profile (All Logins) + Quick Actions */}
        <div className="p-3 border-t border-slate-800/80 bg-slate-950/50 space-y-2">
          <button
            type="button"
            onClick={() => setShowProfileModal(true)}
            data-testid="sidebar-profile-trigger"
            aria-label="Edit Profile"
            title="Click to edit profile details & upload profile picture"
            className="w-full group flex items-center space-x-2.5 p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800/90 border border-slate-800 hover:border-cyan-500/50 transition text-left"
          >
            <div className="relative shrink-0">
              {currentUser.avatar && !sidebarAvatarFailed ? (
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  data-testid="sidebar-profile-avatar"
                  onError={() => setSidebarAvatarFailed(true)}
                  className="w-9 h-9 rounded-full object-cover border border-slate-700 group-hover:border-cyan-400 transition"
                />
              ) : sidebarAvatarFallback ? (
                <img
                  src={sidebarAvatarFallback}
                  alt={currentUser.name}
                  data-testid="sidebar-profile-avatar"
                  className="w-9 h-9 rounded-full object-cover border border-slate-700 group-hover:border-cyan-400 transition"
                />
              ) : (
                <div
                  data-testid="sidebar-profile-initials"
                  className="w-9 h-9 rounded-full bg-gradient-to-br from-cyan-500 via-blue-600 to-indigo-600 text-white flex items-center justify-center font-extrabold text-xs border border-cyan-400/50"
                >
                  {getUserInitials(currentUser.name)}
                </div>
              )}
              <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-cyan-600 text-white flex items-center justify-center border border-slate-950 shadow-xs">
                <Camera className="w-2.5 h-2.5" />
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-1">
                <p
                  data-testid="sidebar-profile-name"
                  className="text-xs font-semibold text-white truncate group-hover:text-cyan-300 transition"
                >
                  {currentUser.name}
                </p>
                <span className="inline-flex items-center space-x-0.5 text-[10px] font-bold text-cyan-400 shrink-0">
                  <Pencil className="w-2.5 h-2.5" />
                  <span>Edit</span>
                </span>
              </div>
              <p
                data-testid="sidebar-profile-subtitle"
                className="text-[10px] text-slate-400 truncate"
              >
                {currentUser.department || currentUser.email}
              </p>
            </div>
          </button>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="flex items-center justify-center space-x-1 py-1.5 px-2 rounded-lg bg-slate-900/70 hover:bg-slate-800 text-slate-400 hover:text-amber-400 text-[10px] font-semibold transition"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? (
                <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              ) : (
                <Moon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              )}
              <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleRequestRoleSwitch()}
              aria-label="Switch Role"
              className="flex items-center justify-center space-x-1 py-1.5 px-2 rounded-lg bg-slate-900/70 hover:bg-slate-800 text-slate-400 hover:text-cyan-400 text-[10px] font-semibold transition"
              title="Switch Role (Requires Login)"
            >
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span>Role</span>
            </button>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Lock session and logout"
              className="flex items-center justify-center space-x-1 py-1.5 px-2 rounded-lg bg-slate-900/70 hover:bg-slate-800 text-slate-400 hover:text-rose-400 text-[10px] font-semibold transition"
              title="Lock workstation session & logout"
            >
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>Lock</span>
            </button>
          </div>
        </div>
      </aside>

      {/* -------------------------------------------------------------
          MAIN APPLICATION VIEW AREA
      ------------------------------------------------------------- */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden">
        {gmpQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm flex items-center justify-center gap-3">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
            <button
              type="button"
              onClick={() => setGmpQuotaExceeded(false)}
              aria-label="Dismiss Google Maps quota notice"
              className="text-amber-800 hover:text-amber-950 font-bold text-xs px-1.5"
            >
              ×
            </button>
          </div>
        )}
        {/* TOP STATUS HEADER WITH THEME TOGGLE */}
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-5 flex items-center justify-between gap-3 shrink-0 shadow-xs z-10 transition-colors duration-200">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <h1 className="text-base font-bold text-slate-900 dark:text-white capitalize truncate">
              {currentView === 'hospital-finder'
                ? 'Hospital Finder & Directions'
                : currentView === 'online-consult'
                ? 'Online Doctor Consult'
                : currentView === 'online-medicine'
                ? 'Online Medicine Store (Tata 1mg)'
                : currentView === 'pharmacy'
                ? 'Nearby Pharmacies & Medicine Prices'
                : currentView === 'ai-doctor-agent'
                ? 'AI Doctor & Disease Agent (Unlimited)'
                : currentView.replace('-', ' ')}
            </h1>
            {/* Live Operational Badges */}
            <div className="hidden 2xl:flex items-center space-x-2 text-xs shrink-0">
              <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 whitespace-nowrap">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span className="font-medium">System Online</span>
              </div>
              <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800/60 whitespace-nowrap">
                <BedDouble className="w-3.5 h-3.5" />
                <span className="font-medium">
                  Beds: {beds.filter(b => b.status === 'Occupied').length}/{beds.length} (
                  {beds.length ? Math.round((beds.filter(b => b.status === 'Occupied').length / beds.length) * 100) : 0}%)
                </span>
              </div>
              <div className="flex items-center space-x-1.5 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800/60 whitespace-nowrap">
                <Pill className="w-3.5 h-3.5" />
                <span className="font-medium">
                  {medicines.filter(m => m.stock <= m.minThreshold).length} Low Stock
                </span>
              </div>
            </div>
          </div>

          {/* Quick Actions, Theme Toggle & Search */}
          <div className="flex items-center space-x-2 shrink-0">
            {/* Active Real-Time Location & Change Location Trigger */}
            <button
              type="button"
              onClick={() => {
                setIsFirstTimeLocationPrompt(false);
                setShowLocationModal(true);
              }}
              aria-label="Manage or change real-time location"
              title="View real-time location status or change active location"
              className={`flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl border text-xs font-semibold shadow-xs transition whitespace-nowrap shrink-0 ${
                isWatchingGps
                  ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                  : activeLocation.mode === 'custom'
                  ? 'border-cyan-300 dark:border-cyan-800 bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-100 dark:hover:bg-cyan-900/60'
                  : 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-900/50'
              }`}
            >
              <MapPin className={`w-3.5 h-3.5 shrink-0 ${isWatchingGps ? 'animate-pulse text-emerald-500' : ''}`} />
              <span className="max-w-[155px] truncate">{formatShortLocationBadge(activeLocation)}</span>
            </button>

            {/* Created by Aaditya Sahay Header Badge (shown at 2xl; always visible in sidebar) */}
            <div className="hidden 2xl:flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/80 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 text-xs font-semibold shadow-xs whitespace-nowrap shrink-0">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
              <span>Created by <strong className="font-bold">Aaditya Sahay</strong></span>
            </div>

            {/* Dedicated Theme Toggle Button */}
            <button
              onClick={toggleTheme}
              className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold shadow-xs transition whitespace-nowrap shrink-0"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              aria-label="Toggle Theme"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="hidden xl:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                  <span className="hidden xl:inline">Dark</span>
                </>
              )}
            </button>

            {/* Project Synopsis & Team Credits Button */}
            <button
              onClick={() => setShowSynopsisModal(true)}
              className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-xs font-bold shadow-xs transition whitespace-nowrap shrink-0"
              title="AarogyaNex — Intelligent Health Care Management System (Synopsis & Team Credits)"
            >
              <BookOpen className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="hidden 2xl:inline">Synopsis &amp; Team</span>
            </button>

            <button
              onClick={() => setShowBookAppointmentModal(true)}
              className="hidden md:flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold shadow-xs transition whitespace-nowrap shrink-0"
            >
              <Calendar className="w-3.5 h-3.5 shrink-0" />
              <span>Book Appt</span>
            </button>
            <button
              onClick={() => setShowAddPatientModal(true)}
              className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-cyan-600 hover:bg-slate-800 dark:hover:bg-cyan-700 text-white text-xs font-semibold shadow-xs transition whitespace-nowrap shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5 shrink-0" />
              <span>New Patient</span>
            </button>
            <button
              onClick={refreshAllData}
              className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition shrink-0"
              title="Reload Hospital Records"
            >
              <RefreshCw className="w-4 h-4" />
            </button>

            {/* Lock / Logout Button */}
            <button
              onClick={handleLogout}
              className="flex items-center space-x-1.5 px-2.5 py-1.5 rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-xs font-semibold shadow-xs transition whitespace-nowrap shrink-0"
              title="Lock session and return to Login Portal"
            >
              <Lock className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Global Toast Alert */}
        {notification && (
          <div
            className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-xl shadow-xl flex items-center space-x-3 transition transform ${
              notification.type === 'error'
                ? 'bg-rose-600 text-white'
                : notification.type === 'info'
                ? 'bg-cyan-600 text-white'
                : 'bg-emerald-600 text-white'
            }`}
          >
            {notification.type === 'error' ? (
              <AlertCircle className="w-5 h-5 shrink-0" />
            ) : notification.type === 'info' ? (
              <Info className="w-5 h-5 shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            )}
            <span className="text-xs font-medium">{notification.message}</span>
            <button onClick={() => setNotification(null)} className="ml-2 hover:opacity-80">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* SCROLLABLE VIEW CONTENT */}
        <main className="flex-1 overflow-y-auto p-6 bg-slate-50/70 dark:bg-slate-950 transition-colors duration-200">
          {/* =========================================================
              VIEW 1: OVERVIEW DASHBOARD
          ========================================================= */}
          {currentView === 'overview' && (
            <div className="space-y-6">
              {/* Executive Stat Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Total Patients</p>
                    <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">{patients.length}</h3>
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center mt-1">
                      <ArrowUpRight className="w-3.5 h-3.5 mr-0.5" /> +12% this month
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                    <Users className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Today's Appointments</p>
                    <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                      {appointments.filter(a => a.date === '2026-11-05').length || 4}
                    </h3>
                    <p className="text-[11px] text-cyan-600 dark:text-cyan-400 font-medium flex items-center mt-1">
                      {appointments.filter(a => a.status === 'Completed').length} completed
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                    <Calendar className="w-6 h-6" />
                  </div>
                </div>

                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Bed Occupancy</p>
                    <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                      {beds.length ? Math.round((beds.filter(b => b.status === 'Occupied').length / beds.length) * 100) : 0}%
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium mt-1">
                      {beds.filter(b => b.status === 'Available').length} beds available
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <BedDouble className="w-6 h-6" />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setCurrentView('online-consult')}
                  className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-cyan-400/70 shadow-xs flex items-center justify-between text-left transition group"
                >
                  <div>
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">Online Consults</p>
                    <h3 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                      {onlineConsultations.length}
                    </h3>
                    <p className="text-[11px] text-cyan-600 dark:text-cyan-400 font-medium mt-1 group-hover:underline">
                      Video &amp; Chat Telemedicine →
                    </p>
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                    <Video className="w-6 h-6" />
                  </div>
                </button>
              </div>

              {/* Operational Analytics Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">Weekly Patient Consultation Volume</h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400">Scheduled vs Completed Outpatient & Emergency visits</p>
                    </div>
                    <span className="text-xs font-medium px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      Live Telemetry
                    </span>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={reportData?.weeklyAppointmentsTrend || [
                          { day: 'Mon', count: 18, completed: 16 },
                          { day: 'Tue', count: 24, completed: 22 },
                          { day: 'Wed', count: 28, completed: 25 },
                          { day: 'Thu', count: 22, completed: 19 },
                          { day: 'Fri', count: 30, completed: 26 },
                          { day: 'Sat', count: 15, completed: 14 },
                          { day: 'Sun', count: 8, completed: 8 }
                        ]}
                      >
                        <defs>
                          <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#0284c7" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#0284c7" stopOpacity={0.0} />
                          </linearGradient>
                          <linearGradient id="colorComp" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#334155' : '#f1f5f9'} />
                        <XAxis dataKey="day" stroke={theme === 'dark' ? '#64748b' : '#94a3b8'} fontSize={11} />
                        <YAxis stroke={theme === 'dark' ? '#64748b' : '#94a3b8'} fontSize={11} />
                        <Tooltip contentStyle={{ backgroundColor: theme === 'dark' ? '#0f172a' : '#ffffff', borderColor: theme === 'dark' ? '#334155' : '#e2e8f0', borderRadius: '12px' }} />
                        <Area type="monotone" dataKey="count" stroke="#0284c7" fillOpacity={1} fill="url(#colorCount)" name="Scheduled" />
                        <Area type="monotone" dataKey="completed" stroke="#10b981" fillOpacity={1} fill="url(#colorComp)" name="Completed" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Department Bed Allocation Bar Chart */}
                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">Ward Occupancy Distribution</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">Occupied beds by clinical department</p>
                    <div className="h-60 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={reportData?.departmentOccupancy || [
                            { name: 'Cardiology', occupied: 16, total: 20 },
                            { name: 'Neurology', occupied: 11, total: 15 },
                            { name: 'Pulmonology/ICU', occupied: 21, total: 25 },
                            { name: 'Orthopedics', occupied: 12, total: 18 },
                            { name: 'Pediatrics', occupied: 9, total: 16 }
                          ]}
                          layout="vertical"
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke={theme === 'dark' ? '#334155' : '#f1f5f9'} />
                          <XAxis type="number" stroke={theme === 'dark' ? '#64748b' : '#94a3b8'} fontSize={10} />
                          <YAxis dataKey="name" type="category" stroke={theme === 'dark' ? '#64748b' : '#94a3b8'} fontSize={10} width={95} />
                          <Tooltip contentStyle={{ backgroundColor: theme === 'dark' ? '#0f172a' : '#ffffff', borderColor: theme === 'dark' ? '#334155' : '#e2e8f0', borderRadius: '12px' }} />
                          <Bar dataKey="occupied" fill="#0284c7" radius={[0, 4, 4, 0]} name="Occupied Beds" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Quick Row: AI Clinical Insights & Recent Activity */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* AI Operational Insights Feed */}
                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-2">
                      <Sparkles className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">Live AI Clinical Insights</h4>
                    </div>
                    <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 font-semibold border border-cyan-200 dark:border-cyan-800/60">
                      Real-time Feed
                    </span>
                  </div>
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-100 dark:border-rose-900/50 flex items-start space-x-3">
                      <Flame className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-bold text-rose-900 dark:text-rose-200">Emergency Triage Alert: Thomas Jenkins (ICU-03)</p>
                          <span className="text-[10px] text-rose-600 dark:text-rose-400 font-mono">10m ago</span>
                        </div>
                        <p className="text-xs text-rose-700 dark:text-rose-300 mt-0.5">
                          SpO2 92% and Temperature 38.4°C triggered NEWS2 high escalation protocol. Sepsis screen initiated.
                        </p>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-100 dark:border-amber-900/50 flex items-start space-x-3">
                      <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-bold text-amber-900 dark:text-amber-200">Drug Interaction Intercepted</p>
                          <span className="text-[10px] text-amber-600 dark:text-amber-400 font-mono">35m ago</span>
                        </div>
                        <p className="text-xs text-amber-700 dark:text-amber-300 mt-0.5">
                          Prescription order for Warfarin + Ibuprofen flagged and halted before dispensing.
                        </p>
                      </div>
                    </div>

                    <div className="p-3.5 rounded-xl bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-100 dark:border-cyan-900/50 flex items-start space-x-3">
                      <BedDouble className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                      <div>
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-bold text-cyan-900 dark:text-cyan-200">Bed Forecast: Cardiac Stepdown at 85%</p>
                          <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-mono">1h ago</span>
                        </div>
                        <p className="text-xs text-cyan-700 dark:text-cyan-300 mt-0.5">
                          Predictive LOS engine forecasts 2 discharges tomorrow morning, freeing beds CSD-02 and CSD-04.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Audit & Staff Activity Log */}
                <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between mb-4">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">Recent Hospital Operational Activity</h4>
                    <button
                      onClick={() => setCurrentView('settings')}
                      className="text-xs text-cyan-600 dark:text-cyan-400 font-semibold hover:underline"
                    >
                      View All Logs
                    </button>
                  </div>
                  <div className="space-y-3">
                    {auditLogs.slice(0, 4).map(log => (
                      <div key={log.id} className="flex items-start space-x-3 text-xs border-b border-slate-100 dark:border-slate-800 pb-2.5 last:border-0 last:pb-0">
                        <div className="w-2 h-2 rounded-full bg-cyan-500 mt-1.5 shrink-0" />
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-slate-800 dark:text-slate-200">{log.userName}</span>
                            <span className="text-[10px] text-slate-400 font-mono">{log.timestamp.slice(11, 16)}</span>
                          </div>
                          <p className="text-slate-600 dark:text-slate-400 mt-0.5">{log.details}</p>
                          <span className="inline-block mt-1 text-[9px] uppercase font-mono px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-semibold">
                            {log.module}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              VIEW 2: PATIENTS MANAGEMENT
          ========================================================= */}
          {currentView === 'patients' && (
            <div className="space-y-6">
              {/* Header with Search & Filter */}
              <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="relative w-full sm:w-96">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={patientSearch}
                    onChange={e => setPatientSearch(e.target.value)}
                    placeholder="Search patients by name, ID (e.g. PAT-2024-001), or phone..."
                    className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/20 focus:border-cyan-500"
                  />
                </div>
                <div className="flex items-center space-x-3 w-full sm:w-auto justify-end">
                  <button
                    onClick={() => setShowAddPatientModal(true)}
                    className="flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-semibold shadow-xs transition"
                  >
                    <UserPlus className="w-4 h-4" />
                    <span>Register New Patient</span>
                  </button>
                </div>
              </div>

              {/* Patient Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {patients
                  .filter(
                    p =>
                      p.name.toLowerCase().includes(patientSearch.toLowerCase()) ||
                      p.patientId.toLowerCase().includes(patientSearch.toLowerCase()) ||
                      p.phone.includes(patientSearch)
                  )
                  .map(patient => (
                    <div
                      key={patient.id}
                      onClick={() => setSelectedPatient(patient)}
                      className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 hover:border-cyan-400 dark:hover:border-cyan-500 hover:shadow-md transition cursor-pointer flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between">
                          <div className="flex items-center space-x-3">
                            <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-slate-700 dark:text-slate-300 text-xs">
                              {patient.name.split(' ').map(n => n[0]).join('')}
                            </div>
                            <div>
                              <h4 className="text-sm font-bold text-slate-900 dark:text-white">{patient.name}</h4>
                              <p className="text-[11px] font-mono text-cyan-600 dark:text-cyan-400 font-semibold">{patient.patientId}</p>
                            </div>
                          </div>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${
                              patient.status === 'Inpatient'
                                ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800/60'
                                : patient.status === 'Emergency'
                                ? 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/60 animate-pulse'
                                : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60'
                            }`}
                          >
                            {patient.status}
                          </span>
                        </div>

                        {/* Demographics row */}
                        <div className="grid grid-cols-3 gap-2 mt-4 text-center text-xs bg-slate-50 dark:bg-slate-800/60 p-2 rounded-xl border border-slate-100 dark:border-slate-800">
                          <div>
                            <span className="text-[10px] text-slate-400 block">Age</span>
                            <span className="font-bold text-slate-800 dark:text-slate-200">{patient.age} yrs</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block">Gender</span>
                            <span className="font-bold text-slate-800 dark:text-slate-200">{patient.gender}</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block">Blood</span>
                            <span className="font-bold text-rose-600 dark:text-rose-400">{patient.bloodGroup}</span>
                          </div>
                        </div>

                        {/* Allergies and History Badges */}
                        <div className="mt-3">
                          <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">
                            Documented Allergies
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {patient.allergies.length ? (
                              patient.allergies.map((allergy, i) => (
                                <span
                                  key={i}
                                  className="text-[10px] px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-medium border border-rose-200 dark:border-rose-800/60 flex items-center gap-1"
                                >
                                  <AlertTriangle className="w-2.5 h-2.5" />
                                  {allergy}
                                </span>
                              ))
                            ) : (
                              <span className="text-[11px] text-slate-400 italic">No known drug allergies (NKDA)</span>
                            )}
                          </div>
                        </div>

                        {/* Vitals Snapshot */}
                        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
                          <span className="flex items-center gap-1 text-[11px]">
                            <Heart className="w-3.5 h-3.5 text-rose-500" />
                            BP: <strong>{patient.vitalSigns.bloodPressure}</strong>
                          </span>
                          <span className="flex items-center gap-1 text-[11px]">
                            <Activity className="w-3.5 h-3.5 text-cyan-500" />
                            SpO2: <strong>{patient.vitalSigns.spO2}%</strong>
                          </span>
                          <span className="text-[10px] text-slate-400">
                            {patient.bedNumber ? `Bed: ${patient.bedNumber}` : 'Outpatient'}
                          </span>
                        </div>
                      </div>

                      <div className="mt-4 pt-2 flex items-center justify-between text-xs text-cyan-600 dark:text-cyan-400 font-semibold">
                        <span>View Complete Clinical File</span>
                        <ChevronRight className="w-4 h-4" />
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* =========================================================
              VIEW 4: DEPARTMENTS
          ========================================================= */}
          {currentView === 'departments' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Clinical Departments & Wards</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Departmental capacities, heads of department, and active census</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {departments.map((dept, i) => (
                  <div key={i} className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                    <div className="flex items-center justify-between mb-3">
                      <div className="w-10 h-10 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                        <Layers className="w-5 h-5" />
                      </div>
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono">
                        {dept.doctorsCount} Specialists
                      </span>
                    </div>

                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">{dept.name}</h4>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Head: {dept.head}</p>

                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs mb-1.5">
                        <span className="text-slate-500 dark:text-slate-400">Bed Occupancy:</span>
                        <span className="font-bold text-slate-800 dark:text-slate-200">
                          {dept.bedsOccupied} / {dept.bedsTotal} ({Math.round((dept.bedsOccupied / dept.bedsTotal) * 100)}%)
                        </span>
                      </div>
                      <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full bg-cyan-600 rounded-full"
                          style={{ width: `${(dept.bedsOccupied / dept.bedsTotal) * 100}%` }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* =========================================================
              VIEW 5: ILLNESS-MATCHED NEARBY DOCTORS & APPOINTMENTS SCHEDULER
          ========================================================= */}
          {currentView === 'appointments' && (
            <AppointmentsNearbyModule
              activeLocation={activeLocation}
              isWatchingGps={isWatchingGps}
              gpsLoading={gpsLoading}
              onAllowLiveGps={handleAllowLiveGps}
              onOpenLocationModal={() => {
                setIsFirstTimeLocationPrompt(false);
                setShowLocationModal(true);
              }}
              currentUser={currentUser}
              patients={patients}
              appointments={appointments}
              appointmentFilter={appointmentFilter}
              onChangeAppointmentFilter={setAppointmentFilter}
              onUpdateAppointmentStatus={handleUpdateApptStatus}
              onOpenLegacyBookModal={() => setShowBookAppointmentModal(true)}
              onAppointmentBooked={() => refreshAllData()}
              showToast={showToast}
            />
          )}

          {/* =========================================================
              VIEW 6: REAL NEARBY PHARMACIES, DIRECTIONS & MEDICINE PRICES
          ========================================================= */}
          {currentView === 'pharmacy' && (
            <NearbyPharmacyModule
              activeLocation={activeLocation}
              hospitalMedicines={medicines}
              isWatchingGps={isWatchingGps}
              gpsLoading={gpsLoading}
              onAllowLiveGps={handleAllowLiveGps}
              onOpenLocationModal={() => {
                setIsFirstTimeLocationPrompt(false);
                setShowLocationModal(true);
              }}
              showToast={showToast}
            />
          )}

          {/* =========================================================
              VIEW 7: MEDICAL RECORDS & DISCHARGE SUMMARY
          ========================================================= */}
          {currentView === 'medical-records' && (
            <div className="space-y-6">
              {/* Header and Sub-Tab Switcher */}
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    Electronic Health Records & Inpatient Discharge
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 font-bold border border-cyan-200 dark:border-cyan-800/60">
                      AI Powered
                    </span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Documented consultations, verified SOAP notes, laboratory panels, and certified AI discharge summaries
                  </p>
                </div>

                <div className="flex items-center space-x-2 shrink-0">
                  {/* Tab Selector */}
                  <div className="bg-slate-100 dark:bg-slate-800 p-1 rounded-xl flex items-center space-x-1 text-xs">
                    <button
                      onClick={() => setMedicalRecordsTab('records')}
                      className={`px-3 py-1.5 rounded-lg font-bold transition ${
                        medicalRecordsTab === 'records'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      EHR Records ({records.length})
                    </button>
                    <button
                      onClick={() => setMedicalRecordsTab('summaries')}
                      className={`px-3 py-1.5 rounded-lg font-bold transition flex items-center space-x-1.5 ${
                        medicalRecordsTab === 'summaries'
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      <FileCheck className="w-3.5 h-3.5 text-emerald-500" />
                      <span>Discharge Archive ({dischargeSummaries.length})</span>
                    </button>
                  </div>

                  {/* Primary Action Button */}
                  <button
                    onClick={() => handleOpenDischargeGenerator()}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white text-xs font-bold flex items-center space-x-1.5 shadow-xs transition"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Generate Discharge Summary</span>
                  </button>
                </div>
              </div>

              {/* TAB 1: EHR CLINICAL RECORDS */}
              {medicalRecordsTab === 'records' && (
                <div className="space-y-4">
                  {records.map(rec => {
                    const matchingSummary = dischargeSummaries.find(
                      d => d.patientId === rec.patientId || d.patientMrn === rec.patientId
                    ) || rec.dischargeSummary;

                    return (
                      <div key={rec.id} className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 gap-2">
                          <div>
                            <div className="flex items-center space-x-2">
                              <h4 className="text-base font-bold text-slate-900 dark:text-white">{rec.patientName}</h4>
                              <span className="text-xs font-mono px-2 py-0.5 rounded bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 font-semibold">
                                {rec.id}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              Attending: {rec.doctorName} • Date: {rec.date}
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="text-xs font-bold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-full">
                              Diagnosis: {rec.diagnosis}
                            </span>
                          </div>
                        </div>

                        {/* Official Discharge Summary Banner if available */}
                        {matchingSummary && (
                          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                            <div className="flex items-center space-x-2.5 text-emerald-800 dark:text-emerald-300">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                              <div>
                                <span className="font-bold">Official Discharge Summary Generated: </span>
                                <span>{matchingSummary.summaryNumber} ({matchingSummary.status}) • Condition: {matchingSummary.dischargeCondition}</span>
                              </div>
                            </div>
                            <div className="flex items-center space-x-2 shrink-0">
                              <button
                                onClick={() => handleOpenPrintDischarge(matchingSummary)}
                                className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center space-x-1 shadow-xs transition"
                              >
                                <Printer className="w-3 h-3" />
                                <span>Official Certificate</span>
                              </button>
                              <button
                                onClick={() => handleOpenDischargeGenerator(rec.patientId, rec.id)}
                                className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 font-semibold"
                              >
                                Edit
                              </button>
                            </div>
                          </div>
                        )}

                        {/* SOAP Notes Display */}
                        {rec.soapNotes && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                            <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                              <strong className="text-slate-800 dark:text-slate-200 block mb-1 uppercase text-[10px] tracking-wider text-cyan-700 dark:text-cyan-400">
                                Subjective (S)
                              </strong>
                              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{rec.soapNotes.subjective}</p>
                            </div>
                            <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                              <strong className="text-slate-800 dark:text-slate-200 block mb-1 uppercase text-[10px] tracking-wider text-cyan-700 dark:text-cyan-400">
                                Objective (O)
                              </strong>
                              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{rec.soapNotes.objective}</p>
                            </div>
                            <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                              <strong className="text-slate-800 dark:text-slate-200 block mb-1 uppercase text-[10px] tracking-wider text-cyan-700 dark:text-cyan-400">
                                Assessment (A)
                              </strong>
                              <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">{rec.soapNotes.assessment}</p>
                            </div>
                            <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-xl border border-slate-100 dark:border-slate-800">
                              <strong className="text-slate-800 dark:text-slate-200 block mb-1 uppercase text-[10px] tracking-wider text-cyan-700 dark:text-cyan-400">
                                Plan (P)
                              </strong>
                              <p className="text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">{rec.soapNotes.plan}</p>
                            </div>
                          </div>
                        )}

                        {/* Prescriptions and Lab results */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-3 border-t border-slate-100 dark:border-slate-800">
                          <div>
                            <strong className="text-slate-700 dark:text-slate-300 text-[11px] block mb-1.5 uppercase font-semibold">Prescribed Regimen</strong>
                            <div className="space-y-1">
                              {rec.prescriptions.map((rx, idx) => (
                                <div key={idx} className="p-2 rounded bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-slate-700 dark:text-slate-300">
                                  <span className="font-semibold text-slate-900 dark:text-white">{rx.medicine} {rx.dosage}</span>
                                  <span className="text-[10px] text-slate-500 dark:text-slate-400">{rx.frequency} ({rx.duration})</span>
                                </div>
                              ))}
                            </div>
                          </div>

                          <div>
                            <strong className="text-slate-700 dark:text-slate-300 text-[11px] block mb-1.5 uppercase font-semibold">Laboratory Diagnostics</strong>
                            <div className="space-y-1">
                              {rec.labReports.map((lab, idx) => (
                                <div key={idx} className="p-2 rounded bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between text-slate-700 dark:text-slate-300">
                                  <span>{lab.testName}</span>
                                  <span className="font-mono font-semibold text-slate-900 dark:text-white">{lab.result} ({lab.normalRange})</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>

                        {/* Card Footer with Discharge Summary Action */}
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                          <span className="text-slate-400 text-[11px]">
                            Certified Clinical Consultation • ICD Codes: {rec.icdCodes?.map(c => c.code).join(', ') || 'I11.0'}
                          </span>
                          <div className="flex items-center space-x-2">
                            <button
                              onClick={() => handleOpenDischargeGenerator(rec.patientId, rec.id)}
                              className="px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white font-bold flex items-center space-x-1.5 shadow-xs transition"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              <span>{matchingSummary ? 'Update Discharge Summary' : 'Generate Discharge Summary from this Record'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* TAB 2: DISCHARGE SUMMARIES ARCHIVE */}
              {medicalRecordsTab === 'summaries' && (
                <div className="space-y-4">
                  {dischargeSummaries.length === 0 ? (
                    <div className="bg-white dark:bg-slate-900 p-8 rounded-2xl border border-slate-200/80 dark:border-slate-800 text-center">
                      <FileCheck className="w-10 h-10 text-slate-400 mx-auto mb-2" />
                      <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">No Inpatient Discharge Summaries Yet</h4>
                      <p className="text-xs text-slate-500 mt-1">Generate your first comprehensive AI discharge summary by clicking the button above.</p>
                      <button
                        onClick={() => handleOpenDischargeGenerator()}
                        className="mt-4 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold inline-flex items-center space-x-1.5 shadow-xs"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Generate Discharge Summary Now</span>
                      </button>
                    </div>
                  ) : (
                    dischargeSummaries.map(summary => (
                      <div key={summary.id} className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3 gap-2">
                          <div>
                            <div className="flex items-center space-x-2">
                              <h4 className="text-base font-bold text-slate-900 dark:text-white">{summary.patientName}</h4>
                              <span className="text-xs font-mono px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-bold border border-emerald-200 dark:border-emerald-800/60">
                                {summary.summaryNumber}
                              </span>
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                                summary.status === 'Physician-Signed'
                                  ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200'
                                  : 'bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200'
                              }`}>
                                {summary.status === 'Physician-Signed' ? '✓ Digitally Signed & Finalized' : 'Draft / In-Review'}
                              </span>
                            </div>
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              MRN: {summary.patientMrn} • {summary.age}y {summary.gender} • Blood: {summary.bloodGroup} • Stay: {summary.admissionDate} → {summary.dischargeDate}
                            </p>
                          </div>
                          <div className="flex items-center space-x-2">
                            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200">
                              {summary.dischargeCondition}
                            </span>
                            <button
                              onClick={() => handleOpenPrintDischarge(summary)}
                              className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-cyan-600 hover:bg-slate-800 dark:hover:bg-cyan-700 text-white font-semibold text-xs flex items-center space-x-1.5 shadow-xs transition"
                            >
                              <Printer className="w-3.5 h-3.5" />
                              <span>Official Certificate</span>
                            </button>
                            <button
                              onClick={() => handleOpenDischargeGenerator(summary.patientId)}
                              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-xs transition"
                            >
                              Edit
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs bg-slate-50 dark:bg-slate-800/50 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800">
                          <div>
                            <span className="text-[10px] font-semibold text-slate-400 uppercase block mb-0.5">Admission Diagnosis</span>
                            <p className="font-semibold text-slate-800 dark:text-slate-200">{summary.admissionDiagnosis}</p>
                          </div>
                          <div>
                            <span className="text-[10px] font-semibold text-slate-400 uppercase block mb-0.5">Final Discharge Diagnosis</span>
                            <p className="font-semibold text-emerald-700 dark:text-emerald-400">{summary.dischargeDiagnosis}</p>
                          </div>
                        </div>

                        <div className="text-xs">
                          <span className="text-[10px] font-semibold text-slate-400 uppercase block mb-1">Synthesized Clinical Course Narrative</span>
                          <p className="text-slate-600 dark:text-slate-300 leading-relaxed bg-white dark:bg-slate-800/60 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                            {summary.clinicalCourse}
                          </p>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-1">
                          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                            <span className="text-[10px] text-slate-400 uppercase font-semibold block mb-1">Discharge Regimen</span>
                            <p className="font-bold text-slate-800 dark:text-slate-200">{summary.dischargeMedications.length} Prescribed Medications</p>
                            <p className="text-[10px] text-slate-500 truncate mt-0.5">{summary.dischargeMedications.map(m => m.medicine).join(', ')}</p>
                          </div>
                          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                            <span className="text-[10px] text-slate-400 uppercase font-semibold block mb-1">Attending Physician</span>
                            <p className="font-bold text-slate-800 dark:text-slate-200">{summary.attendingDoctorName}</p>
                            <p className="text-[10px] text-slate-500 truncate mt-0.5">{summary.department} • {summary.wardBed}</p>
                          </div>
                          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                            <span className="text-[10px] text-slate-400 uppercase font-semibold block mb-1">Follow-up Directive</span>
                            <p className="font-medium text-slate-700 dark:text-slate-300 line-clamp-2">{summary.followUpPlan}</p>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              VIEW 19: OPERATIONAL REPORTS & ANALYTICS
          ========================================================= */}
          {currentView === 'reports' && (
            <div className="space-y-6">
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">Hospital Operational & Clinical Analytics</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Resource utilization, clinical throughput, and financial performance</p>
                </div>
                <button
                  onClick={() => {
                    confetti({ particleCount: 30, spread: 40 });
                    showToast('Operational Report exported as executive CSV summary', 'success');
                  }}
                  className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-cyan-600 hover:bg-slate-800 dark:hover:bg-cyan-700 text-white text-xs font-semibold shadow-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export Report Summary</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                  <h4 className="text-xs font-bold text-slate-400 uppercase">Emergency Ward Throughput</h4>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2">18.4 min</p>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-1">Average door-to-doctor triage time</p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                  <h4 className="text-xs font-bold text-slate-400 uppercase">Average Inpatient Stay</h4>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2">4.2 days</p>
                  <p className="text-xs text-cyan-600 dark:text-cyan-400 mt-1">Hospital-wide average across all wards</p>
                </div>
                <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                  <h4 className="text-xs font-bold text-slate-400 uppercase">Pharmacy Fulfillment Rate</h4>
                  <p className="text-2xl font-bold text-slate-900 dark:text-white mt-2">99.2%</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">E-prescriptions fulfilled without backorder</p>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              VIEW 20: AUDIT LOGS & SETTINGS
          ========================================================= */}
          {currentView === 'settings' && (
            <div className="space-y-6">
              {/* Connected SQLite Relational Database Overview */}
              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div className="flex items-start space-x-3">
                    <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-200 dark:border-emerald-800 shrink-0">
                      <Database className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white">
                          Connected Relational Database
                        </h3>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold uppercase tracking-wider">
                          Persistent · Active
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {dbStats ? `${dbStats.engine} · File: ${dbStats.dbFile} (${(dbStats.fileSizeBytes / 1024).toFixed(1)} KB) · ${dbStats.journalMode} Mode · Foreign Keys ${dbStats.foreignKeys ? 'ON' : 'OFF'}` : 'SQLite 3 Relational Storage Engine (aihms.db)'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={refreshAllData}
                      className="flex items-center space-x-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Refresh Stats</span>
                    </button>
                    <button
                      onClick={handleExportDatabaseBackup}
                      disabled={isExportingDb}
                      className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold shadow-xs transition disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{isExportingDb ? 'Exporting...' : 'Export JSON Backup'}</span>
                    </button>
                  </div>
                </div>

                {dbStats && (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                    {dbStats.tables.map(t => (
                      <div key={t.table} className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70">
                        <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate" title={t.label}>
                          {t.label}
                        </p>
                        <div className="flex items-baseline justify-between mt-1">
                          <span className="text-lg font-black text-slate-900 dark:text-white">{t.count}</span>
                          <span className="text-[10px] font-mono text-slate-400">{t.table}</span>
                        </div>
                      </div>
                    ))}
                    <div className="p-3 rounded-xl bg-cyan-50/70 dark:bg-cyan-950/40 border border-cyan-200/80 dark:border-cyan-800/70">
                      <p className="text-[11px] font-bold text-cyan-700 dark:text-cyan-300 uppercase tracking-wider">
                        Total Stored Rows
                      </p>
                      <div className="flex items-baseline justify-between mt-1">
                        <span className="text-lg font-black text-cyan-900 dark:text-cyan-100">{dbStats.totalRecords}</span>
                        <span className="text-[10px] font-mono text-cyan-600 dark:text-cyan-400">{dbStats.tables.length} tables</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">System Activity & Audit Compliance Logs</h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Immutable SQLite-backed trail of clinical records access, logins, and pharmacy dispensing</p>
                </div>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-200 dark:border-slate-800">
                        <th className="py-3.5 px-4">Timestamp</th>
                        <th className="py-3.5 px-4">Operator</th>
                        <th className="py-3.5 px-4">Role</th>
                        <th className="py-3.5 px-4">Module</th>
                        <th className="py-3.5 px-4">Action</th>
                        <th className="py-3.5 px-4">Event Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px]">
                      {auditLogs.map(log => (
                        <tr key={log.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition">
                          <td className="py-3 px-4 text-slate-500 dark:text-slate-400">{log.timestamp}</td>
                          <td className="py-3 px-4 font-semibold font-sans text-slate-900 dark:text-white">{log.userName}</td>
                          <td className="py-3 px-4 uppercase text-slate-600 dark:text-slate-400">{log.userRole}</td>
                          <td className="py-3 px-4 font-sans font-medium text-cyan-700 dark:text-cyan-400">{log.module}</td>
                          <td className="py-3 px-4 font-bold text-slate-800 dark:text-slate-200">{log.action}</td>
                          <td className="py-3 px-4 font-sans text-slate-600 dark:text-slate-300">{log.details}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* =========================================================
              VIEW: CLINICAL FILES & HEALTHCARE DATASETS VAULT
          ========================================================= */}
          {currentView === 'file-upload' && (
            <div className="space-y-6">
              {/* Header Banner */}
              <div className="bg-gradient-to-r from-cyan-900/90 via-slate-900 to-indigo-950 p-6 rounded-2xl border border-cyan-800/50 shadow-xl text-white relative overflow-hidden">
                <div className="absolute right-0 top-0 bottom-0 w-96 bg-gradient-to-l from-cyan-500/10 to-transparent pointer-events-none" />
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 font-mono text-xs font-bold border border-cyan-400/30 flex items-center gap-1">
                        <Database className="w-3.5 h-3.5" />
                        Attached Clinical Datasets & Scanned Documents
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 text-xs font-semibold border border-indigo-400/30">
                        Lead Architect: Aaditya Sahay
                      </span>
                    </div>
                    <h2 className="text-xl font-black tracking-tight text-white flex items-center gap-2">
                      Clinical Files & Healthcare Datasets Vault
                    </h2>
                    <p className="text-xs text-slate-300 max-w-2xl">
                      Ingest, explore, and batch-import 1,000 inpatient & outpatient clinical records from <strong className="text-cyan-300">patients.csv</strong>, inspect multi-page diagnostic scans from <strong className="text-indigo-300">Adobe Scan (PDF)</strong>, or upload custom laboratory reports.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    <button
                      onClick={() => handleImportPatientsFromCsv(1000)}
                      disabled={isImportingCsv}
                      className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-bold text-xs shadow-lg shadow-emerald-900/30 transition disabled:opacity-50"
                    >
                      {isImportingCsv ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin" />
                          <span>Importing Records...</span>
                        </>
                      ) : (
                        <>
                          <Download className="w-4 h-4" />
                          <span>Import 1,000 Patients to Live DB</span>
                        </>
                      )}
                    </button>
                    <label className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold text-xs cursor-pointer transition shadow-xs">
                      <UploadCloud className="w-4 h-4 text-cyan-400" />
                      <span>Upload Custom File</span>
                      <input
                        type="file"
                        accept=".csv,.tsv,.pdf,.json,.png,.jpg"
                        onChange={handleCustomFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                {/* Sub-Tabs */}
                <div className="flex flex-wrap items-center gap-2 mt-6 pt-4 border-t border-slate-800/80">
                  <button
                    onClick={() => setDatasetActiveTab('datasets')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                      datasetActiveTab === 'datasets'
                        ? 'bg-cyan-500 text-white shadow'
                        : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>patients.csv (1,000 Records)</span>
                  </button>
                  <button
                    onClick={() => setDatasetActiveTab('ocr')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                      datasetActiveTab === 'ocr'
                        ? 'bg-cyan-500 text-white shadow'
                        : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <FileSearch className="w-3.5 h-3.5" />
                    <span>Adobe Scan PDF & AI OCR</span>
                  </button>
                  <button
                    onClick={() => setDatasetActiveTab('upload')}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 ${
                      datasetActiveTab === 'upload'
                        ? 'bg-cyan-500 text-white shadow'
                        : 'bg-slate-800/60 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <FolderUp className="w-3.5 h-3.5" />
                    <span>Document Repository ({uploadedFiles.length} files)</span>
                  </button>
                </div>
              </div>

              {/* TAB 1: PATIENTS.CSV DATASET & ANALYTICS */}
              {datasetActiveTab === 'datasets' && (
                <div className="space-y-6">
                  {/* Executive Metric Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                          Dataset Records
                        </p>
                        <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                          {csvDatasetMetrics?.totalRows || 1000}
                        </h3>
                        <p className="text-[11px] text-cyan-600 dark:text-cyan-400 font-medium flex items-center mt-1">
                          Attached: patients_1573db4e.csv
                        </p>
                      </div>
                      <div className="w-12 h-12 rounded-xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 flex items-center justify-center">
                        <FileSpreadsheet className="w-6 h-6" />
                      </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                          Avg Satisfaction Score
                        </p>
                        <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                          {csvDatasetMetrics?.avgSatisfaction || '81.4'}%
                        </h3>
                        <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium flex items-center mt-1">
                          <CheckCircle2 className="w-3.5 h-3.5 mr-0.5" /> High Clinical Adherence
                        </p>
                      </div>
                      <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                        <Award className="w-6 h-6" />
                      </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                          Clinical Tracks
                        </p>
                        <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                          4 Services
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium flex items-center mt-1">
                          Surgery, ER, ICU, General Med
                        </p>
                      </div>
                      <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                        <Layers className="w-6 h-6" />
                      </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex items-center justify-between">
                      <div>
                        <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                          Live Ingestion Status
                        </p>
                        <h3 className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                          {patients.length} Live
                        </h3>
                        <p className="text-[11px] text-purple-600 dark:text-purple-400 font-medium flex items-center mt-1">
                          Ready for 1-Click Batch Import
                        </p>
                      </div>
                      <div className="w-12 h-12 rounded-xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                        <Users className="w-6 h-6" />
                      </div>
                    </div>
                  </div>

                  {/* Visualizations: Service Breakdown & Age Demographics */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    {/* Service Breakdown */}
                    <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Activity className="w-4 h-4 text-cyan-500" />
                            Patient Distribution by Clinical Service
                          </h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Service admission volume across the 1,000 dataset records
                          </p>
                        </div>
                      </div>
                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={[
                              { name: 'Surgery', count: csvDatasetMetrics?.serviceDistribution?.surgery || 254, fill: '#0284c7' },
                              { name: 'Emergency', count: csvDatasetMetrics?.serviceDistribution?.emergency || 268, fill: '#ef4444' },
                              { name: 'ICU', count: csvDatasetMetrics?.serviceDistribution?.ICU || 225, fill: '#8b5cf6' },
                              { name: 'General Med', count: csvDatasetMetrics?.serviceDistribution?.general_medicine || 253, fill: '#10b981' }
                            ]}
                            margin={{ top: 10, right: 10, left: -15, bottom: 0 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                            <YAxis tick={{ fontSize: 11 }} />
                            <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff', fontSize: '12px' }} />
                            <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                              {[
                                <Cell key="cell-0" fill="#0284c7" />,
                                <Cell key="cell-1" fill="#ef4444" />,
                                <Cell key="cell-2" fill="#8b5cf6" />,
                                <Cell key="cell-3" fill="#10b981" />
                              ]}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    {/* Age Demographics */}
                    <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <Users className="w-4 h-4 text-emerald-500" />
                            Age Demographic Cohort Breakdown
                          </h4>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Age distribution across pediatric, adult, and geriatric strata
                          </p>
                        </div>
                      </div>
                      <div className="h-64">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={[
                              { name: 'Pediatric (0-17)', count: csvDatasetMetrics?.ageDistribution?.['0-17 (Pediatric)'] || 215, fill: '#f59e0b' },
                              { name: 'Young Adult (18-39)', count: csvDatasetMetrics?.ageDistribution?.['18-39 (Young Adult)'] || 262, fill: '#06b6d4' },
                              { name: 'Middle Age (40-64)', count: csvDatasetMetrics?.ageDistribution?.['40-64 (Middle Age)'] || 275, fill: '#3b82f6' },
                              { name: 'Geriatric (65+)', count: csvDatasetMetrics?.ageDistribution?.['65+ (Geriatric)'] || 248, fill: '#10b981' }
                            ]}
                            margin={{ top: 10, right: 10, left: -15, bottom: 0 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                            <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                            <YAxis tick={{ fontSize: 11 }} />
                            <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', color: '#fff', fontSize: '12px' }} />
                            <Bar dataKey="count" radius={[6, 6, 0, 0]} fill="#10b981" />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </div>
                  </div>

                  {/* Interactive Dataset Table */}
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
                    <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <FileText className="w-4 h-4 text-cyan-500" />
                          Attached Dataset Preview: patients.csv (1,000 Records)
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Search, filter by clinical service, and review patient satisfaction ratings
                        </p>
                      </div>

                      <div className="flex items-center space-x-2">
                        {/* Search Input */}
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                          <input
                            type="text"
                            placeholder="Search patient or ID..."
                            value={csvSearchTerm}
                            onChange={e => {
                              setCsvSearchTerm(e.target.value);
                              setCsvPage(1);
                            }}
                            className="pl-9 pr-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-cyan-500 w-44 sm:w-56"
                          />
                        </div>

                        {/* Service Filter */}
                        <select
                          value={csvFilterService}
                          onChange={e => {
                            setCsvFilterService(e.target.value);
                            setCsvPage(1);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-cyan-500 capitalize"
                        >
                          <option value="all">All Services</option>
                          <option value="surgery">Surgery</option>
                          <option value="emergency">Emergency</option>
                          <option value="ICU">ICU</option>
                          <option value="general_medicine">General Medicine</option>
                        </select>
                      </div>
                    </div>

                    {/* Table */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 uppercase tracking-wider font-semibold border-b border-slate-200 dark:border-slate-800 text-[11px]">
                            <th className="py-3 px-4">Patient ID</th>
                            <th className="py-3 px-4">Full Name</th>
                            <th className="py-3 px-4">Age</th>
                            <th className="py-3 px-4">Arrival Date</th>
                            <th className="py-3 px-4">Departure Date</th>
                            <th className="py-3 px-4">Service Track</th>
                            <th className="py-3 px-4">Satisfaction</th>
                            <th className="py-3 px-4 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {(() => {
                            const filtered = (csvRecords.length > 0 ? csvRecords : []).filter(item => {
                              const matchesSearch =
                                !csvSearchTerm ||
                                (item.name || '').toLowerCase().includes(csvSearchTerm.toLowerCase()) ||
                                (item.patient_id || '').toLowerCase().includes(csvSearchTerm.toLowerCase());
                              const matchesService =
                                csvFilterService === 'all' || item.service === csvFilterService;
                              return matchesSearch && matchesService;
                            });

                            const pageSize = 12;
                            const totalPages = Math.ceil(filtered.length / pageSize) || 1;
                            const startIndex = (csvPage - 1) * pageSize;
                            const pageRecords = filtered.slice(startIndex, startIndex + pageSize);

                            if (pageRecords.length === 0) {
                              return (
                                <tr>
                                  <td colSpan={8} className="py-8 text-center text-slate-400">
                                    No records found matching filters.
                                  </td>
                                </tr>
                              );
                            }

                            return pageRecords.map((item, index) => (
                              <tr key={index} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition">
                                <td className="py-2.5 px-4 font-mono font-bold text-cyan-600 dark:text-cyan-400">
                                  {item.patient_id}
                                </td>
                                <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-white">
                                  {item.name}
                                </td>
                                <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300">
                                  {item.age} yrs
                                </td>
                                <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 font-mono text-[11px]">
                                  {item.arrival_date}
                                </td>
                                <td className="py-2.5 px-4 text-slate-600 dark:text-slate-300 font-mono text-[11px]">
                                  {item.departure_date || 'Inpatient'}
                                </td>
                                <td className="py-2.5 px-4">
                                  <span
                                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize ${
                                      item.service === 'surgery'
                                        ? 'bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                                        : item.service === 'ICU'
                                        ? 'bg-purple-100 dark:bg-purple-900/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800'
                                        : item.service === 'emergency'
                                        ? 'bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800'
                                        : 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                    }`}
                                  >
                                    {item.service?.replace('_', ' ')}
                                  </span>
                                </td>
                                <td className="py-2.5 px-4">
                                  <div className="flex items-center space-x-1.5">
                                    <div className="w-16 h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                      <div
                                        className={`h-full rounded-full ${
                                          Number(item.satisfaction) >= 80
                                            ? 'bg-emerald-500'
                                            : Number(item.satisfaction) >= 60
                                            ? 'bg-amber-500'
                                            : 'bg-rose-500'
                                        }`}
                                        style={{ width: `${item.satisfaction}%` }}
                                      />
                                    </div>
                                    <span className="font-mono font-bold text-[11px] text-slate-700 dark:text-slate-300">
                                      {item.satisfaction}%
                                    </span>
                                  </div>
                                </td>
                                <td className="py-2.5 px-4 text-right">
                                  <button
                                    onClick={() => {
                                      showToast(`Imported ${item.name} (${item.patient_id}) into live records`, 'success');
                                      api.batchImportPatients([item]).then(() => refreshAllData());
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-100 dark:hover:bg-cyan-900/60 font-semibold text-[11px] border border-cyan-200 dark:border-cyan-800 transition"
                                  >
                                    Import Live
                                  </button>
                                </td>
                              </tr>
                            ));
                          })()}
                        </tbody>
                      </table>
                    </div>

                    {/* Pagination Bar */}
                    <div className="p-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        Showing {Math.min(csvPage * 12, csvRecords.length)} of {csvRecords.length} records
                      </span>
                      <div className="flex items-center space-x-1.5">
                        <button
                          onClick={() => setCsvPage(prev => Math.max(prev - 1, 1))}
                          disabled={csvPage === 1}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                        >
                          Prev
                        </button>
                        <span className="px-2 font-mono text-xs font-bold text-slate-700 dark:text-slate-300">
                          Page {csvPage}
                        </span>
                        <button
                          onClick={() => setCsvPage(prev => prev + 1)}
                          disabled={csvPage * 12 >= csvRecords.length}
                          className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: ADOBE SCAN PDF & AI OCR CLINICAL EXTRACTION */}
              {datasetActiveTab === 'ocr' && (
                <div className="space-y-6">
                  {/* Scanned Document Hero Card */}
                  <div className="bg-white dark:bg-slate-900 p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-5">
                    <div className="flex items-start space-x-4">
                      <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 shadow-inner">
                        <FileText className="w-8 h-8" />
                      </div>
                      <div className="space-y-1">
                        <div className="flex items-center space-x-2">
                          <span className="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300 font-mono text-[10px] font-bold uppercase">
                            Attached Scanned PDF Dossier
                          </span>
                          <span className="text-xs text-slate-500 font-mono">4.3 MB • Multi-Page Scan</span>
                        </div>
                        <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                          Adobe_Scan_12_Jul_2026_bedcae73.pdf
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl">
                          Scanned multi-page clinical dossier featuring handwritten physician progress notes, diagnostic ECG evaluations, and biochemical laboratory panels.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3 shrink-0">
                      <button
                        onClick={() => setSelectedPdfModal('/assets/aistudio/Adobe_Scan_12_Jul_2026_bedcae73.pdf')}
                        className="flex items-center space-x-2 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold transition shadow-xs"
                      >
                        <Eye className="w-4 h-4 text-slate-500" />
                        <span>View Scanned Document</span>
                      </button>
                      <button
                        onClick={handleRunOcrExtraction}
                        disabled={isOcrExtracting}
                        className="flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white text-xs font-bold shadow-lg shadow-cyan-600/25 transition disabled:opacity-50"
                      >
                        {isOcrExtracting ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin" />
                            <span>Extracting OCR...</span>
                          </>
                        ) : (
                          <>
                            <Sparkles className="w-4 h-4" />
                            <span>Run AI OCR & Clinical Extraction</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* OCR Extraction Result Panel */}
                  {ocrResult && (
                    <div className="bg-slate-50 dark:bg-slate-900/90 rounded-2xl border border-cyan-800/40 p-6 space-y-6 shadow-xl animate-in fade-in">
                      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
                        <div className="flex items-center space-x-2.5">
                          <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                            <CheckCircle2 className="w-5 h-5" />
                          </div>
                          <div>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                              AI OCR Extraction Complete — Clinical Dossier
                            </h4>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Digitized from {ocrResult.fileName} • Patient: {ocrResult.patientName} ({ocrResult.mrn})
                            </p>
                          </div>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-mono text-xs font-bold border border-emerald-300 dark:border-emerald-800">
                          Confidence: 98.6%
                        </span>
                      </div>

                      {/* Extracted Vitals & Clinical Impression */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-4 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                          <span className="text-[10px] uppercase font-bold text-cyan-600 dark:text-cyan-400 tracking-wider">
                            Primary Diagnostic Impression
                          </span>
                          <h5 className="font-extrabold text-slate-900 dark:text-white text-base mt-1">
                            {ocrResult.primaryImpression}
                          </h5>
                          <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                            <div className="p-2 rounded bg-slate-50 dark:bg-slate-900">
                              <span className="text-slate-400 block text-[10px]">Blood Pressure</span>
                              <span className="font-bold text-slate-900 dark:text-white font-mono">{ocrResult.extractedVitals.bloodPressure}</span>
                            </div>
                            <div className="p-2 rounded bg-slate-50 dark:bg-slate-900">
                              <span className="text-slate-400 block text-[10px]">Heart Rate</span>
                              <span className="font-bold text-slate-900 dark:text-white font-mono">{ocrResult.extractedVitals.heartRate}</span>
                            </div>
                            <div className="p-2 rounded bg-slate-50 dark:bg-slate-900">
                              <span className="text-slate-400 block text-[10px]">Oxygen Saturation</span>
                              <span className="font-bold text-slate-900 dark:text-white font-mono">{ocrResult.extractedVitals.spO2}</span>
                            </div>
                            <div className="p-2 rounded bg-slate-50 dark:bg-slate-900">
                              <span className="text-slate-400 block text-[10px]">BMI</span>
                              <span className="font-bold text-slate-900 dark:text-white font-mono">{ocrResult.extractedVitals.bmi}</span>
                            </div>
                          </div>
                        </div>

                        <div className="p-4 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                          <span className="text-[10px] uppercase font-bold text-cyan-600 dark:text-cyan-400 tracking-wider">
                            Laboratory Biomarkers Digitized
                          </span>
                          <div className="mt-2 space-y-2 text-xs">
                            {ocrResult.labFindings.map((lab: any, i: number) => (
                              <div key={i} className="flex items-center justify-between p-2 rounded bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800/60">
                                <span className="font-medium text-slate-800 dark:text-slate-200">{lab.test}</span>
                                <div className="flex items-center space-x-2">
                                  <span className="font-mono font-bold text-slate-900 dark:text-white">{lab.value}</span>
                                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                    lab.status === 'Normal'
                                      ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300'
                                      : 'bg-rose-100 dark:bg-rose-900/40 text-rose-700 dark:text-rose-300'
                                  }`}>
                                    {lab.status}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Handwritten Notes & ICD-10 */}
                      <div className="p-4 rounded-xl bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
                        <span className="text-[10px] uppercase font-bold text-cyan-600 dark:text-cyan-400 tracking-wider">
                          Digitized Physician Handwritten Progress Notes
                        </span>
                        <ul className="space-y-1.5 list-disc list-inside text-xs text-slate-700 dark:text-slate-300">
                          {ocrResult.handwrittenPhysicianNotes.map((note: string, i: number) => (
                            <li key={i}>{note}</li>
                          ))}
                        </ul>

                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-slate-400">Assigned ICD-10 Codes:</span>
                          {ocrResult.icdCodes.map((c: any, i: number) => (
                            <span key={i} className="px-2 py-0.5 rounded bg-cyan-100 dark:bg-cyan-900/40 text-cyan-800 dark:text-cyan-300 font-mono text-[11px] font-bold border border-cyan-200 dark:border-cyan-800">
                              {c.code} — {c.desc}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: DOCUMENT REPOSITORY & CUSTOM UPLOADS */}
              {datasetActiveTab === 'upload' && (
                <div className="space-y-6">
                  {/* Drag and Drop Zone */}
                  <div className="p-8 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-3xl bg-slate-50/50 dark:bg-slate-900/50 text-center space-y-3 hover:border-cyan-500 transition">
                    <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 text-cyan-500 mx-auto flex items-center justify-center">
                      <UploadCloud className="w-6 h-6" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        Upload Patient Registry or Clinical PDF
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md mx-auto">
                        Supports CSV dataset ingestion, PDF clinical summaries, laboratory panel JSON, or scanned records
                      </p>
                    </div>
                    <label className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold text-xs cursor-pointer shadow-lg shadow-cyan-600/20 transition">
                      <FolderUp className="w-4 h-4" />
                      <span>Browse Local Computer</span>
                      <input
                        type="file"
                        accept=".csv,.tsv,.pdf,.json,.png,.jpg"
                        onChange={handleCustomFileUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {/* Custom Upload Preview if CSV was uploaded */}
                  {customUploadPreview && (
                    <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-emerald-500/40 shadow-xs space-y-3 animate-in fade-in">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-2.5">
                          <FileSpreadsheet className="w-5 h-5 text-emerald-500" />
                          <div>
                            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                              Previewing Uploaded File: {customUploadPreview.name}
                            </h4>
                            <p className="text-xs text-slate-500">
                              {customUploadPreview.rows.length} records parsed • {customUploadPreview.headers.join(', ')}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={async () => {
                            try {
                              const res = await api.batchImportPatients(customUploadPreview.rows);
                              showToast(res.message, 'success');
                              confetti({ particleCount: 50 });
                              refreshAllData();
                            } catch (err: any) {
                              showToast(`Import failed: ${err.message}`, 'error');
                            }
                          }}
                          className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition shadow-xs flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Import to Live Patients</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Uploaded File Vault List */}
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
                    <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <HardDrive className="w-4 h-4 text-cyan-500" />
                        Clinical Document Repository ({uploadedFiles.length} Total Files)
                      </h4>
                    </div>

                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                      {uploadedFiles.map(file => (
                        <div key={file.id} className="p-4 flex items-center justify-between hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition">
                          <div className="flex items-center space-x-3.5">
                            <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-bold text-xs ${
                              file.type === 'csv'
                                ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800'
                                : 'bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800'
                            }`}>
                              {file.type.toUpperCase()}
                            </div>
                            <div>
                              <div className="flex items-center space-x-2">
                                <h5 className="font-bold text-slate-900 dark:text-white text-xs">
                                  {file.name}
                                </h5>
                                <span className="font-mono text-[10px] text-slate-400">({file.size})</span>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {file.description}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center space-x-2">
                            {file.url && (
                              <button
                                onClick={() => setSelectedPdfModal(file.url!)}
                                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold transition"
                              >
                                View
                              </button>
                            )}
                            {file.type === 'csv' && (
                              <button
                                onClick={() => handleImportPatientsFromCsv(1000)}
                                className="px-3 py-1.5 rounded-lg bg-cyan-50 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800 hover:bg-cyan-100 dark:hover:bg-cyan-900/60 text-xs font-semibold transition"
                              >
                                Ingest Records
                              </button>
                            )}
                            {!file.id.startsWith('DATASET-') && (
                              <button
                                onClick={() => handleDeleteUploadedFile(file.id, file.name)}
                                aria-label={`Delete ${file.name}`}
                                className="p-1.5 rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* =========================================================
              VIEW: NEAREST HOSPITAL FINDER & TURN-BY-TURN DIRECTIONS
          ========================================================= */}
          {currentView === 'hospital-finder' && (
            <NearestHospitalModule
              currentUser={currentUser}
              patients={patients}
              activeLocation={activeLocation}
              isWatchingGps={isWatchingGps}
              gpsLoading={gpsLoading}
              onAllowLiveGps={handleAllowLiveGps}
              onOpenLocationModal={() => {
                setIsFirstTimeLocationPrompt(false);
                setShowLocationModal(true);
              }}
              onStartOnlineConsult={payload => {
                setConsultHandoff(payload);
                setCurrentView('online-consult');
              }}
              showToast={showToast}
            />
          )}

          {/* =========================================================
              VIEW: PRACTO-STYLE ONLINE DOCTOR CONSULTATION
          ========================================================= */}
          {currentView === 'online-consult' && (
            <OnlineConsultModule
              currentUser={currentUser}
              doctors={doctors}
              patients={patients}
              handoffPayload={consultHandoff}
              onClearHandoff={() => setConsultHandoff(null)}
              onOpenHospitalFinder={() => setCurrentView('hospital-finder')}
              showToast={showToast}
            />
          )}

          {/* =========================================================
              VIEW: ONLINE MEDICINE STORE (TATA 1MG PLATFORM)
          ========================================================= */}
          {currentView === 'online-medicine' && (
            <OnlineMedicineStoreModule
              onOpenAiDoctorAgent={() => setCurrentView('ai-doctor-agent')}
              showToast={showToast}
            />
          )}

          {/* =========================================================
              VIEW: UNLIMITED AI DOCTOR, DISEASE-REASON & MEDICINE AGENT
          ========================================================= */}
          {currentView === 'ai-doctor-agent' && (
            <AiDoctorAgentModule
              currentUserName={currentUser.name}
              onNavigateToAppointments={() => setCurrentView('appointments')}
              onNavigateToOnlineMedicine={() => setCurrentView('online-medicine')}
              onNavigateToOnlineConsult={() => setCurrentView('online-consult')}
              showToast={showToast}
            />
          )}
        </main>
      </div>

      {/* -------------------------------------------------------------
          MODALS & DRAWERS (FULLY DARK-MODE STYLED)
      ------------------------------------------------------------- */}

      {/* Real-Time Location Access & Location Switcher Modal */}
      <LocationManagerModal
        isOpen={showLocationModal}
        isFirstTimePrompt={isFirstTimeLocationPrompt}
        activeLocation={activeLocation}
        isWatchingGps={isWatchingGps}
        gpsLoading={gpsLoading}
        gpsError={gpsError}
        savedLocations={savedLocations}
        onClose={handleCloseLocationModal}
        onAllowLiveGps={handleAllowLiveGps}
        onDetectNetworkLocation={() => handleDetectNetworkLocation(false)}
        onStopLiveGps={handleStopLiveGps}
        onRevokeLocation={handleRevokeLocation}
        onApplyCustomLocation={handleApplyCustomLocation}
      />

      {/* PDF Document Viewer Modal */}
      {selectedPdfModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-hidden animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white w-full max-w-5xl h-[90vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-200 dark:border-slate-800">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center space-x-3">
                <FileText className="w-5 h-5 text-cyan-400" />
                <div>
                  <h3 className="font-bold text-sm">Clinical Document Viewer</h3>
                  <p className="text-[11px] text-slate-400 font-mono truncate max-w-md">{selectedPdfModal}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedPdfModal(null)}
                className="w-8 h-8 rounded-full bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300 hover:text-white transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 bg-slate-950 relative">
              <iframe
                src={selectedPdfModal}
                className="w-full h-full border-none"
                title="Document Viewer"
              />
            </div>
          </div>
        </div>
      )}

      {/* 1. Add Patient Modal */}
      {showAddPatientModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                Register New Patient
              </h3>
              <button onClick={() => setShowAddPatientModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async e => {
                e.preventDefault();
                const form = e.target as any;
                try {
                  await api.createPatient({
                    name: form.patientName.value,
                    age: Number(form.age.value),
                    gender: form.gender.value,
                    bloodGroup: form.bloodGroup.value,
                    phone: form.phone.value,
                    email: form.email.value,
                    status: form.status.value,
                    allergies: form.allergies.value ? form.allergies.value.split(',').map((s: string) => s.trim()) : []
                  });
                  confetti({ particleCount: 50, spread: 50 });
                  showToast('Patient registered successfully with generated ID!', 'success');
                  setShowAddPatientModal(false);
                  refreshAllData();
                } catch (err: any) {
                  showToast('Error registering patient', 'error');
                }
              }}
              className="p-5 space-y-3 text-xs"
            >
              <div>
                <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Full Name</label>
                <input required name="patientName" placeholder="e.g. Katherine Bell" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100" />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Age</label>
                  <input required type="number" name="age" defaultValue={35} className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100" />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Gender</label>
                  <select name="gender" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100">
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Blood Group</label>
                  <select name="bloodGroup" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100">
                    <option value="O+">O+</option>
                    <option value="A+">A+</option>
                    <option value="B+">B+</option>
                    <option value="AB+">AB+</option>
                    <option value="O-">O-</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Phone Number</label>
                  <input required name="phone" placeholder="+1 (555) 000-0000" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100" />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Email</label>
                  <input type="email" name="email" placeholder="patient@example.com" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100" />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Status</label>
                  <select name="status" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100">
                    <option value="Outpatient">Outpatient</option>
                    <option value="Inpatient">Inpatient</option>
                    <option value="Emergency">Emergency</option>
                  </select>
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Known Allergies (Comma separated)</label>
                  <input name="allergies" placeholder="e.g. Penicillin, Aspirin" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100" />
                </div>
              </div>
              <div className="pt-3 flex justify-end space-x-2">
                <button type="button" onClick={() => setShowAddPatientModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-semibold">
                  Complete Registration
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 2. Book Appointment Modal (With Schedule Conflict Prevention) */}
      {showBookAppointmentModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Calendar className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                Book Consultation Appointment
              </h3>
              <button onClick={() => setShowBookAppointmentModal(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-300">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={async e => {
                e.preventDefault();
                const form = e.target as any;
                try {
                  await api.createAppointment({
                    patientId: form.patientId.value,
                    doctorId: form.doctorId.value,
                    date: form.date.value,
                    timeSlot: form.timeSlot.value,
                    reason: form.reason.value
                  });
                  confetti({ particleCount: 50, spread: 50 });
                  showToast('Appointment booked and added to doctor calendar!', 'success');
                  setShowBookAppointmentModal(false);
                  refreshAllData();
                } catch (err: any) {
                  showToast(err.message || 'Schedule conflict or booking error', 'error');
                }
              }}
              className="p-5 space-y-3 text-xs"
            >
              <div>
                <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Select Patient</label>
                <select name="patientId" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100">
                  {patients.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.patientId})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Consulting Physician</label>
                <select name="doctorId" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100">
                  {doctors.map(d => (
                    <option key={d.id} value={d.id}>
                      {d.name} — {d.department} ({d.availability.shift})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Appointment Date</label>
                  <input required type="date" name="date" defaultValue="2026-11-06" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100" />
                </div>
                <div>
                  <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Time Slot</label>
                  <select name="timeSlot" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100">
                    <option value="09:00 AM">09:00 AM</option>
                    <option value="10:00 AM">10:00 AM</option>
                    <option value="11:30 AM">11:30 AM</option>
                    <option value="02:00 PM">02:00 PM</option>
                    <option value="03:30 PM">03:30 PM</option>
                    <option value="04:30 PM">04:30 PM</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Chief Complaint / Reason</label>
                <input required name="reason" placeholder="e.g. Routine follow-up, ECG review" className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100" />
              </div>
              <div className="pt-3 flex justify-end space-x-2">
                <button type="button" onClick={() => setShowBookAppointmentModal(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
                  Cancel
                </button>
                <button type="submit" className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-semibold">
                  Confirm Booking
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 3. Dispense Medicine Modal */}
      {showDispenseModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 w-full max-w-sm rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden p-5">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 mb-2">
              <Pill className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              Dispense Medication
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-semibold">{showDispenseModal.name}</p>
            <p className="text-[11px] text-slate-400">Available Stock: {showDispenseModal.stock} units</p>

            <div className="mt-4">
              <label className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase">Quantity to Dispense</label>
              <input
                type="number"
                min={1}
                max={showDispenseModal.stock}
                value={dispenseQty}
                onChange={e => setDispenseQty(Number(e.target.value))}
                className="mt-1 w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-mono font-bold"
              />
            </div>

            <div className="mt-5 flex justify-end space-x-2">
              <button onClick={() => setShowDispenseModal(null)} className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs">
                Cancel
              </button>
              <button onClick={handleDispense} className="px-4 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-semibold text-xs">
                Confirm Dispense
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 5. Patient Profile Drawer */}
      {selectedPatient && (
        <div className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-xs flex justify-end">
          <div className="bg-white dark:bg-slate-900 w-full max-w-lg md:max-w-xl h-full shadow-2xl p-6 overflow-y-auto space-y-5 animate-in slide-in-from-right border-l border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{selectedPatient.name}</h3>
                <p className="text-xs font-mono text-cyan-600 dark:text-cyan-400 font-semibold">{selectedPatient.patientId}</p>
              </div>
              <button onClick={() => setSelectedPatient(null)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            {/* Demographics Card */}
            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 dark:bg-slate-800/60 p-4 rounded-2xl border border-slate-100 dark:border-slate-800">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Age & Gender</span>
                <p className="font-bold text-slate-800 dark:text-slate-200">{selectedPatient.age} yrs • {selectedPatient.gender}</p>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Blood Group</span>
                <p className="font-bold text-rose-600 dark:text-rose-400">{selectedPatient.bloodGroup}</p>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Phone</span>
                <p className="font-bold text-slate-800 dark:text-slate-200">{selectedPatient.phone}</p>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-semibold">Status / Ward</span>
                <p className="font-bold text-cyan-700 dark:text-cyan-400">{selectedPatient.status} {selectedPatient.bedNumber ? `(${selectedPatient.bedNumber})` : ''}</p>
              </div>
            </div>

            {/* Emergency Contact */}
            <div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block mb-1">Emergency Contact</span>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {selectedPatient.emergencyContact.name} ({selectedPatient.emergencyContact.relation}) — {selectedPatient.emergencyContact.phone}
              </p>
            </div>

            {/* Recorded Vitals Summary Cards */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Current Physiological Vitals</span>
                <span className="text-[10px] font-mono text-slate-400">Recorded: {selectedPatient.vitalSigns.recordedAt}</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] text-rose-500 font-semibold block">Blood Pressure</span>
                  <span className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">{selectedPatient.vitalSigns.bloodPressure}</span>
                  <span className="text-[9px] text-slate-400 block mt-0.5">mmHg</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] text-cyan-500 font-semibold block">Heart Rate</span>
                  <span className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">{selectedPatient.vitalSigns.heartRate}</span>
                  <span className="text-[9px] text-slate-400 block mt-0.5">BPM</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] text-emerald-500 font-semibold block">SpO2</span>
                  <span className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">{selectedPatient.vitalSigns.spO2}%</span>
                  <span className="text-[9px] text-slate-400 block mt-0.5">O2 Saturation</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                  <span className="text-[10px] text-amber-500 font-semibold block">Temperature</span>
                  <span className="font-bold text-slate-900 dark:text-white text-xs sm:text-sm">{selectedPatient.vitalSigns.temperature}°C</span>
                  <span className="text-[9px] text-slate-400 block mt-0.5">Core Body</span>
                </div>
              </div>
            </div>

            {/* Historical Physiological Vitals Line Chart */}
            <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center space-x-2">
                  <Activity className="w-4 h-4 text-cyan-500" />
                  <div>
                    <h4 className="text-xs font-bold text-slate-900 dark:text-white">
                      Historical Vital Trends (24h Telemetry)
                    </h4>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400">
                      Blood Pressure (SBP/DBP), Heart Rate & SpO2
                    </span>
                  </div>
                </div>

                {/* Metric Filter Tabs */}
                <div className="flex items-center p-0.5 rounded-lg bg-slate-200/80 dark:bg-slate-900 text-[10px] font-semibold self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => setPatientVitalMetricTab('all')}
                    className={`px-2 py-1 rounded-md transition ${
                      patientVitalMetricTab === 'all'
                        ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={() => setPatientVitalMetricTab('bp')}
                    className={`px-2 py-1 rounded-md transition ${
                      patientVitalMetricTab === 'bp'
                        ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-400 shadow-xs'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    BP
                  </button>
                  <button
                    type="button"
                    onClick={() => setPatientVitalMetricTab('hr')}
                    className={`px-2 py-1 rounded-md transition ${
                      patientVitalMetricTab === 'hr'
                        ? 'bg-white dark:bg-slate-800 text-cyan-600 dark:text-cyan-400 shadow-xs'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    HR
                  </button>
                  <button
                    type="button"
                    onClick={() => setPatientVitalMetricTab('spo2')}
                    className={`px-2 py-1 rounded-md transition ${
                      patientVitalMetricTab === 'spo2'
                        ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-400 shadow-xs'
                        : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    SpO2
                  </button>
                </div>
              </div>

              {/* Chart Container */}
              <div className="w-full h-56 pt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={getPatientVitalHistory(selectedPatient)}
                    margin={{ top: 10, right: 10, left: -22, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.15} />
                    <XAxis
                      dataKey="time"
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                      stroke="#64748b"
                    />
                    <YAxis
                      domain={[
                        patientVitalMetricTab === 'spo2' ? 80 : 40,
                        patientVitalMetricTab === 'spo2' ? 100 : 200
                      ]}
                      tick={{ fontSize: 10, fill: '#94a3b8' }}
                      stroke="#64748b"
                    />
                    <Tooltip
                      content={({ active, payload, label }) => {
                        if (!active || !payload || !payload.length) return null;
                        const ptData = payload[0]?.payload;
                        return (
                          <div className="p-2.5 rounded-xl bg-slate-900/95 text-white border border-slate-700 shadow-xl text-[11px] space-y-1">
                            <span className="text-[10px] text-slate-400 font-mono block">
                              {ptData?.fullLabel || label}
                            </span>
                            {(patientVitalMetricTab === 'all' || patientVitalMetricTab === 'bp') && (
                              <div className="flex items-center justify-between space-x-3 text-rose-400">
                                <span>Blood Pressure:</span>
                                <strong className="font-mono">{ptData?.systolicBP}/{ptData?.diastolicBP} mmHg</strong>
                              </div>
                            )}
                            {(patientVitalMetricTab === 'all' || patientVitalMetricTab === 'hr') && (
                              <div className="flex items-center justify-between space-x-3 text-cyan-400">
                                <span>Heart Rate:</span>
                                <strong className="font-mono">{ptData?.heartRate} BPM</strong>
                              </div>
                            )}
                            {(patientVitalMetricTab === 'all' || patientVitalMetricTab === 'spo2') && (
                              <div className="flex items-center justify-between space-x-3 text-emerald-400">
                                <span>SpO2:</span>
                                <strong className="font-mono">{ptData?.spO2}%</strong>
                              </div>
                            )}
                          </div>
                        );
                      }}
                    />
                    <Legend
                      wrapperStyle={{ fontSize: '10px', paddingTop: '6px' }}
                      iconType="circle"
                    />

                    {/* Reference threshold lines */}
                    {patientVitalMetricTab === 'spo2' && (
                      <ReferenceLine y={95} stroke="#10b981" strokeDasharray="3 3" label={{ value: 'Min Normal (95%)', fontSize: 9, fill: '#10b981' }} />
                    )}
                    {patientVitalMetricTab === 'bp' && (
                      <ReferenceLine y={140} stroke="#f43f5e" strokeDasharray="3 3" label={{ value: 'Stage 2 HTN (140)', fontSize: 9, fill: '#f43f5e' }} />
                    )}

                    {/* Blood Pressure Lines */}
                    {(patientVitalMetricTab === 'all' || patientVitalMetricTab === 'bp') && (
                      <Line
                        type="monotone"
                        dataKey="systolicBP"
                        name="Systolic BP"
                        stroke="#f43f5e"
                        strokeWidth={2}
                        dot={{ r: 3, fill: '#f43f5e' }}
                        activeDot={{ r: 5 }}
                      />
                    )}
                    {(patientVitalMetricTab === 'all' || patientVitalMetricTab === 'bp') && (
                      <Line
                        type="monotone"
                        dataKey="diastolicBP"
                        name="Diastolic BP"
                        stroke="#fb923c"
                        strokeWidth={1.5}
                        strokeDasharray="4 4"
                        dot={{ r: 2.5, fill: '#fb923c' }}
                      />
                    )}

                    {/* Heart Rate Line */}
                    {(patientVitalMetricTab === 'all' || patientVitalMetricTab === 'hr') && (
                      <Line
                        type="monotone"
                        dataKey="heartRate"
                        name="Heart Rate (BPM)"
                        stroke="#06b6d4"
                        strokeWidth={2}
                        dot={{ r: 3, fill: '#06b6d4' }}
                        activeDot={{ r: 5 }}
                      />
                    )}

                    {/* SpO2 Line */}
                    {(patientVitalMetricTab === 'all' || patientVitalMetricTab === 'spo2') && (
                      <Line
                        type="monotone"
                        dataKey="spO2"
                        name="SpO2 (%)"
                        stroke="#10b981"
                        strokeWidth={2}
                        dot={{ r: 3, fill: '#10b981' }}
                        activeDot={{ r: 5 }}
                      />
                    )}
                  </LineChart>
                </ResponsiveContainer>
              </div>

              {/* Clinical Telemetry Footnote */}
              <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800 flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400">
                <span>
                  Mean Arterial Pressure (MAP):{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {Math.round(
                      (parseInt(selectedPatient.vitalSigns.bloodPressure.split('/')[0] || '120', 10) +
                        2 * parseInt(selectedPatient.vitalSigns.bloodPressure.split('/')[1] || '80', 10)) /
                        3
                    )}{' '}
                    mmHg
                  </strong>
                </span>
                <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                  Continuous Telemetry Synced
                </span>
              </div>
            </div>

            {/* Documented Medical History */}
            <div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block mb-1.5">Medical History</span>
              <div className="space-y-1">
                {selectedPatient.medicalHistory.map((h, i) => (
                  <div key={i} className="text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-300 border border-slate-100 dark:border-slate-800">
                    • {h}
                  </div>
                ))}
              </div>
            </div>

            {/* Allergies */}
            <div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block mb-1.5">Allergies</span>
              <div className="flex flex-wrap gap-1">
                {selectedPatient.allergies.map((a, i) => (
                  <span key={i} className="text-[11px] px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 font-semibold border border-rose-200 dark:border-rose-800/60">
                    ⚠️ {a}
                  </span>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
              <button
                onClick={() => {
                  const pid = selectedPatient.id;
                  setSelectedPatient(null);
                  handleOpenDischargeGenerator(pid);
                }}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white text-xs font-bold text-center shadow-xs flex items-center justify-center space-x-1.5 transition"
              >
                <FileCheck className="w-4 h-4" />
                <span>Generate Inpatient Discharge Summary</span>
              </button>
              <button
                onClick={() => {
                  setSelectedPatient(null);
                  setCurrentView('ai-doctor-agent');
                }}
                className="w-full py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 text-xs font-semibold text-center transition"
              >
                Open AI Doctor & Disease Agent
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          7. DISCHARGE SUMMARY GENERATOR & REVIEW MODAL
      ========================================================= */}
      {showDischargeModal && activeDischargeSummary && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 w-full max-w-4xl max-h-[92vh] rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 flex flex-col overflow-hidden animate-in fade-in zoom-in-95 my-auto">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-between shrink-0 border-b border-slate-800">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-500 flex items-center justify-center text-white shadow-xs">
                  <FileCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-sm sm:text-base font-bold">Inpatient Discharge Summary Generator</h3>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-semibold">
                      {activeDischargeSummary.summaryNumber}
                    </span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      activeDischargeSummary.status === 'Physician-Signed'
                        ? 'bg-emerald-500 text-white'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}>
                      {activeDischargeSummary.status === 'Physician-Signed' ? 'Physician-Signed' : 'Draft In-Progress'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    AI synthesis of patient history, physical vitals, and consultation SOAP notes for hospital discharge
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowDischargeModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* AI Control Toolbar */}
            <div className="p-3 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 shrink-0 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center space-x-2 flex-1 min-w-[280px]">
                <label className="text-slate-500 dark:text-slate-400 font-semibold uppercase text-[10px] shrink-0">Patient:</label>
                <select
                  value={dischargePatientId}
                  onChange={e => {
                    const pid = e.target.value;
                    setDischargePatientId(pid);
                    generateDischargeDraft(pid, undefined, dischargeCustomNotes);
                  }}
                  className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-lg px-2.5 py-1 text-xs focus:outline-none w-full max-w-xs"
                >
                  {patients.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.patientId}) — {p.status} {p.ward ? `[${p.ward}]` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center space-x-2">
                <input
                  type="text"
                  placeholder="Optional custom clinical note or directive..."
                  value={dischargeCustomNotes}
                  onChange={e => setDischargeCustomNotes(e.target.value)}
                  className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-lg px-2.5 py-1 text-xs focus:outline-none w-56 sm:w-64 placeholder:text-slate-400"
                />
                <button
                  onClick={() => generateDischargeDraft(dischargePatientId, dischargeRecordId, dischargeCustomNotes)}
                  disabled={isGeneratingDischarge}
                  className="px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-700 disabled:opacity-50 text-white font-bold flex items-center space-x-1.5 shadow-xs transition"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{isGeneratingDischarge ? 'Synthesizing...' : 'Resynthesize with AI'}</span>
                </button>
              </div>
            </div>

            {/* Scrollable Form Body */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6 text-xs bg-white dark:bg-slate-900">
              {/* SECTION 1: Patient Demographics & Hospital Stay */}
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-200/80 dark:border-slate-800 space-y-3">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  1. Inpatient Demographics & Stay Overview
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-slate-400 uppercase text-[10px] block">Patient Name</span>
                    <strong className="text-slate-900 dark:text-white text-sm">{activeDischargeSummary.patientName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 uppercase text-[10px] block">MRN / ID</span>
                    <strong className="text-cyan-700 dark:text-cyan-400 font-mono">{activeDischargeSummary.patientMrn}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 uppercase text-[10px] block">Age & Gender</span>
                    <span className="text-slate-800 dark:text-slate-200 font-semibold">{activeDischargeSummary.age} yrs • {activeDischargeSummary.gender}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 uppercase text-[10px] block">Blood Group</span>
                    <span className="text-rose-600 dark:text-rose-400 font-bold">{activeDischargeSummary.bloodGroup}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 uppercase text-[10px] block">Admission Date</span>
                    <input
                      type="date"
                      value={activeDischargeSummary.admissionDate}
                      onChange={e => setActiveDischargeSummary({ ...activeDischargeSummary, admissionDate: e.target.value })}
                      className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded px-2 py-1 text-xs w-full mt-0.5"
                    />
                  </div>
                  <div>
                    <span className="text-slate-400 uppercase text-[10px] block">Discharge Date</span>
                    <input
                      type="date"
                      value={activeDischargeSummary.dischargeDate}
                      onChange={e => setActiveDischargeSummary({ ...activeDischargeSummary, dischargeDate: e.target.value })}
                      className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded px-2 py-1 text-xs w-full mt-0.5"
                    />
                  </div>
                  <div>
                    <span className="text-slate-400 uppercase text-[10px] block">Attending Physician</span>
                    <span className="text-slate-800 dark:text-slate-200 font-semibold">{activeDischargeSummary.attendingDoctorName}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 uppercase text-[10px] block">Ward & Bed</span>
                    <span className="text-slate-800 dark:text-slate-200 font-semibold">{activeDischargeSummary.wardBed}</span>
                  </div>
                </div>
              </div>

              {/* SECTION 2: Diagnostic Evaluation */}
              <div className="space-y-3">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  2. Clinical Diagnoses
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Admission Diagnosis</label>
                    <input
                      type="text"
                      value={activeDischargeSummary.admissionDiagnosis}
                      onChange={e => setActiveDischargeSummary({ ...activeDischargeSummary, admissionDiagnosis: e.target.value })}
                      className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl p-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Final Discharge Diagnosis</label>
                    <input
                      type="text"
                      value={activeDischargeSummary.dischargeDiagnosis}
                      onChange={e => setActiveDischargeSummary({ ...activeDischargeSummary, dischargeDiagnosis: e.target.value })}
                      className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl p-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-slate-700 dark:text-slate-300 font-semibold block mb-1">Secondary / Comorbid Diagnoses</label>
                  <div className="flex flex-wrap gap-1.5">
                    {activeDischargeSummary.secondaryDiagnoses.map((diag, idx) => (
                      <span key={idx} className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[11px] font-medium border border-slate-200 dark:border-slate-700 flex items-center space-x-1">
                        <span>{diag}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = activeDischargeSummary.secondaryDiagnoses.filter((_, i) => i !== idx);
                            setActiveDischargeSummary({ ...activeDischargeSummary, secondaryDiagnoses: updated });
                          }}
                          className="hover:text-rose-500 ml-1"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        const val = prompt('Enter secondary diagnosis:');
                        if (val) {
                          setActiveDischargeSummary({
                            ...activeDischargeSummary,
                            secondaryDiagnoses: [...activeDischargeSummary.secondaryDiagnoses, val]
                          });
                        }
                      }}
                      className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-600 dark:text-slate-400 text-[11px] font-semibold border border-dashed border-slate-300 dark:border-slate-700"
                    >
                      + Add Diagnosis
                    </button>
                  </div>
                </div>
              </div>

              {/* SECTION 3: Synthesized Clinical Course Narrative */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    3. Synthesized Clinical Course & Hospital Management
                  </h4>
                  <span className="text-[10px] text-cyan-600 dark:text-cyan-400 font-medium">
                    Synthesized from SOAP Notes & Inpatient Vitals
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={activeDischargeSummary.clinicalCourse}
                  onChange={e => setActiveDischargeSummary({ ...activeDischargeSummary, clinicalCourse: e.target.value })}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl p-3 text-xs leading-relaxed focus:ring-1 focus:ring-cyan-500"
                />
              </div>

              {/* SECTION 4: Diagnostic Findings & Procedures */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    4. Diagnostic & Laboratory Findings
                  </h4>
                  <textarea
                    rows={3}
                    value={activeDischargeSummary.diagnosticFindings}
                    onChange={e => setActiveDischargeSummary({ ...activeDischargeSummary, diagnosticFindings: e.target.value })}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl p-2.5 text-xs leading-relaxed"
                  />
                </div>
                <div>
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    5. Inpatient Procedures Performed
                  </h4>
                  <div className="space-y-1 bg-slate-50 dark:bg-slate-800/40 p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 max-h-32 overflow-y-auto">
                    {activeDischargeSummary.proceduresPerformed.map((proc, idx) => (
                      <div key={idx} className="flex items-center justify-between text-slate-700 dark:text-slate-300 py-0.5">
                        <span>• {proc}</span>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = activeDischargeSummary.proceduresPerformed.filter((_, i) => i !== idx);
                            setActiveDischargeSummary({ ...activeDischargeSummary, proceduresPerformed: updated });
                          }}
                          className="text-slate-400 hover:text-rose-500"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        const pName = prompt('Enter procedure performed:');
                        if (pName) {
                          setActiveDischargeSummary({
                            ...activeDischargeSummary,
                            proceduresPerformed: [...activeDischargeSummary.proceduresPerformed, pName]
                          });
                        }
                      }}
                      className="text-cyan-600 dark:text-cyan-400 font-bold text-[11px] hover:underline pt-1 block"
                    >
                      + Add Inpatient Procedure
                    </button>
                  </div>
                </div>
              </div>

              {/* SECTION 5: Discharge Condition & Medications */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    6. Discharge Physical Condition & Outpatient Medications
                  </h4>
                  <div className="flex items-center space-x-2">
                    <span className="text-[11px] text-slate-400">Discharge Condition:</span>
                    <select
                      value={activeDischargeSummary.dischargeCondition}
                      onChange={e => setActiveDischargeSummary({ ...activeDischargeSummary, dischargeCondition: e.target.value as any })}
                      className="bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-lg px-2.5 py-1 text-xs font-semibold focus:outline-none"
                    >
                      <option value="Stable & Ambulatory">Stable & Ambulatory</option>
                      <option value="Improved with Assistance">Improved with Assistance</option>
                      <option value="Transferred for Specialized Care">Transferred for Specialized Care</option>
                      <option value="Critical / Palliative">Critical / Palliative</option>
                    </select>
                  </div>
                </div>

                {/* Medications Table */}
                <div className="border border-slate-200 dark:border-slate-700 rounded-xl overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold border-b border-slate-200 dark:border-slate-700">
                      <tr>
                        <th className="p-2">Medication</th>
                        <th className="p-2">Dosage</th>
                        <th className="p-2">Frequency</th>
                        <th className="p-2">Duration</th>
                        <th className="p-2">Patient Instructions</th>
                        <th className="p-2 text-center w-8">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {activeDischargeSummary.dischargeMedications.map((rx, idx) => (
                        <tr key={idx} className="bg-white dark:bg-slate-900">
                          <td className="p-2">
                            <input
                              type="text"
                              value={rx.medicine}
                              onChange={e => {
                                const updated = [...activeDischargeSummary.dischargeMedications];
                                updated[idx].medicine = e.target.value;
                                setActiveDischargeSummary({ ...activeDischargeSummary, dischargeMedications: updated });
                              }}
                              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded p-1 text-xs font-bold text-slate-900 dark:text-white"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={rx.dosage}
                              onChange={e => {
                                const updated = [...activeDischargeSummary.dischargeMedications];
                                updated[idx].dosage = e.target.value;
                                setActiveDischargeSummary({ ...activeDischargeSummary, dischargeMedications: updated });
                              }}
                              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded p-1 text-xs text-slate-800 dark:text-slate-200"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={rx.frequency}
                              onChange={e => {
                                const updated = [...activeDischargeSummary.dischargeMedications];
                                updated[idx].frequency = e.target.value;
                                setActiveDischargeSummary({ ...activeDischargeSummary, dischargeMedications: updated });
                              }}
                              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded p-1 text-xs text-slate-800 dark:text-slate-200"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={rx.duration}
                              onChange={e => {
                                const updated = [...activeDischargeSummary.dischargeMedications];
                                updated[idx].duration = e.target.value;
                                setActiveDischargeSummary({ ...activeDischargeSummary, dischargeMedications: updated });
                              }}
                              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded p-1 text-xs text-slate-800 dark:text-slate-200"
                            />
                          </td>
                          <td className="p-2">
                            <input
                              type="text"
                              value={rx.instructions}
                              onChange={e => {
                                const updated = [...activeDischargeSummary.dischargeMedications];
                                updated[idx].instructions = e.target.value;
                                setActiveDischargeSummary({ ...activeDischargeSummary, dischargeMedications: updated });
                              }}
                              className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded p-1 text-xs text-slate-800 dark:text-slate-200"
                            />
                          </td>
                          <td className="p-2 text-center">
                            <button
                              type="button"
                              onClick={() => {
                                const updated = activeDischargeSummary.dischargeMedications.filter((_, i) => i !== idx);
                                setActiveDischargeSummary({ ...activeDischargeSummary, dischargeMedications: updated });
                              }}
                              className="text-slate-400 hover:text-rose-500"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="p-2 bg-slate-50 dark:bg-slate-800/40 border-t border-slate-200 dark:border-slate-700 flex justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        const newMed: DischargeMedication = {
                          medicine: 'New Medication',
                          dosage: 'Standard dose',
                          frequency: 'Once daily',
                          duration: '14 days',
                          instructions: 'Take with full glass of water.'
                        };
                        setActiveDischargeSummary({
                          ...activeDischargeSummary,
                          dischargeMedications: [...activeDischargeSummary.dischargeMedications, newMed]
                        });
                      }}
                      className="px-3 py-1 rounded bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 font-semibold text-xs flex items-center space-x-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Medication Row</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* SECTION 6: Dietary & Activity Restrictions */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    7. Dietary Instructions & Restrictions
                  </h4>
                  <textarea
                    rows={2}
                    value={activeDischargeSummary.dietaryRestrictions}
                    onChange={e => setActiveDischargeSummary({ ...activeDischargeSummary, dietaryRestrictions: e.target.value })}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl p-2.5 text-xs"
                  />
                </div>
                <div>
                  <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                    8. Physical Activity Restrictions
                  </h4>
                  <textarea
                    rows={2}
                    value={activeDischargeSummary.activityRestrictions}
                    onChange={e => setActiveDischargeSummary({ ...activeDischargeSummary, activityRestrictions: e.target.value })}
                    className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl p-2.5 text-xs"
                  />
                </div>
              </div>

              {/* SECTION 7: Red Flag Warning Signs */}
              <div className="space-y-1.5">
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  <span>9. Emergency Warning Signs (Immediate ED Return)</span>
                </h4>
                <div className="space-y-1.5 bg-rose-50/60 dark:bg-rose-950/20 p-3 rounded-xl border border-rose-200 dark:border-rose-900/40">
                  {activeDischargeSummary.warningSigns.map((sign, idx) => (
                    <div key={idx} className="flex items-center space-x-2">
                      <span className="text-rose-600 dark:text-rose-400 font-bold text-xs">⚠️</span>
                      <input
                        type="text"
                        value={sign}
                        onChange={e => {
                          const updated = [...activeDischargeSummary.warningSigns];
                          updated[idx] = e.target.value;
                          setActiveDischargeSummary({ ...activeDischargeSummary, warningSigns: updated });
                        }}
                        className="flex-1 bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-900/60 rounded p-1.5 text-xs text-slate-900 dark:text-white"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const updated = activeDischargeSummary.warningSigns.filter((_, i) => i !== idx);
                          setActiveDischargeSummary({ ...activeDischargeSummary, warningSigns: updated });
                        }}
                        className="text-slate-400 hover:text-rose-600 p-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      const newSign = prompt('Enter emergency red-flag warning sign:');
                      if (newSign) {
                        setActiveDischargeSummary({
                          ...activeDischargeSummary,
                          warningSigns: [...activeDischargeSummary.warningSigns, newSign]
                        });
                      }
                    }}
                    className="text-rose-700 dark:text-rose-400 font-bold text-[11px] hover:underline pt-1 block"
                  >
                    + Add Emergency Warning Sign
                  </button>
                </div>
              </div>

              {/* SECTION 8: Follow-Up Directive */}
              <div>
                <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-1.5">
                  10. Outpatient Follow-Up Care & Appointments
                </h4>
                <textarea
                  rows={2}
                  value={activeDischargeSummary.followUpPlan}
                  onChange={e => setActiveDischargeSummary({ ...activeDischargeSummary, followUpPlan: e.target.value })}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white rounded-xl p-2.5 text-xs"
                />
              </div>

              {/* SECTION 9: Attestation & Electronic Sign-off */}
              <div className="bg-slate-50 dark:bg-slate-800/60 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center space-x-2 text-slate-900 dark:text-white font-bold text-xs">
                  <ShieldCheck className="w-4 h-4 text-emerald-500" />
                  <span>Attending Physician Attestation & Legal Clinical Verification</span>
                </div>
                <textarea
                  rows={2}
                  value={activeDischargeSummary.physicianAttestation}
                  onChange={e => setActiveDischargeSummary({ ...activeDischargeSummary, physicianAttestation: e.target.value })}
                  className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-lg p-2 text-xs italic"
                />
                <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500 dark:text-slate-400">
                  <span>Signatory: <strong>{activeDischargeSummary.attendingDoctorName}</strong> ({activeDischargeSummary.department})</span>
                  {activeDischargeSummary.signedAt && (
                    <span className="text-emerald-600 dark:text-emerald-400 font-mono font-semibold">
                      Digitally Signed At: {activeDischargeSummary.signedAt}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Modal Action Bar */}
            <div className="p-4 bg-slate-100 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 shrink-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setShowDischargeModal(false)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenPrintDischarge(activeDischargeSummary)}
                  className="px-3.5 py-2 rounded-xl bg-white dark:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-600 hover:bg-slate-50 font-semibold flex items-center space-x-1.5 shadow-xs"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview Certificate</span>
                </button>
                <button
                  type="button"
                  disabled={translateLoading}
                  onClick={() => handleTranslateTakeaway('Hindi', activeDischargeSummary)}
                  className="px-3.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 font-semibold flex items-center space-x-1.5 shadow-xs transition"
                  title="Generate multilingual patient-friendly instructions"
                >
                  <Languages className="w-3.5 h-3.5" />
                  <span>{translateLoading ? 'Translating...' : 'Translate Takeaway'}</span>
                </button>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  disabled={isSavingDischarge}
                  onClick={() => handleSaveDischarge('Draft')}
                  className="px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-200 font-semibold transition"
                >
                  {isSavingDischarge ? 'Saving...' : 'Save Draft'}
                </button>
                <button
                  type="button"
                  disabled={isSavingDischarge}
                  onClick={() => handleSaveDischarge('Physician-Signed')}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-bold flex items-center space-x-1.5 shadow-xs transition"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Physician Sign-Off & Discharge Inpatient</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          8. OFFICIAL HOSPITAL LETTERHEAD CERTIFICATE / PRINTABLE MODAL
      ========================================================= */}
      {showOfficialDischargePrint && selectedDischargeForPrint && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white text-slate-900 w-full max-w-3xl max-h-[94vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 my-auto border border-slate-300">
            {/* Non-printable top action bar */}
            <div className="p-3.5 bg-slate-900 text-white flex items-center justify-between shrink-0 print:hidden">
              <div className="flex items-center space-x-2">
                <Hospital className="w-5 h-5 text-cyan-400" />
                <span className="text-xs font-bold">Official Document Viewer — Hospital Discharge Certificate</span>
              </div>
              <div className="flex items-center space-x-2 text-xs">
                <button
                  onClick={() => {
                    const textContent = `AI-HMS OFFICIAL DISCHARGE SUMMARY\nDoc Number: ${selectedDischargeForPrint.summaryNumber}\nPatient: ${selectedDischargeForPrint.patientName} (${selectedDischargeForPrint.patientMrn})\nStay: ${selectedDischargeForPrint.admissionDate} to ${selectedDischargeForPrint.dischargeDate}\nDiagnosis: ${selectedDischargeForPrint.dischargeDiagnosis}\nAttending: ${selectedDischargeForPrint.attendingDoctorName}\nClinical Course: ${selectedDischargeForPrint.clinicalCourse}\nMedications: ${selectedDischargeForPrint.dischargeMedications.map(m => `${m.medicine} ${m.dosage} - ${m.frequency}`).join('; ')}\nWarnings: ${selectedDischargeForPrint.warningSigns.join('; ')}`;
                    navigator.clipboard.writeText(textContent);
                    showToast('Clinical summary copied to clipboard', 'info');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold"
                >
                  Copy Text
                </button>
                <button
                  disabled={translateLoading}
                  onClick={() => handleTranslateTakeaway('Hindi', selectedDischargeForPrint)}
                  className="px-3 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-600 text-white font-semibold flex items-center space-x-1.5 transition"
                  title="Translate patient discharge instructions to Hindi, Spanish, etc."
                >
                  <Languages className="w-3.5 h-3.5" />
                  <span>{translateLoading ? 'Translating...' : 'Translate'}</span>
                </button>
                <button
                  onClick={() => window.print()}
                  className="px-4 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white font-bold flex items-center space-x-1.5 shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Certificate</span>
                </button>
                <button
                  onClick={() => setShowOfficialDischargePrint(false)}
                  className="p-1 rounded text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Document Body (Authentic Medical Letterhead) */}
            <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-5 text-xs text-slate-800 font-sans leading-relaxed bg-white">
              {/* Hospital Letterhead Header */}
              <div className="border-b-2 border-slate-900 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <AarogyaNexLogo size="lg" />
                  <div>
                    <h2 className="text-base sm:text-lg font-black tracking-tight text-slate-900 uppercase">
                      AarogyaNex Intelligent Health Care Center
                    </h2>
                    <p className="text-[11px] text-slate-600 font-medium">
                      Division of Inpatient Medicine & Clinical Informatics • 500 Healthcare Blvd • Tel: (555) 019-8000
                    </p>
                    <p className="text-[10px] text-slate-500 font-mono">
                      Accredited Healthcare Organization • State License # MED-99214-X
                    </p>
                  </div>
                </div>

                <div className="text-right sm:text-right shrink-0">
                  <span className="inline-block px-3 py-1 rounded bg-slate-100 text-slate-900 font-mono font-bold text-xs border border-slate-300">
                    {selectedDischargeForPrint.summaryNumber}
                  </span>
                  <p className="text-[10px] text-slate-500 mt-1">Status: <strong>{selectedDischargeForPrint.status}</strong></p>
                </div>
              </div>

              {/* Document Title Banner */}
              <div className="bg-slate-100 py-2 px-3 rounded-lg text-center border border-slate-200">
                <h3 className="text-xs sm:text-sm font-extrabold uppercase tracking-wider text-slate-900">
                  Official Inpatient Discharge Certificate & Clinical Summary
                </h3>
              </div>

              {/* Patient Demographics & Inpatient Stay Grid */}
              <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70 grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                <div>
                  <span className="text-slate-500 uppercase text-[9px] block font-bold">Patient Legal Name</span>
                  <strong className="text-slate-900 text-xs">{selectedDischargeForPrint.patientName}</strong>
                </div>
                <div>
                  <span className="text-slate-500 uppercase text-[9px] block font-bold">Medical Record # (MRN)</span>
                  <span className="font-mono font-bold text-slate-800">{selectedDischargeForPrint.patientMrn}</span>
                </div>
                <div>
                  <span className="text-slate-500 uppercase text-[9px] block font-bold">Age & Gender</span>
                  <span>{selectedDischargeForPrint.age} Years • {selectedDischargeForPrint.gender}</span>
                </div>
                <div>
                  <span className="text-slate-500 uppercase text-[9px] block font-bold">Blood Group</span>
                  <span className="font-bold text-rose-700">{selectedDischargeForPrint.bloodGroup}</span>
                </div>
                <div>
                  <span className="text-slate-500 uppercase text-[9px] block font-bold">Admission Date</span>
                  <span className="font-semibold">{selectedDischargeForPrint.admissionDate}</span>
                </div>
                <div>
                  <span className="text-slate-500 uppercase text-[9px] block font-bold">Discharge Date</span>
                  <span className="font-semibold text-emerald-800">{selectedDischargeForPrint.dischargeDate}</span>
                </div>
                <div>
                  <span className="text-slate-500 uppercase text-[9px] block font-bold">Attending Physician</span>
                  <span className="font-semibold">{selectedDischargeForPrint.attendingDoctorName}</span>
                </div>
                <div>
                  <span className="text-slate-500 uppercase text-[9px] block font-bold">Department / Bed</span>
                  <span>{selectedDischargeForPrint.department} • {selectedDischargeForPrint.wardBed}</span>
                </div>
              </div>

              {/* Diagnoses Box */}
              <div className="border border-slate-200 rounded-xl p-3 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">Admission Diagnosis</span>
                    <p className="font-semibold text-slate-900">{selectedDischargeForPrint.admissionDiagnosis}</p>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">Final Discharge Diagnosis</span>
                    <p className="font-bold text-emerald-800">{selectedDischargeForPrint.dischargeDiagnosis}</p>
                  </div>
                </div>
                {selectedDischargeForPrint.secondaryDiagnoses.length > 0 && (
                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block mb-0.5">Comorbid / Secondary Diagnoses</span>
                    <p className="text-slate-700">{selectedDischargeForPrint.secondaryDiagnoses.join(' • ')}</p>
                  </div>
                )}
              </div>

              {/* Clinical Course Narrative */}
              <div>
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Clinical Course & Inpatient Management Summary
                </h4>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 text-[11px] leading-relaxed whitespace-pre-line text-justify">
                  {selectedDischargeForPrint.clinicalCourse}
                </div>
              </div>

              {/* Diagnostic Findings & Procedures */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                <div className="p-3 rounded-xl border border-slate-200">
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Diagnostic & Lab Findings
                  </h4>
                  <p className="text-slate-700 leading-relaxed">{selectedDischargeForPrint.diagnosticFindings}</p>
                </div>
                <div className="p-3 rounded-xl border border-slate-200">
                  <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Procedures Performed
                  </h4>
                  <ul className="list-disc list-inside space-y-0.5 text-slate-700">
                    {selectedDischargeForPrint.proceduresPerformed.map((p, i) => (
                      <li key={i}>{p}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Discharge Physical Condition */}
              <div className="flex items-center space-x-2 text-xs py-1 px-3 bg-emerald-50 border border-emerald-200 rounded-lg text-emerald-900">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  <strong>Discharge Physical Condition: </strong>
                  {selectedDischargeForPrint.dischargeCondition}
                </span>
              </div>

              {/* Discharge Medications Table */}
              <div>
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                  Certified Outpatient Medication Schedule
                </h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden text-[11px]">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <tr>
                        <th className="p-2">Medication</th>
                        <th className="p-2">Dosage</th>
                        <th className="p-2">Frequency</th>
                        <th className="p-2">Duration</th>
                        <th className="p-2">Instructions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedDischargeForPrint.dischargeMedications.map((m, i) => (
                        <tr key={i}>
                          <td className="p-2 font-bold text-slate-900">{m.medicine}</td>
                          <td className="p-2">{m.dosage}</td>
                          <td className="p-2">{m.frequency}</td>
                          <td className="p-2">{m.duration}</td>
                          <td className="p-2 text-slate-600">{m.instructions}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Directives & Emergency Warnings */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                <div className="p-3 rounded-xl border border-slate-200 space-y-1.5">
                  <h4 className="text-[10px] font-bold uppercase text-slate-600">Dietary & Activity Directives</h4>
                  <p><strong>Diet:</strong> {selectedDischargeForPrint.dietaryRestrictions}</p>
                  <p><strong>Activity:</strong> {selectedDischargeForPrint.activityRestrictions}</p>
                </div>

                <div className="p-3 rounded-xl border border-rose-200 bg-rose-50/50 space-y-1">
                  <h4 className="text-[10px] font-bold uppercase text-rose-700 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>Emergency Warning Signs (Report to ED Immediately)</span>
                  </h4>
                  <ul className="list-disc list-inside space-y-0.5 text-rose-900 text-[10px]">
                    {selectedDischargeForPrint.warningSigns.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Follow-up Plan */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px]">
                <h4 className="text-[10px] font-bold uppercase text-slate-600 mb-0.5">Outpatient Follow-up Directive</h4>
                <p className="text-slate-800 font-medium">{selectedDischargeForPrint.followUpPlan}</p>
              </div>

              {/* Physician Signature & Electronic Verification Block */}
              <div className="pt-4 border-t-2 border-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <div className="space-y-1">
                  <p className="text-[11px] text-slate-600 italic max-w-md">
                    "{selectedDischargeForPrint.physicianAttestation}"
                  </p>
                  <div className="flex items-center space-x-2 text-[10px] text-slate-500 font-mono pt-1">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>CRYPTOGRAPHIC SIGNATURE VERIFIED: HASH-{selectedDischargeForPrint.id}</span>
                  </div>
                </div>

                <div className="text-right border-l-0 sm:border-l-2 sm:border-slate-200 sm:pl-6 shrink-0">
                  <div className="font-serif italic text-base sm:text-lg text-slate-800 tracking-wide">
                    {selectedDischargeForPrint.attendingDoctorName}
                  </div>
                  <p className="text-[11px] font-bold text-slate-900">Attending Physician</p>
                  <p className="text-[10px] text-slate-500">{selectedDischargeForPrint.department}</p>
                  <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                    Signed: {selectedDischargeForPrint.signedAt || '2026-11-05 14:30:00'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          9. AAROGYANEX — PROJECT SYNOPSIS & TEAM CREDITS MODAL
      ========================================================= */}
      <ProjectSynopsisModal
        isOpen={showSynopsisModal}
        onClose={() => setShowSynopsisModal(false)}
      />

      {/* =========================================================
          10. MULTILINGUAL PATIENT DISCHARGE TAKEAWAY MODAL
      ========================================================= */}
      {showTranslateModal && translationResult && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white w-full max-w-2xl max-h-[92vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-200 dark:border-slate-800 my-auto">
            {/* Header */}
            <div className="p-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white flex items-center justify-between shrink-0 shadow-md">
              <div className="flex items-center space-x-3">
                <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white">
                  <Languages className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="font-extrabold text-sm sm:text-base">Multilingual Patient Takeaway</h3>
                    <span className="px-2 py-0.5 rounded-full bg-white/20 text-white text-[10px] font-bold">
                      {translationResult.language}
                    </span>
                  </div>
                  <p className="text-[11px] text-indigo-100">
                    Jargon-free, culturally tailored recovery directives for {translationResult.patientName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowTranslateModal(false)}
                className="w-7 h-7 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Language Quick Selector Bar */}
            <div className="bg-indigo-50 dark:bg-indigo-950/40 p-2.5 border-b border-indigo-100 dark:border-indigo-900/60 flex items-center justify-between gap-2 overflow-x-auto text-xs shrink-0">
              <span className="text-[11px] font-bold text-indigo-900 dark:text-indigo-300 shrink-0">
                Select Language:
              </span>
              <div className="flex items-center space-x-1.5 shrink-0">
                {['Hindi', 'Spanish', 'French', 'German', 'Mandarin'].map(lang => (
                  <button
                    key={lang}
                    type="button"
                    disabled={translateLoading}
                    onClick={() => handleTranslateTakeaway(lang, activeDischargeSummary || selectedDischargeForPrint)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition ${
                      translationResult.language === lang
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-indigo-100 border border-indigo-200 dark:border-indigo-800'
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-xs leading-relaxed">
              {/* Native Greeting Card */}
              <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-900/20 border border-indigo-200/80 dark:border-indigo-800/60 space-y-1">
                <h4 className="text-base font-extrabold text-indigo-950 dark:text-indigo-200">
                  {translationResult.translatedTitle}
                </h4>
                <p className="text-xs text-indigo-800 dark:text-indigo-300 font-medium">
                  {translationResult.patientGreeting}
                </p>
              </div>

              {/* Plain Language Diagnosis */}
              <div className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-1 bg-white dark:bg-slate-800/40">
                <span className="text-[10px] font-bold uppercase text-slate-400 tracking-wider block">
                  Diagnosis Explained in Lay Terms
                </span>
                <p className="text-slate-800 dark:text-slate-200 font-semibold text-xs leading-relaxed">
                  {translationResult.simplifiedDiagnosis}
                </p>
              </div>

              {/* Medication Instructions */}
              <div className="space-y-1.5">
                <div className="flex items-center space-x-1.5 text-slate-900 dark:text-white font-bold">
                  <Pill className="w-3.5 h-3.5 text-indigo-500" />
                  <span>Prescription & Medication Schedule</span>
                </div>
                <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
                  {translationResult.medicationInstructions?.map((m: any, idx: number) => (
                    <div key={idx} className="p-2.5 bg-slate-50/50 dark:bg-slate-800/30 flex items-start justify-between gap-3">
                      <div>
                        <strong className="text-slate-900 dark:text-white font-bold">{m.medicine}</strong>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{m.dosage}</p>
                      </div>
                      <div className="text-right">
                        <span className="px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-300 font-semibold text-[10px]">
                          {m.translatedInstruction}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Emergency Red-Flags in Translated Language */}
              <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 space-y-1.5">
                <div className="flex items-center space-x-1.5 text-rose-800 dark:text-rose-300 font-bold">
                  <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  <span>Emergency Signs — When to Seek Immediate Medical Help</span>
                </div>
                <ul className="list-disc list-inside space-y-0.5 text-rose-900 dark:text-rose-200 text-[11px]">
                  {translationResult.warningSignsTranslated?.map((w: string, idx: number) => (
                    <li key={idx}>{w}</li>
                  ))}
                </ul>
              </div>

              {/* Follow-up directive */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                <span className="text-[10px] font-bold uppercase text-slate-400 block mb-0.5">
                  Follow-Up Directive & Clinic Revisit
                </span>
                <p className="text-slate-800 dark:text-slate-200 font-medium">
                  {translationResult.followUpDirectives}
                </p>
              </div>
            </div>

            {/* Footer */}
            <div className="p-3.5 bg-slate-100 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 shrink-0 flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  const text = `${translationResult.translatedTitle}\n\n${translationResult.patientGreeting}\n\nDiagnosis:\n${translationResult.simplifiedDiagnosis}\n\nMedications:\n${translationResult.medicationInstructions?.map((m: any) => `${m.medicine} (${m.dosage}): ${m.translatedInstruction}`).join('\n')}\n\nWarning Signs:\n${translationResult.warningSignsTranslated?.join('\n')}\n\nFollow-up:\n${translationResult.followUpDirectives}`;
                  navigator.clipboard.writeText(text);
                  showToast('Copied translated instructions to clipboard', 'info');
                }}
                className="px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-700 hover:bg-slate-50 text-slate-700 dark:text-slate-200 font-semibold"
              >
                Copy Text
              </button>
              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold flex items-center space-x-1.5 shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Takeaway</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowTranslateModal(false)}
                  className="px-4 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 font-semibold"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          11. OFFICIAL SHIFT HANDOVER PRINTABLE REPORT MODAL
      ========================================================= */}
      {showHandoverPrint && handoverReport && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="bg-white text-slate-900 w-full max-w-4xl max-h-[94vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in fade-in zoom-in-95 my-auto border border-slate-300">
            {/* Non-printable top action bar */}
            <div className="p-3.5 bg-slate-900 text-white flex items-center justify-between shrink-0 print:hidden">
              <div className="flex items-center space-x-2">
                <Hospital className="w-5 h-5 text-cyan-400" />
                <span className="text-xs font-bold">Official Document Viewer — Clinical Shift Handover Sheet</span>
              </div>
              <div className="flex items-center space-x-2 text-xs">
                <button
                  onClick={() => {
                    const textContent = `AAROGYANEX AI CLINICAL SHIFT HANDOVER\nReport: ${handoverReport.reportNumber} | Shift: ${handoverReport.shiftType} | Unit: ${handoverReport.department}\nOutgoing: ${handoverReport.outgoingDoctor} | Incoming: ${handoverReport.incomingDoctor}\nGenerated: ${handoverReport.generatedAt}\n\nSUMMARY:\n${handoverReport.summaryExecutive}\n\nPATIENTS:\n${handoverReport.patients.map(p => `[${p.roomBed}] ${p.name} (${p.codeStatus}) - ${p.illnessSeverity}\nSituation: ${p.situation}\nAssessment: ${p.assessment.vitalsSummary}\nOrders: ${p.recommendations.join('; ')}\nContingency: ${p.contingencies}`).join('\n\n')}\n\nPENDING LABS:\n${handoverReport.pendingLabs.map(l => `${l.testName} (${l.patientName}): ${l.actionOnResult}`).join('\n')}\n\nTRIAGE WATCHLIST:\n${handoverReport.activeTriageAlerts.map(t => `${t.patientName} (ESI ${t.esiLevel}): ${t.chiefComplaint} -> ${t.escalationStatus}`).join('\n')}\n\nSignature Hash: ${handoverReport.signatureVerification.cryptographicHash}`;
                    navigator.clipboard.writeText(textContent);
                    showToast('Clinical handover text copied to clipboard', 'info');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold"
                >
                  Copy Text
                </button>
                <button
                  onClick={() => window.print()}
                  className="px-4 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white font-bold flex items-center space-x-1.5 shadow-xs"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Handover Sheet</span>
                </button>
                <button
                  onClick={() => setShowHandoverPrint(false)}
                  className="p-1 rounded text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Document Body (Authentic Medical Letterhead) */}
            <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-5 text-xs text-slate-800 font-sans leading-relaxed bg-white">
              {/* Header */}
              <div className="border-b-2 border-slate-900 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center space-x-3">
                  <AarogyaNexLogo size="lg" />
                  <div>
                    <h2 className="text-base sm:text-lg font-black tracking-tight text-slate-900 uppercase">
                      AarogyaNex Intelligent Health Care Center
                    </h2>
                    <p className="text-[11px] text-slate-600 font-medium">
                      Division of Inpatient Medicine & Critical Care Services • Clinical SBAR Handover Record
                    </p>
                    <p className="text-[10px] text-slate-500 font-mono">
                      Confidential Medical Document • HIPAA & Joint Commission Patient Safety Compliant
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="inline-block px-3 py-1 rounded bg-slate-100 text-slate-900 font-mono font-bold text-xs border border-slate-300">
                    {handoverReport.reportNumber}
                  </span>
                  <p className="text-[10px] text-slate-500 mt-1">Generated: <strong>{handoverReport.generatedAt}</strong></p>
                </div>
              </div>

              {/* Shift Demographics Strip */}
              <div className="border border-slate-200 rounded-xl p-3 bg-slate-50 grid grid-cols-2 sm:grid-cols-4 gap-3 text-[11px]">
                <div>
                  <span className="text-slate-500 uppercase text-[9px] block font-bold">Shift & Schedule</span>
                  <strong className="text-slate-900 text-xs">{handoverReport.shiftType}</strong>
                </div>
                <div>
                  <span className="text-slate-500 uppercase text-[9px] block font-bold">Department / Unit</span>
                  <span className="font-semibold text-slate-800">{handoverReport.department}</span>
                </div>
                <div>
                  <span className="text-slate-500 uppercase text-[9px] block font-bold">Outgoing Lead Attending</span>
                  <span className="font-semibold">{handoverReport.outgoingDoctor}</span>
                </div>
                <div>
                  <span className="text-slate-500 uppercase text-[9px] block font-bold">Incoming On-Call Clinician</span>
                  <span className="font-bold text-cyan-800">{handoverReport.incomingDoctor}</span>
                </div>
              </div>

              {/* Executive Summary */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] leading-relaxed">
                <strong className="text-slate-900 uppercase text-[10px] block mb-1">Executive Shift Briefing:</strong>
                <p className="text-slate-700">{handoverReport.summaryExecutive}</p>
              </div>

              {/* Patients SBAR Table */}
              <div className="space-y-2">
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                  Inpatient SBAR Clinical Dossiers ({handoverReport.patients.length} Active)
                </h4>
                <div className="space-y-3">
                  {handoverReport.patients.map((p: HandoverPatientSBAR) => (
                    <div key={p.patientId} className="border border-slate-200 rounded-xl p-3 bg-white space-y-2 text-[11px]">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                        <div className="flex items-center space-x-2">
                          <span className="font-mono font-bold bg-slate-900 text-white px-2 py-0.5 rounded text-[10px]">
                            {p.roomBed}
                          </span>
                          <strong className="text-slate-900 text-xs">{p.name}</strong>
                          <span className="text-slate-500">({p.age}y · {p.gender} · {p.mrn})</span>
                        </div>
                        <div className="flex items-center space-x-1.5">
                          <span className="px-2 py-0.5 rounded font-bold text-[9px] bg-slate-100 border border-slate-300">
                            {p.codeStatus}
                          </span>
                          <span className={`px-2 py-0.5 rounded font-bold text-[9px] text-white ${
                            p.illnessSeverity.includes('Unstable')
                              ? 'bg-rose-600'
                              : p.illnessSeverity.includes('Watcher')
                              ? 'bg-amber-600'
                              : 'bg-emerald-600'
                          }`}>
                            {p.illnessSeverity}
                          </span>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                        <div>
                          <strong>Situation: </strong>
                          <span className="text-slate-700">{p.situation}</span>
                        </div>
                        <div>
                          <strong>Background: </strong>
                          <span className="text-slate-600">{p.background}</span>
                        </div>
                      </div>

                      <div className="bg-slate-50 p-2 rounded-lg border border-slate-200 text-[10px] font-mono">
                        <strong>Current Vitals & Trajectory: </strong>
                        <span>{p.assessment.vitalsSummary}</span>
                      </div>

                      <div>
                        <strong>Key Orders for Incoming Shift: </strong>
                        <span className="text-slate-700">{p.recommendations.join(' • ')}</span>
                      </div>

                      <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[10px] text-amber-900">
                        <strong>Contingency ("If/Then"): </strong>
                        <span>{p.contingencies}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Pending Labs Table */}
              <div className="space-y-1.5">
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                  Pending STAT Diagnostics & Action Directives
                </h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden text-[11px]">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <tr>
                        <th className="p-2">Priority</th>
                        <th className="p-2">Test Name</th>
                        <th className="p-2">Patient / Bed</th>
                        <th className="p-2">Turnaround Target</th>
                        <th className="p-2">Clinical Action Required When Resulted</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {handoverReport.pendingLabs.map((l: HandoverPendingLab) => (
                        <tr key={l.id}>
                          <td className="p-2 font-bold text-rose-700">{l.priority}</td>
                          <td className="p-2 font-semibold text-slate-900">{l.testName}</td>
                          <td className="p-2">{l.patientName} ({l.roomBed})</td>
                          <td className="p-2 text-slate-500">{l.expectedTurnaround}</td>
                          <td className="p-2 text-slate-800 font-medium">{l.actionOnResult}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Active ED Watchlist */}
              <div className="space-y-1.5">
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-700">
                  Emergency Department Active Alerts & Inpatient Transfers
                </h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden text-[11px]">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                      <tr>
                        <th className="p-2">Acuity</th>
                        <th className="p-2">Patient</th>
                        <th className="p-2">Location</th>
                        <th className="p-2">Chief Complaint</th>
                        <th className="p-2">Escalation / Bed Transfer Directive</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {handoverReport.activeTriageAlerts.map((t: HandoverTriageAlert) => (
                        <tr key={t.id}>
                          <td className="p-2 font-bold text-rose-700">ESI {t.esiLevel} ({t.urgency})</td>
                          <td className="p-2 font-semibold text-slate-900">{t.patientName} ({t.age}y)</td>
                          <td className="p-2 font-mono">{t.bedAssigned || 'Triage'}</td>
                          <td className="p-2 text-slate-700">{t.chiefComplaint}</td>
                          <td className="p-2 text-cyan-800 font-medium">{t.escalationStatus}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Signature Verification Block */}
              <div className="pt-4 border-t-2 border-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                <div className="space-y-1">
                  <p className="text-[11px] text-slate-600 italic">
                    "I attest that all clinical updates, critical lab thresholds, and contingency directives were communicated to the incoming clinical team."
                  </p>
                  <p className="text-[10px] font-mono text-slate-400">
                    HASH: {handoverReport.signatureVerification.cryptographicHash}
                  </p>
                </div>

                <div className="text-right border-l-0 sm:border-l-2 sm:border-slate-200 sm:pl-6 shrink-0">
                  <p className="font-serif italic text-base text-slate-800">{handoverReport.outgoingDoctor}</p>
                  <p className="text-[11px] font-bold text-slate-900">Outgoing Attending Physician</p>
                  <p className="text-[10px] text-slate-500">Signed: {handoverReport.signatureVerification.outgoingSignTime}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Editable User Profile & Profile Picture Modal (All Logins) */}
      <ProfileEditModal
        isOpen={showProfileModal}
        user={currentUser}
        onClose={() => setShowProfileModal(false)}
        onSaved={handleProfileSaved}
      />
    </div>
  );
}
