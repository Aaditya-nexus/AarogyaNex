import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Languages,
  Loader2,
  MapPin,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  Search,
  Send,
  ShieldCheck,
  Stethoscope,
  ThumbsUp,
  Video,
  VideoOff,
  X
} from 'lucide-react';
import type { Doctor, OnlineConsultation, Patient, User } from '../types';
import {
  PRACTO_VERIFIED_DOCTORS,
  buildPractoConsultUrl,
  filterTelemedicineDoctors,
  type TelemedicineDoctorProfile
} from '../utils/consultLogic';
import type { ConsultHandoffPayload } from './NearestHospitalModule';
import { api } from '../services/api';

interface OnlineConsultModuleProps {
  currentUser: User;
  doctors: Doctor[];
  patients: Patient[];
  handoffPayload: ConsultHandoffPayload | null;
  onClearHandoff: () => void;
  onOpenHospitalFinder: () => void;
  showToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const SPECIALTY_TABS = [
  'All',
  'Cardiology',
  'Neurology',
  'Pulmonology',
  'Orthopedics',
  'Pediatrics',
  'General Medicine',
  'Dermatology',
  'Gynecology'
];

const CITY_FILTERS = ['All', 'Delhi', 'Patna', 'Bengaluru'];

export const OnlineConsultModule: React.FC<OnlineConsultModuleProps> = ({
  currentUser,
  doctors,
  patients,
  handoffPayload,
  onClearHandoff,
  onOpenHospitalFinder,
  showToast
}) => {
  const [activeTab, setActiveTab] = useState<'directory' | 'consults'>('directory');
  const [specialtyFilter, setSpecialtyFilter] = useState<string>('All');
  const [cityFilter, setCityFilter] = useState<string>('All');
  const [availableNowOnly, setAvailableNowOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [consultations, setConsultations] = useState<OnlineConsultation[]>([]);
  const [loadingConsults, setLoadingConsults] = useState<boolean>(true);
  const [activeConsultId, setActiveConsultId] = useState<string | null>(null);

  // Booking modal state
  const [bookingDoctor, setBookingDoctor] = useState<TelemedicineDoctorProfile | null>(null);
  const [bookingMode, setBookingMode] = useState<'Video Call' | 'Live Chat'>('Video Call');
  const [bookingSlot, setBookingSlot] = useState<string>('Instant (5 mins)');
  const [bookName, setBookName] = useState<string>('');
  const [bookAge, setBookAge] = useState<string>('32');
  const [bookGender, setBookGender] = useState<'Male' | 'Female' | 'Other'>('Male');
  const [bookIssue, setBookIssue] = useState<string>('');
  const [submittingBooking, setSubmittingBooking] = useState<boolean>(false);

  // Live consultation room controls
  const [chatDraft, setChatDraft] = useState<string>('');
  const [sendingMsg, setSendingMsg] = useState<boolean>(false);
  const [micOn, setMicOn] = useState<boolean>(true);
  const [camOn, setCamOn] = useState<boolean>(true);
  const [callSeconds, setCallSeconds] = useState<number>(0);

  // Real doctors listed on Practo (each links directly to their live practo.com profile)
  const practoDoctors = PRACTO_VERIFIED_DOCTORS;

  const filteredDoctors = useMemo(
    () =>
      filterTelemedicineDoctors(practoDoctors, {
        specialty: specialtyFilter,
        city: cityFilter,
        availableNowOnly,
        query: searchQuery
      }),
    [practoDoctors, specialtyFilter, cityFilter, availableNowOnly, searchQuery]
  );

  // Load persisted consultations from SQLite
  useEffect(() => {
    let active = true;
    setLoadingConsults(true);
    api
      .getOnlineConsultations()
      .then(res => {
        if (active) {
          setConsultations(res.consultations || []);
          if (!activeConsultId && res.consultations?.length > 0) {
            setActiveConsultId(res.consultations[0].id);
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingConsults(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Pre-fill specialty & booking intake if handed off from Nearest Hospital Finder
  useEffect(() => {
    if (!handoffPayload) return;
    setBookName(handoffPayload.patientName);
    setBookAge(String(handoffPayload.patientAge));
    setBookGender(handoffPayload.patientGender);
    setBookIssue(handoffPayload.issue);
    const rec = handoffPayload.recommendedSpecialty.toLowerCase();
    if (SPECIALTY_TABS.includes(handoffPayload.recommendedSpecialty)) {
      setSpecialtyFilter(handoffPayload.recommendedSpecialty);
    } else if (rec.includes('ob-gyn') || rec.includes('matern') || rec.includes('gynec')) {
      setSpecialtyFilter('Gynecology');
    } else if (rec.includes('general') || rec.includes('internal')) {
      setSpecialtyFilter('General Medicine');
    } else if (rec.includes('derm') || rec.includes('skin')) {
      setSpecialtyFilter('Dermatology');
    }
    setActiveTab('directory');
  }, [handoffPayload]);

  const activeConsult = useMemo(
    () => consultations.find(c => c.id === activeConsultId) || null,
    [consultations, activeConsultId]
  );

  // Live call duration counter while in active Video consultation
  useEffect(() => {
    if (activeTab !== 'consults' || !activeConsult || activeConsult.status !== 'In Consultation') {
      return;
    }
    const timer = window.setInterval(() => {
      setCallSeconds(s => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeTab, activeConsult?.id, activeConsult?.status]);

  const openBookingForDoctor = (doc: TelemedicineDoctorProfile, mode: 'Video Call' | 'Live Chat') => {
    setBookingDoctor(doc);
    setBookingMode(mode);
    setBookingSlot(doc.availableSlots[0] || 'Instant (5 mins)');
    if (!bookName) {
      const matchedPatient =
        currentUser.role === 'patient'
          ? patients.find(p => p.email.toLowerCase() === currentUser.email.toLowerCase())
          : undefined;
      setBookName(matchedPatient?.name || (currentUser.role === 'patient' ? currentUser.name : ''));
      setBookAge(matchedPatient ? String(matchedPatient.age) : '34');
      setBookGender(matchedPatient?.gender || 'Male');
    }
  };

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingDoctor) return;
    if (!bookName.trim() || !bookIssue.trim()) {
      showToast('Please enter patient name and symptoms to start the consultation.', 'error');
      return;
    }

    setSubmittingBooking(true);
    try {
      const res = await api.createOnlineConsultation({
        patientName: bookName.trim(),
        patientAge: Number(bookAge) || 30,
        patientGender: bookGender,
        patientId: handoffPayload?.patientId,
        doctorId: bookingDoctor.id,
        doctorName: bookingDoctor.name,
        specialty: bookingDoctor.department,
        qualification: bookingDoctor.qualification,
        mode: bookingMode,
        slot: bookingSlot,
        issueSummary: bookIssue.trim(),
        consultationFee: bookingDoctor.consultationFee
      });

      setConsultations(prev => [res.consultation, ...prev]);
      setActiveConsultId(res.consultation.id);
      setBookingDoctor(null);
      setCallSeconds(0);
      setActiveTab('consults');
      if (handoffPayload) onClearHandoff();
      showToast(`Online consultation ${res.consultation.consultCode} started with ${bookingDoctor.name}.`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Failed to start online consultation.', 'error');
    } finally {
      setSubmittingBooking(false);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConsult || !chatDraft.trim()) return;
    setSendingMsg(true);
    try {
      const senderRole: 'patient' | 'doctor' = currentUser.role === 'doctor' ? 'doctor' : 'patient';
      const res = await api.sendConsultationMessage(activeConsult.id, {
        text: chatDraft.trim(),
        sender: senderRole,
        senderName: senderRole === 'doctor' ? currentUser.name : activeConsult.patientName
      });
      setConsultations(prev => prev.map(c => (c.id === res.consultation.id ? res.consultation : c)));
      setChatDraft('');
    } catch (err: any) {
      showToast(err?.message || 'Could not send message.', 'error');
    } finally {
      setSendingMsg(false);
    }
  };

  const handleCompleteConsult = async (consult: OnlineConsultation) => {
    try {
      const res = await api.updateOnlineConsultation(consult.id, { status: 'Completed' });
      setConsultations(prev => prev.map(c => (c.id === res.consultation.id ? res.consultation : c)));
      showToast(`Consultation ${consult.consultCode} marked as Completed.`, 'success');
    } catch (err: any) {
      showToast(err?.message || 'Unable to update consultation status.', 'error');
    }
  };

  const handleDownloadCareSummary = (consult: OnlineConsultation) => {
    const lines = [
      'AAROGYANEX AI — ONLINE DOCTOR CONSULTATION CARE SUMMARY',
      `Consult Code: ${consult.consultCode}`,
      `Date: ${consult.createdAt}`,
      `Patient: ${consult.patientName} (${consult.patientAge} yrs, ${consult.patientGender})`,
      `Consulting Doctor: ${consult.doctorName} (${consult.qualification}) — ${consult.specialty}`,
      `Mode: ${consult.mode} | Slot: ${consult.slot}`,
      '',
      `Chief Complaint / Issue: ${consult.issueSummary}`,
      '',
      'DIGITAL e-PRESCRIPTION & ORDERS:',
      ...(consult.prescription.length
        ? consult.prescription.map(
            (rx, idx) =>
              `${idx + 1}. ${rx.medicine} — ${rx.dosage} | ${rx.frequency} | ${rx.duration}${rx.notes ? ` (${rx.notes})` : ''}`
          )
        : ['No medications prescribed yet.']),
      '',
      `Clinical Advice: ${consult.doctorAdvice || 'Follow up if symptoms persist.'}`,
      '',
      'Note: Educational telemedicine care summary. In an emergency, seek immediate in-person hospital care.'
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${consult.consultCode}-care-summary.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Downloaded digital care summary (${consult.consultCode}).`, 'success');
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const initialsOf = (name: string) =>
    name
      .replace(/^Dr\.\s*/i, '')
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map(p => p[0].toUpperCase())
      .join('');

  return (
    <div className="space-y-5">
      {/* Header Strip */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-700 dark:text-cyan-400">
            <Stethoscope className="w-4 h-4" />
            <span>Practo Verified Doctors · Direct Redirect to Practo Platform</span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight mt-0.5">
            Online Doctor Consultation (Practo)
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Click any verified doctor to open their real profile &amp; book directly on Practo, or start an in-app teleconsultation.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab('directory')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                activeTab === 'directory'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Practo Doctors ({practoDoctors.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('consults')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition whitespace-nowrap ${
                activeTab === 'consults'
                  ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              My Consultations ({consultations.length})
            </button>
          </div>

          <a
            href={buildPractoConsultUrl({
              specialty: specialtyFilter !== 'All' ? specialtyFilter : undefined,
              city: cityFilter !== 'All' ? cityFilter : 'Delhi'
            })}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition whitespace-nowrap"
          >
            <span>Open Practo</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <button
            type="button"
            onClick={onOpenHospitalFinder}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold transition whitespace-nowrap"
          >
            <MapPin className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
            <span>Need In-Person Hospital?</span>
          </button>
        </div>
      </div>

      {/* Handoff Context Banner */}
      {handoffPayload && (
        <div className="bg-cyan-50 dark:bg-cyan-950/40 border border-cyan-200 dark:border-cyan-900 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-cyan-900 dark:text-cyan-200 space-y-0.5">
            <p className="font-bold">
              Patient Context Loaded: {handoffPayload.patientName} ({handoffPayload.patientAge} yrs,{' '}
              {handoffPayload.patientGender})
            </p>
            <p className="opacity-90">
              Reported Issue: &ldquo;{handoffPayload.issue}&rdquo; · Matched Specialty:{' '}
              <strong>{handoffPayload.recommendedSpecialty}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClearHandoff}
            className="text-xs font-semibold text-cyan-800 dark:text-cyan-300 hover:underline"
          >
            Clear Context
          </button>
        </div>
      )}

      {/* TAB 1: REAL PRACTO DOCTOR DIRECTORY */}
      {activeTab === 'directory' && (
        <div className="space-y-4">
          {/* Search, Specialty & City Filter Bar */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {SPECIALTY_TABS.map(spec => {
                  const active = specialtyFilter === spec;
                  return (
                    <button
                      key={spec}
                      type="button"
                      onClick={() => setSpecialtyFilter(spec)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap ${
                        active
                          ? 'bg-cyan-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                      }`}
                    >
                      {spec}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    data-testid="practo-doctor-search"
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    placeholder="Search doctor, hospital, or city..."
                    className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs w-60 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <select
                  aria-label="Filter Practo doctors by city"
                  value={cityFilter}
                  onChange={e => setCityFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold focus:outline-none focus:border-cyan-500"
                >
                  {CITY_FILTERS.map(city => (
                    <option key={city} value={city}>
                      {city === 'All' ? 'All Cities' : city}
                    </option>
                  ))}
                </select>

                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={availableNowOnly}
                    onChange={e => setAvailableNowOnly(e.target.checked)}
                    className="rounded border-slate-300 text-cyan-600 focus:ring-cyan-500"
                  />
                  <span>Available Now</span>
                </label>
              </div>
            </div>
          </div>

          {/* Doctor Grid */}
          {filteredDoctors.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-500 dark:text-slate-400 space-y-3">
              <p>
                No listed doctors matched your filter. Try clearing the search or search directly on Practo.
              </p>
              <a
                href={buildPractoConsultUrl({
                  doctorName: searchQuery.trim() || undefined,
                  specialty: specialtyFilter !== 'All' ? specialtyFilter : undefined,
                  city: cityFilter !== 'All' ? cityFilter : 'Delhi'
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs transition"
              >
                <span>Search on Practo Platform</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredDoctors.map(doc => (
                <div
                  key={doc.id}
                  data-testid="practo-doctor-card"
                  className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-sky-400 dark:hover:border-sky-700 hover:shadow-sm transition group"
                >
                  {/* Clicking the doctor header redirects directly to their real Practo profile */}
                  <a
                    href={doc.practoProfileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="practo-doctor-link"
                    title={`Open ${doc.name}'s verified profile on Practo`}
                    className="flex items-start gap-4 text-left focus:outline-none"
                  >
                    <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-600 to-cyan-700 text-white font-extrabold text-base flex items-center justify-center shrink-0 shadow-xs group-hover:scale-[1.02] transition">
                      {initialsOf(doc.name)}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white group-hover:text-sky-700 dark:group-hover:text-sky-400 transition flex items-center gap-1.5 flex-wrap">
                            <span>{doc.name}</span>
                            <ExternalLink className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                          </h3>
                          <span className="inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800/60 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                            <ShieldCheck className="w-3 h-3" />
                            <span>Listed on Practo · {doc.city}</span>
                          </span>
                        </div>
                        <span className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-white shrink-0">
                          ₹{doc.consultationFee}
                        </span>
                      </div>

                      <p className="text-xs font-semibold text-cyan-700 dark:text-cyan-400 pt-0.5">
                        {doc.department} · {doc.specialization}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{doc.qualification}</p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 flex items-center gap-1">
                        <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate">{doc.clinicName}</span>
                      </p>

                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400 pt-1">
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {doc.experienceYears} yrs exp
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                          <ThumbsUp className="w-3 h-3" />
                          {doc.satisfactionPercent}% ({doc.consultsCompleted} stories)
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Languages className="w-3 h-3" />
                          {doc.languages.join(', ')}
                        </span>
                      </div>
                    </div>
                  </a>

                  <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-1.5 text-xs">
                      <Clock
                        className={`w-3.5 h-3.5 ${
                          doc.availableNow ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
                        }`}
                      />
                      <span
                        className={`font-semibold ${
                          doc.availableNow ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {doc.nextSlot}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => openBookingForDoctor(doc, 'Video Call')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition whitespace-nowrap"
                      >
                        <Video className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                        <span>In-App Consult</span>
                      </button>
                      <a
                        href={doc.practoProfileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition whitespace-nowrap shadow-xs"
                      >
                        <span>Consult on Practo</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: MY CONSULTATIONS & LIVE TELEMEDICINE ROOM */}
      {activeTab === 'consults' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Consultation History List */}
          <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
            <h3 className="text-xs font-bold text-slate-900 dark:text-white flex items-center justify-between">
              <span>Booked Online Consultations</span>
              <span className="font-mono text-slate-400">{consultations.length}</span>
            </h3>

            {loadingConsults ? (
              <div className="py-6 flex items-center justify-center text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin mr-2" />
                Loading consultations...
              </div>
            ) : consultations.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400 space-y-2">
                <p>No online consultations booked yet.</p>
                <button
                  type="button"
                  onClick={() => setActiveTab('directory')}
                  className="px-3.5 py-2 rounded-xl bg-cyan-600 text-white font-bold text-xs"
                >
                  Browse Verified Doctors
                </button>
              </div>
            ) : (
              <div className="space-y-2 max-h-[540px] overflow-y-auto">
                {consultations.map(c => {
                  const isSelected = c.id === activeConsult?.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setActiveConsultId(c.id);
                        setCallSeconds(0);
                      }}
                      className={`w-full text-left p-3 rounded-xl border transition space-y-1 ${
                        isSelected
                          ? 'border-cyan-500 bg-cyan-50/50 dark:bg-cyan-950/30'
                          : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {c.doctorName}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500">{c.consultCode}</span>
                      </div>
                      <p className="text-[11px] text-cyan-700 dark:text-cyan-400 font-medium">
                        {c.specialty} · {c.mode}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                        {c.patientName} ({c.patientAge}y, {c.patientGender}) — {c.issueSummary}
                      </p>
                      <div className="flex items-center justify-between text-[10px] pt-1 text-slate-500">
                        <span>{c.slot}</span>
                        <span
                          className={`font-bold ${
                            c.status === 'Completed'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-cyan-600 dark:text-cyan-400'
                          }`}
                        >
                          {c.status}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Live Consultation Room (Video Stage + Chat + Digital e-Prescription) */}
          <div className="lg:col-span-8">
            {!activeConsult ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center text-xs text-slate-500">
                Select a consultation on the left or book a specialist to open your online consultation room.
              </div>
            ) : (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
                {/* Room Header */}
                <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {activeConsult.doctorName}
                      </h3>
                      <span className="text-xs text-slate-500">·</span>
                      <span className="text-xs font-semibold text-cyan-700 dark:text-cyan-400">
                        {activeConsult.specialty}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Patient: {activeConsult.patientName} ({activeConsult.patientAge} yrs, {activeConsult.patientGender}) ·{' '}
                      {activeConsult.consultCode} · {activeConsult.mode}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDownloadCareSummary(activeConsult)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold transition"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Care Summary</span>
                    </button>
                    {activeConsult.status !== 'Completed' && (
                      <button
                        type="button"
                        onClick={() => handleCompleteConsult(activeConsult)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Complete Consult</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Video Call Stage (if Video Call mode) */}
                {activeConsult.mode === 'Video Call' && (
                  <div className="bg-slate-950 text-white p-5 flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-slate-800">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-cyan-500 to-teal-600 flex items-center justify-center font-extrabold text-xl">
                        {initialsOf(activeConsult.doctorName)}
                      </div>
                      <div>
                        <p className="text-sm font-bold">{activeConsult.doctorName}</p>
                        <p className="text-xs text-slate-400">{activeConsult.qualification}</p>
                        <p className="text-xs font-mono tabular-nums text-emerald-400 mt-1">
                          {activeConsult.status === 'Completed'
                            ? 'Session Ended'
                            : `Encrypted Telehealth Session · ${formatTimer(callSeconds)}`}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setMicOn(v => !v)}
                        aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'}
                        className={`p-2.5 rounded-xl border transition ${
                          micOn
                            ? 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700'
                            : 'bg-rose-600 border-rose-500 text-white'
                        }`}
                      >
                        {micOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => setCamOn(v => !v)}
                        aria-label={camOn ? 'Turn off camera' : 'Turn on camera'}
                        className={`p-2.5 rounded-xl border transition ${
                          camOn
                            ? 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700'
                            : 'bg-rose-600 border-rose-500 text-white'
                        }`}
                      >
                        {camOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                      </button>
                      {activeConsult.status !== 'Completed' && (
                        <button
                          type="button"
                          onClick={() => handleCompleteConsult(activeConsult)}
                          aria-label="End video consultation"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition"
                        >
                          <PhoneOff className="w-4 h-4" />
                          <span>End Call</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Chat + Digital e-Prescription Split */}
                <div className="grid grid-cols-1 xl:grid-cols-12 divide-y xl:divide-y-0 xl:divide-x divide-slate-200 dark:divide-slate-800">
                  {/* Live Chat Thread */}
                  <div className="xl:col-span-7 flex flex-col h-[380px]">
                    <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50 dark:bg-slate-950/30">
                      {activeConsult.messages.map(msg => {
                        const isDoctor = msg.sender === 'doctor';
                        return (
                          <div key={msg.id} className={`flex flex-col ${isDoctor ? 'items-start' : 'items-end'}`}>
                            <span className="text-[10px] text-slate-400 mb-0.5 px-1">
                              {msg.senderName} · {msg.timestamp.slice(11, 16)}
                            </span>
                            <div
                              className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                                isDoctor
                                  ? 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100'
                                  : 'bg-cyan-600 text-white'
                              }`}
                            >
                              {msg.text}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <form
                      onSubmit={handleSendMessage}
                      className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 bg-white dark:bg-slate-900"
                    >
                      <input
                        type="text"
                        value={chatDraft}
                        onChange={e => setChatDraft(e.target.value)}
                        placeholder="Send symptom update or question to doctor..."
                        disabled={sendingMsg || activeConsult.status === 'Completed'}
                        className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs focus:outline-none focus:border-cyan-500 disabled:opacity-50"
                      />
                      <button
                        type="submit"
                        disabled={sendingMsg || !chatDraft.trim() || activeConsult.status === 'Completed'}
                        aria-label="Send consultation message"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold transition disabled:opacity-50"
                      >
                        {sendingMsg ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                        <span>Send</span>
                      </button>
                    </form>
                  </div>

                  {/* Digital e-Prescription & Clinical Advice */}
                  <div className="xl:col-span-5 p-4 space-y-3 overflow-y-auto max-h-[380px]">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                      <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      <span>Digital e-Prescription &amp; Care Plan</span>
                    </div>

                    {activeConsult.prescription.length === 0 ? (
                      <p className="text-xs text-slate-500">No e-prescription items added yet.</p>
                    ) : (
                      <div className="space-y-2">
                        {activeConsult.prescription.map((rx, idx) => (
                          <div
                            key={idx}
                            className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 space-y-0.5"
                          >
                            <p className="text-xs font-bold text-slate-900 dark:text-white">{rx.medicine}</p>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300">
                              {rx.dosage} · {rx.frequency} · {rx.duration}
                            </p>
                            {rx.notes && (
                              <p className="text-[10px] text-slate-500 dark:text-slate-400">{rx.notes}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {activeConsult.doctorAdvice && (
                      <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-900 dark:text-emerald-200 space-y-1">
                        <p className="font-bold flex items-center gap-1.5">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Doctor&rsquo;s Safety Advice</span>
                        </p>
                        <p className="text-[11px] leading-relaxed">{activeConsult.doctorAdvice}</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* BOOKING MODAL */}
      {bookingDoctor && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="book-online-consult-title"
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 id="book-online-consult-title" className="text-sm font-bold text-slate-900 dark:text-white">
                  Book Online Consult with {bookingDoctor.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {bookingDoctor.department} · {bookingDoctor.qualification} · Fee ₹{bookingDoctor.consultationFee}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingDoctor(null)}
                aria-label="Close booking dialog"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmBooking} className="p-5 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-6">
                  <label htmlFor="consult-patient-name" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Patient Name
                  </label>
                  <input
                    id="consult-patient-name"
                    type="text"
                    required
                    value={bookName}
                    onChange={e => setBookName(e.target.value)}
                    placeholder="Full name"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="consult-patient-age" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Age
                  </label>
                  <input
                    id="consult-patient-age"
                    type="number"
                    min={0}
                    max={120}
                    required
                    value={bookAge}
                    onChange={e => setBookAge(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="consult-patient-gender" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Gender
                  </label>
                  <select
                    id="consult-patient-gender"
                    value={bookGender}
                    onChange={e => setBookGender(e.target.value as 'Male' | 'Female' | 'Other')}
                    className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Consultation Mode
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(['Video Call', 'Live Chat'] as const).map(m => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setBookingMode(m)}
                        className={`py-2 rounded-xl border text-xs font-bold transition ${
                          bookingMode === m
                            ? 'bg-cyan-600 border-cyan-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label htmlFor="consult-slot" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Time Slot
                  </label>
                  <select
                    id="consult-slot"
                    value={bookingSlot}
                    onChange={e => setBookingSlot(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    {bookingDoctor.availableSlots.map(s => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="consult-issue" className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Health Issue / Symptoms
                </label>
                <textarea
                  id="consult-issue"
                  rows={3}
                  required
                  value={bookIssue}
                  onChange={e => setBookIssue(e.target.value)}
                  placeholder="Describe your symptoms, duration, and any current medications..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setBookingDoctor(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingBooking}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold transition disabled:opacity-50"
                >
                  {submittingBooking ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calendar className="w-4 h-4" />}
                  <span>Confirm &amp; Start Consult</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
