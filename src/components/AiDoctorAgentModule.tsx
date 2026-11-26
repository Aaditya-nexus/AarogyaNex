import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Calendar,
  CheckCircle2,
  ExternalLink,
  HeartPulse,
  Infinity as InfinityIcon,
  Mic,
  MicOff,
  Pill,
  Send,
  ShieldAlert,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Trash2,
  Volume2,
  VolumeX
} from 'lucide-react';
import { api } from '../services/api';
import type { AiDoctorAssessment } from '../utils/aiDoctorAgentLogic';
import { analyzePatientSymptomsUnlimited } from '../utils/aiDoctorAgentLogic';
import { TATA_1MG_REDIRECT_URL } from '../utils/tata1mgCatalog';
import { VoiceTranscribeButton } from './VoiceTranscribeButton';

interface AiDoctorAgentModuleProps {
  currentUserName?: string;
  onNavigateToAppointments?: () => void;
  onNavigateToOnlineMedicine?: () => void;
  onNavigateToOnlineConsult?: () => void;
  showToast?: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const QUICK_SYMPTOM_PROMPTS = [
  'I have high fever, chills, and severe body ache for 2 days',
  'Throbbing migraine headache on one side with nausea and light sensitivity',
  'Burning acidity, gas, and heartburn after meals',
  'Persistent cough with phlegm and wheezing at night',
  'Tight chest pain radiating to left arm and high blood pressure',
  'Itchy red circular skin rash on arms',
  'Severe toothache with swollen gums',
  'Lower back pain and knee stiffness after sitting long hours'
];

export const AiDoctorAgentModule: React.FC<AiDoctorAgentModuleProps> = ({
  currentUserName,
  onNavigateToAppointments,
  onNavigateToOnlineMedicine,
  onNavigateToOnlineConsult,
  showToast
}) => {
  const [symptomInput, setSymptomInput] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [patientGender, setPatientGender] = useState<'Male' | 'Female' | 'Other' | ''>('');
  const [assessments, setAssessments] = useState<AiDoctorAssessment[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [liveSpeechNotice, setLiveSpeechNotice] = useState<string | null>(null);
  const [autoSpeakReply, setAutoSpeakReply] = useState(false);

  const recognitionRef = useRef<any>(null);
  const bottomAnchorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore cleanup errors
        }
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const speakAssessmentSummary = (item: AiDoctorAssessment) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const topDoctor = item.recommendedDoctors[0]?.name || item.recommendedSpecialty;
    const topMeds = item.suggestedMedicines
      .slice(0, 2)
      .map(m => m.name)
      .join(' and ');
    const text = `Assessment: ${item.conditionTitle}. Primary reason: ${item.diseaseReasons[0] || ''}. Recommended specialist: ${item.recommendedSpecialty}, such as ${topDoctor}. Suggested options on Tata 1mg include ${topMeds}. Please consult a qualified physician before taking prescription medicines.`;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    window.speechSynthesis.speak(utterance);
  };

  const toggleLiveVoiceListening = () => {
    if (typeof window === 'undefined') return;

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      setIsListening(false);
      setLiveSpeechNotice(null);
      return;
    }

    const SpeechRec =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRec) {
      showToast?.(
        'Browser live speech recognition is unavailable here — use the "Record Audio" button next to it to speak.',
        'info'
      );
      return;
    }

    try {
      const recognition = new SpeechRec();
      recognition.lang = 'en-IN';
      recognition.continuous = true;
      recognition.interimResults = true;

      const basePrefix = symptomInput.trim() ? `${symptomInput.trim()} ` : '';

      recognition.onstart = () => {
        setIsListening(true);
        setLiveSpeechNotice('Listening to patient symptoms... Speak clearly, then click Stop & Analyze.');
      };

      recognition.onresult = (event: any) => {
        let finalTranscript = '';
        let interimTranscript = '';
        for (let i = 0; i < event.results.length; i++) {
          const piece = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalTranscript += piece + ' ';
          } else {
            interimTranscript += piece;
          }
        }
        const combined = `${basePrefix}${finalTranscript}${interimTranscript}`.trim();
        if (combined) {
          setSymptomInput(combined);
        }
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        setLiveSpeechNotice(null);
        if (event?.error !== 'aborted') {
          showToast?.(
            'Could not access live microphone stream — you can also type or use Record Audio.',
            'info'
          );
        }
      };

      recognition.onend = () => {
        setIsListening(false);
        setLiveSpeechNotice(null);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      setLiveSpeechNotice(null);
      showToast?.('Voice listener could not start — please use Record Audio or type symptoms.', 'info');
    }
  };

  const handleAnalyzeSymptoms = async (overrideStatement?: string) => {
    const statement = (overrideStatement ?? symptomInput).trim();
    if (!statement) {
      showToast?.('Please speak or type your symptoms so the AI Doctor Agent can help.', 'error');
      return;
    }

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      setIsListening(false);
      setLiveSpeechNotice(null);
    }

    setIsAnalyzing(true);
    const parsedAge = patientAge.trim() ? Number(patientAge) : undefined;

    try {
      const res = await api.consultAiDoctorAgent({
        patientStatement: statement,
        age: Number.isFinite(parsedAge) ? parsedAge : undefined,
        gender: patientGender || undefined,
        history: assessments.slice(-4).map(a => ({
          patientStatement: a.patientStatement,
          conditionTitle: a.conditionTitle
        }))
      });

      const nextAssessment = res.assessment;
      setAssessments(prev => [...prev, nextAssessment]);
      setSymptomInput('');
      if (autoSpeakReply) {
        speakAssessmentSummary(nextAssessment);
      }
      setTimeout(() => {
        bottomAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      }, 80);
    } catch {
      // Zero-limit client safeguard: even if server connection hiccups, run instant unlimited clinical logic
      const fallbackAssessment = analyzePatientSymptomsUnlimited(statement, {
        age: Number.isFinite(parsedAge) ? parsedAge : undefined,
        gender: patientGender || undefined
      });
      setAssessments(prev => [...prev, fallbackAssessment]);
      setSymptomInput('');
      if (autoSpeakReply) {
        speakAssessmentSummary(fallbackAssessment);
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const urgencyBadgeClass = (level: AiDoctorAssessment['urgencyLevel']) => {
    if (level === 'Emergency') {
      return 'bg-rose-600 text-white border-rose-500';
    }
    if (level === 'Prompt Care') {
      return 'bg-amber-500 text-slate-950 border-amber-400';
    }
    return 'bg-emerald-600 text-white border-emerald-500';
  };

  return (
    <div className="space-y-5 max-w-6xl mx-auto">
      {/* Hero Banner */}
      <div className="bg-gradient-to-br from-slate-900 via-slate-900 to-cyan-950 text-white rounded-2xl p-5 sm:p-6 border border-slate-800 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-[11px] font-bold">
                <InfinityIcon className="w-3.5 h-3.5 text-emerald-300" />
                <span>Unlimited Access • No Usage Limit</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-200 text-[11px] font-semibold">
                <Bot className="w-3.5 h-3.5" />
                <span>Voice & Text Clinical Agent</span>
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
              AI Doctor, Disease-Reason & Medicine Agent
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Speak or describe what you are feeling{currentUserName ? `, ${currentUserName}` : ''}. The AI listens to your symptoms, explains the <strong className="text-white">root disease reasons</strong>, recommends the <strong className="text-white">best specialist doctors</strong>, and suggests <strong className="text-white">Tata 1mg medicines</strong> — completely unlimited for every user.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                const next = !autoSpeakReply;
                setAutoSpeakReply(next);
                if (!next && typeof window !== 'undefined' && 'speechSynthesis' in window) {
                  window.speechSynthesis.cancel();
                }
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition inline-flex items-center gap-1.5 ${
                autoSpeakReply
                  ? 'bg-cyan-500 text-slate-950 border-cyan-400'
                  : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
              }`}
            >
              {autoSpeakReply ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              <span>{autoSpeakReply ? 'Voice Reply: ON' : 'Voice Reply: OFF'}</span>
            </button>

            {onNavigateToOnlineMedicine && (
              <button
                type="button"
                onClick={onNavigateToOnlineMedicine}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold transition inline-flex items-center gap-1.5"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Online Medicine (1mg)</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Patient Voice & Symptom Intake Console */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <HeartPulse className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              <span>Listen to Patient Symptoms</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tap Live Voice Listen, record audio, or type symptoms below — ask as many times as needed.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleLiveVoiceListening}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold transition inline-flex items-center gap-2 border ${
                isListening
                  ? 'bg-rose-600 text-white border-rose-500 animate-pulse shadow-sm'
                  : 'bg-cyan-600 hover:bg-cyan-700 text-white border-cyan-600 shadow-xs'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span>{isListening ? 'Stop Listening' : 'Start Live Voice Listening'}</span>
            </button>

            <VoiceTranscribeButton
              label="Record Audio"
              contextHint="Patient describing illness symptoms, pain location, duration, and fever"
              onTranscript={text => {
                setSymptomInput(prev => (prev.trim() ? `${prev.trim()} ${text}` : text));
                showToast?.('Voice symptoms captured. Ready to analyze!', 'success');
              }}
              onError={msg => showToast?.(msg, 'error')}
            />
          </div>
        </div>

        {liveSpeechNotice && (
          <div className="px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-rose-800 dark:text-rose-200 text-xs font-medium flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping shrink-0" />
            <span>{liveSpeechNotice}</span>
          </div>
        )}

        {/* Optional Age & Gender + Symptom Textarea */}
        <form
          onSubmit={e => {
            e.preventDefault();
            handleAnalyzeSymptoms();
          }}
          className="space-y-3"
        >
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-3">
              <label
                htmlFor="ai-doctor-age"
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
              >
                Patient Age (Optional)
              </label>
              <input
                id="ai-doctor-age"
                type="number"
                min={0}
                max={120}
                value={patientAge}
                onChange={e => setPatientAge(e.target.value)}
                placeholder="e.g. 28"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="ai-doctor-gender"
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
              >
                Gender (Optional)
              </label>
              <select
                id="ai-doctor-gender"
                value={patientGender}
                onChange={e => setPatientGender(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
              >
                <option value="">Prefer not to say</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div className="sm:col-span-6 flex items-end justify-end">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>
                  Consultations in this session: <strong className="text-slate-900 dark:text-white">{assessments.length}</strong> (Unlimited)
                </span>
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="ai-doctor-symptoms"
              className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1"
            >
              Describe Patient Symptoms (Spoken or Typed)
            </label>
            <textarea
              id="ai-doctor-symptoms"
              rows={3}
              value={symptomInput}
              onChange={e => setSymptomInput(e.target.value)}
              placeholder="Example: I have had high fever of 101°F with body ache, chills, and headache since yesterday evening..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-cyan-500/40 resize-none"
            />
          </div>

          {/* Quick Example Symptom Chips */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Quick Symptom Examples (Click to Analyze Instantly):
            </span>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_SYMPTOM_PROMPTS.map(prompt => (
                <button
                  key={prompt}
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => handleAnalyzeSymptoms(prompt)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-cyan-50 dark:hover:bg-cyan-950/60 hover:text-cyan-700 dark:hover:text-cyan-300 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-700 dark:text-slate-300 transition text-left"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {assessments.length > 0 ? (
              <button
                type="button"
                onClick={() => setAssessments([])}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear History</span>
              </button>
            ) : (
              <span className="text-[11px] text-slate-400">
                Available to Admin, Doctors &amp; Patients with zero limits
              </span>
            )}

            <button
              type="submit"
              disabled={isAnalyzing || !symptomInput.trim()}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700 disabled:opacity-50 text-white text-xs font-bold shadow-sm transition inline-flex items-center gap-2"
            >
              {isAnalyzing ? (
                <>
                  <Sparkles className="w-4 h-4 animate-spin" />
                  <span>Analyzing Symptoms & Matching Care...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4" />
                  <span>Analyze Disease Reason, Best Doctor & Medicines</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Assessment Feed */}
      {assessments.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-cyan-50 dark:bg-cyan-950/60 text-cyan-600 dark:text-cyan-400 flex items-center justify-center mx-auto">
            <Stethoscope className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Ready to Listen & Guide — Unlimited Consultations
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-lg mx-auto leading-relaxed">
            Speak or enter any patient complaint above to receive a structured breakdown of the <strong>disease reasons</strong>, <strong>red-flag alerts</strong>, <strong>best specialist doctors</strong>, and <strong>suggested medicines available on Tata 1mg</strong>.
          </p>
        </div>
      ) : (
        <div className="space-y-6" data-testid="ai-doctor-assessments-list">
          {assessments.map((item, idx) => (
            <article
              key={item.id}
              className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden"
            >
              {/* Patient Statement Header */}
              <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950/70 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="space-y-0.5 min-w-0">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Consultation #{idx + 1} • Patient Reported
                  </span>
                  <p className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                    “{item.patientStatement}”
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold uppercase tracking-wide border ${urgencyBadgeClass(
                      item.urgencyLevel
                    )}`}
                  >
                    {item.urgencyLevel}
                  </span>
                  <button
                    type="button"
                    onClick={() => speakAssessmentSummary(item)}
                    aria-label={`Read consultation ${idx + 1} aloud`}
                    className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-cyan-600 transition"
                    title="Read clinical summary aloud"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-5">
                {/* 1. Disease Assessment & Root Reasons */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                      <span>{item.conditionTitle}</span>
                    </h3>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400">
                      {item.engineSource}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    {item.clinicalSummary}
                  </p>

                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                    {/* Disease Reasons */}
                    <div className="p-4 rounded-xl bg-cyan-50/60 dark:bg-cyan-950/25 border border-cyan-200/70 dark:border-cyan-900/50 space-y-2">
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-cyan-900 dark:text-cyan-300">
                        Why This Happens (Disease Reasons)
                      </h4>
                      <ul className="space-y-1.5 text-xs text-slate-800 dark:text-slate-200">
                        {item.diseaseReasons.map((reason, rIdx) => (
                          <li key={rIdx} className="flex items-start gap-2">
                            <span className="w-1.5 h-1.5 rounded-full bg-cyan-600 mt-1.5 shrink-0" />
                            <span>{reason}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {/* Triggers + Red Flags */}
                    <div className="space-y-3">
                      <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-1.5">
                        <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                          Common Triggers & Risk Factors
                        </h4>
                        <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                          {item.triggersAndRiskFactors.map((trig, tIdx) => (
                            <li key={tIdx} className="flex items-start gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-slate-400 mt-1.5 shrink-0" />
                              <span>{trig}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="p-3.5 rounded-xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/60 space-y-1.5">
                        <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-rose-800 dark:text-rose-300 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Emergency Red-Flag Warning Signs</span>
                        </h4>
                        <ul className="space-y-1 text-xs text-rose-900 dark:text-rose-200">
                          {item.redFlags.map((flag, fIdx) => (
                            <li key={fIdx} className="flex items-start gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 shrink-0" />
                              <span>{flag}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>

                {/* 2. Best Recommended Specialist & Doctors */}
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                        <Stethoscope className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span>
                          Best Recommended Doctor: {item.recommendedSpecialty} ({item.recommendedDepartment})
                        </span>
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {item.doctorSelectionReason}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {onNavigateToAppointments && (
                        <button
                          type="button"
                          onClick={onNavigateToAppointments}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition inline-flex items-center gap-1.5"
                        >
                          <Calendar className="w-3.5 h-3.5" />
                          <span>Find Nearby {item.recommendedSpecialty}</span>
                        </button>
                      )}
                      {onNavigateToOnlineConsult && (
                        <button
                          type="button"
                          onClick={onNavigateToOnlineConsult}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-[11px] font-bold transition"
                        >
                          Online Doctor Consult
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {item.recommendedDoctors.map(doc => (
                      <div
                        key={doc.id}
                        className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/80 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <div className="flex items-start justify-between gap-2">
                            <h5 className="text-xs font-extrabold text-slate-900 dark:text-white">
                              {doc.name}
                            </h5>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 shrink-0">
                              ₹{doc.consultationFee}
                            </span>
                          </div>
                          <p className="text-[11px] font-semibold text-cyan-700 dark:text-cyan-400">
                            {doc.specialization}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {doc.qualification} • {doc.experienceYears} yrs exp
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {doc.clinicName} ({doc.city})
                          </p>
                        </div>
                        <a
                          href={doc.practoProfileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-full py-1.5 px-3 rounded-lg bg-slate-900 dark:bg-cyan-600 hover:bg-slate-800 dark:hover:bg-cyan-700 text-white text-[11px] font-bold transition inline-flex items-center justify-center gap-1.5"
                        >
                          <span>View Doctor on Practo</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. Suggested Medicines on Tata 1mg */}
                <div className="space-y-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white flex items-center gap-2">
                        <Pill className="w-4 h-4 text-rose-500" />
                        <span>Suggested Medicines (Available on Tata 1mg)</span>
                      </h4>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Click any medicine to open Tata 1mg directly. Prescription (Rx) drugs require doctor approval.
                      </p>
                    </div>
                    <a
                      href={TATA_1MG_REDIRECT_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1 shrink-0"
                    >
                      <span>Browse All on Tata 1mg</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {item.suggestedMedicines.map(med => (
                      <a
                        key={med.id}
                        href={med.redirectUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group p-3.5 rounded-xl bg-white dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 hover:border-rose-400 dark:hover:border-rose-500/70 transition flex flex-col justify-between gap-2.5"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <h5 className="text-xs font-extrabold text-slate-900 dark:text-white group-hover:text-rose-600 dark:group-hover:text-rose-400 transition">
                                {med.name}
                              </h5>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                {med.composition} • {med.packSize}
                              </p>
                            </div>
                            <span
                              className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                med.requiresPrescription
                                  ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                                  : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                              }`}
                            >
                              {med.requiresPrescription ? 'Rx Required' : 'OTC'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                            {med.usageGuidance}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            Safety: {med.safetyNote}
                          </p>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
                          <span className="font-bold text-slate-900 dark:text-white">
                            Indicative ₹{med.indicativeMrpInr}
                          </span>
                          <span className="font-bold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1">
                            <span>Order on Tata 1mg</span>
                            <ExternalLink className="w-3 h-3" />
                          </span>
                        </div>
                      </a>
                    ))}
                  </div>
                </div>

                {/* 4. Home Care + Follow-Up Prompts + Disclaimer */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="p-3.5 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-900/50 space-y-1.5">
                    <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      Immediate Home Care & Precautions
                    </h4>
                    <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
                      {item.homeCareTips.map((tip, hIdx) => (
                        <li key={hIdx} className="flex items-start gap-2">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 shrink-0" />
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-700/70 space-y-2">
                    <h4 className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Continue Asking (Unlimited Follow-Up)
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {item.followUpQuestions.map((q, qIdx) => (
                        <button
                          key={qIdx}
                          type="button"
                          onClick={() => setSymptomInput(prev => (prev ? `${prev} ` : '') + q)}
                          className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-cyan-500 text-[11px] text-slate-700 dark:text-slate-300 text-left transition"
                        >
                          {q}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50 flex items-start gap-2 text-[11px] text-amber-900 dark:text-amber-200">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                  <span>{item.disclaimer}</span>
                </div>
              </div>
            </article>
          ))}
          <div ref={bottomAnchorRef} />
        </div>
      )}
    </div>
  );
};
