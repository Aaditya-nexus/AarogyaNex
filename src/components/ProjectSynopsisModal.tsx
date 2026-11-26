import React from 'react';
import {
  AlertCircle,
  Brain,
  ShieldCheck,
  Sparkles,
  Users,
  X
} from 'lucide-react';
import { AarogyaNexLogo } from './AarogyaNexLogo';

export interface ProjectTeamMember {
  serial: string;
  name: string;
  badge: string;
  isLeader?: boolean;
  role: string;
}

export const PROJECT_TEAM_MEMBERS: readonly ProjectTeamMember[] = [
  {
    serial: 'S.No 01',
    name: 'Aaditya Sahay',
    badge: 'Team Leader',
    isLeader: true,
    role: 'System Architecture, Full-Stack Engineering (React + Express + SQLite 3), Unlimited AI Doctor & Disease Agent & RBAC'
  },
  {
    serial: 'S.No 02',
    name: 'Anish Kumar Sinha',
    badge: 'Member',
    role: 'Hospital Finder & Turn-by-Turn Directions (500 km Range), Live GPS Geolocation & Google Maps Routes Integration'
  },
  {
    serial: 'S.No 03',
    name: 'Lakshya Kumar',
    badge: 'Member',
    role: 'Online Medicine Store (Tata 1mg — 126+ Medicines) & All-Directions Nearby Pharmacies Locator (1000 km Range)'
  },
  {
    serial: 'S.No 04',
    name: 'Abhinav Kumar Pandey',
    badge: 'Member',
    role: 'Online Doctor Consultations (Practo Telemedicine), Real-Doctor Appointments (500 km Range) & EHR Medical Records'
  },
  {
    serial: 'S.No 05',
    name: 'Shourya Suman',
    badge: 'Member',
    role: 'UI/UX Design, Animated Brand Identity, Passwordless Patient Portal, Document Vault & Security Audit Logging'
  }
] as const;

interface ProjectSynopsisModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ProjectSynopsisModal: React.FC<ProjectSynopsisModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Official Project Synopsis and Team"
      className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in"
    >
      <div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white w-full max-w-4xl max-h-[92vh] rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-slate-200 dark:border-slate-800 my-auto">
        {/* Modal Header */}
        <div className="p-5 bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-700 text-white flex items-center justify-between shrink-0 shadow-md">
          <div className="flex items-center space-x-3.5">
            <AarogyaNexLogo size="md" />
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-lg font-black tracking-tight">AarogyaNex</h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-400/30 text-emerald-100 text-[10px] font-bold tracking-wider uppercase border border-emerald-300/30">
                  Official Project Synopsis
                </span>
              </div>
              <p className="text-xs text-emerald-100 font-medium">
                Intelligent Health Care Management System • &ldquo;Connected Care. Smarter Operations. Safer Decisions.&rdquo;
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close project synopsis"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
          {/* Project Team Card */}
          <div className="bg-slate-50 dark:bg-slate-800/60 rounded-2xl p-5 border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center space-x-2">
                <Users className="w-4 h-4 text-emerald-500" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  Project Team Members
                </h3>
              </div>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 font-semibold">
                Academic Session Project Submission
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {PROJECT_TEAM_MEMBERS.map(member => (
                <div
                  key={member.serial}
                  data-testid={`team-member-${member.serial.replace(/\s+/g, '-').toLowerCase()}`}
                  className={`p-3 rounded-xl bg-white dark:bg-slate-900 shadow-xs border ${
                    member.isLeader
                      ? 'border-emerald-200 dark:border-emerald-900/60'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-[10px] font-mono ${
                        member.isLeader
                          ? 'text-emerald-600 dark:text-emerald-400 font-bold'
                          : 'text-slate-400'
                      }`}
                    >
                      {member.serial}
                    </span>
                    {member.isLeader ? (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/40 text-emerald-700 dark:text-emerald-300 text-[9px] font-extrabold uppercase">
                        {member.badge}
                      </span>
                    ) : (
                      <span className="text-[9px] text-slate-500 uppercase font-semibold">
                        {member.badge}
                      </span>
                    )}
                  </div>
                  <p
                    className={`${
                      member.isLeader ? 'font-extrabold' : 'font-bold'
                    } text-slate-900 dark:text-white text-sm mt-1`}
                  >
                    {member.name}
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                    {member.role}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 1. Abstract & System Vision */}
          <div className="space-y-2">
            <div className="flex items-center space-x-2 text-slate-900 dark:text-white font-bold text-sm">
              <Sparkles className="w-4 h-4 text-emerald-500" />
              <span>1. Abstract &amp; System Vision</span>
            </div>
            <p className="text-justify">
              Modern healthcare delivery demands seamless coordination between patients, physicians, hospitals, and retail pharmacies. <strong>AarogyaNex — Intelligent Health Care Management System</strong> unifies clinical care navigation, real-time geolocation up to 500–1000 km, instant telemedicine, online medicine ordering, electronic health records, and an Unlimited AI Doctor &amp; Disease-Reason Agent into one cohesive, SQLite-backed platform. With passwordless patient access, strict Admin &amp; Doctor RBAC, live Google Maps Places &amp; Routes navigation, and direct Tata 1mg &amp; Practo integrations, AarogyaNex empowers rapid, transparent, human-in-the-loop healthcare access.
            </p>
          </div>

          {/* 2. Problem Statement */}
          <div className="space-y-2">
            <div className="flex items-center space-x-2 text-slate-900 dark:text-white font-bold text-sm">
              <AlertCircle className="w-4 h-4 text-amber-500" />
              <span>2. Problem Statement &amp; Healthcare Access Gaps</span>
            </div>
            <ul className="list-disc list-inside space-y-1 text-slate-600 dark:text-slate-400 pl-1">
              <li>
                <strong>Fragmented Care Discovery:</strong> Patients struggle to match symptoms to the right specialty hospital, nearby doctor, and available pharmacy across urban and regional distances.
              </li>
              <li>
                <strong>Delayed Clinical Triage &amp; Understanding:</strong> Lack of instant, unlimited symptom analysis leaves patients unsure why symptoms occur or which specialist to book.
              </li>
              <li>
                <strong>Medicine Price &amp; Availability Blindspots:</strong> Patients often cannot compare Jan Aushadhi generics, local pharmacy stock, or verified Tata 1mg online medicine catalogs from one interface.
              </li>
              <li>
                <strong>Disjointed Patient Records &amp; Portal Friction:</strong> Complex logins and siloed EHR/discharge records slow down continuity of care between outpatient consultations and hospital visits.
              </li>
            </ul>
          </div>

          {/* 3. Deployed Platform Modules Matrix */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-slate-900 dark:text-white font-bold text-sm">
                <Brain className="w-4 h-4 text-cyan-500" />
                <span>3. Deployed Platform Modules &amp; Intelligent Capabilities</span>
              </div>
              <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                Live Production Build
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900 dark:text-white">
                    1. Unlimited AI Doctor &amp; Disease Agent
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[9px] font-bold">
                    Unlimited
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Voice &amp; text symptom analyzer explaining disease causes, urgency red flags, specialist recommendations, and linked Tata 1mg medicines.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900 dark:text-white">
                    2. Hospital Finder &amp; Live Directions (500 km)
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-cyan-100 dark:bg-cyan-950 text-cyan-700 dark:text-cyan-300 text-[9px] font-bold">
                    500 km
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Profile-aware hospital matching up to 500 km across all directions with Google Places (New), live Routes polylines, and Gemini Maps grounding.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900 dark:text-white">
                    3. Nearby Pharmacies Locator (1000 km)
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[9px] font-bold">
                    1000 km
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  All-directions (N/NE/E/SE/S/SW/W/NW) pharmacy search up to 1000 km with medicine availability, Jan Aushadhi vs retail price estimates, and directions.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900 dark:text-white">
                    4. Online Medicine Store (Tata 1mg)
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-teal-100 dark:bg-teal-950 text-teal-700 dark:text-teal-300 text-[9px] font-bold">
                    126+ Meds
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Curated Tata 1mg catalog with category filters, salt search, and direct one-click redirection to official Tata 1mg medicine pages.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900 dark:text-white">
                    5. Real-Doctor Appointments (500 km)
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300 text-[9px] font-bold">
                    500 km
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Illness-to-specialist discovery up to 500 km with live clinic timings, indicative OPD fees, direct calling, and SQLite-persisted bookings.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900 dark:text-white">
                    6. Online Doctor Consult (Practo)
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-sky-300 text-[9px] font-bold">
                    Active
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Specialty telemedicine directory connected to verified Practo online consultation flows with instant video/chat session tracking.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900 dark:text-white">
                    7. Patients, Departments, EHR &amp; Document Vault
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300 text-[9px] font-bold">
                    SQLite 3
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Persistent patient registry, clinical department occupancy overview, medical records, discharge summaries, and file/dataset uploads.
                </p>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                <div className="flex items-center justify-between mb-1">
                  <span className="font-bold text-slate-900 dark:text-white">
                    8. Role-Based Auth &amp; Passwordless Patient Portal
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 text-[9px] font-bold">
                    Secured
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Strict password-protected Admin &amp; Doctor portals, instant passwordless Patient sign-in, animated AarogyaNex brand identity, and full audit trails.
                </p>
              </div>
            </div>
          </div>

          {/* 4. Ethical Safeguards & Technical Architecture */}
          <div className="bg-slate-50 dark:bg-slate-800/50 p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
            <div className="flex items-center space-x-2 text-slate-900 dark:text-white font-bold text-xs">
              <ShieldCheck className="w-4 h-4 text-emerald-500" />
              <span>4. Clinical Safety, Guardrails &amp; Deterministic Verification</span>
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 text-justify">
              AarogyaNex strictly enforces a <strong>Human-in-the-Loop (HITL)</strong> governance model. AI outputs are classified as clinical decision support suggestions rather than autonomous diagnoses. All discharge summaries, prescriptions, and care decisions prioritize licensed physician review, transparent source grounding, and strict access controls.
            </p>
            <div className="flex flex-wrap gap-2 pt-1 text-[10px] font-mono text-slate-500 dark:text-slate-400">
              <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                Node.js Express + SQLite 3
              </span>
              <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                React 19 + TypeScript
              </span>
              <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                Google Maps Platform (Places &amp; Routes New)
              </span>
              <span className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                Tailwind CSS + Dark/Light Theming
              </span>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-slate-100 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 shrink-0 flex items-center justify-between text-xs">
          <span className="text-slate-500 dark:text-slate-400">
            AarogyaNex — Intelligent Health Care Management System • Project Synopsis v2.4
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition shadow-xs"
          >
            Close Synopsis
          </button>
        </div>
      </div>
    </div>
  );
};
