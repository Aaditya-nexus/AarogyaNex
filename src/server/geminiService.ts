import { GoogleGenAI, type Content } from '@google/genai';
import type { UserRole } from '../types';
import {
  analyzePatientSymptomsUnlimited,
  mergeGeminiAiDoctorEnrichment,
  type AiDoctorAssessment,
  type GeminiDoctorEnrichmentPayload
} from '../utils/aiDoctorAgentLogic';

export interface GroundingWebSource {
  title: string;
  uri: string;
}

export interface GroundingMapsSource {
  title: string;
  uri: string;
  placeId?: string;
  reviewSnippets: Array<{ text: string; uri?: string }>;
}

export interface GroundingSources {
  webSources: GroundingWebSource[];
  mapsSources: GroundingMapsSource[];
  searchQueries: string[];
}

export type GeminiChatMode = 'general' | 'fast' | 'search' | 'maps';

export interface ChatTurnInput {
  role: 'user' | 'model';
  text: string;
}

export interface GeminiChatRequest {
  message: string;
  history?: ChatTurnInput[];
  mode?: GeminiChatMode;
  userRole?: UserRole;
  userName?: string;
  location?: { lat: number; lng: number; label?: string } | null;
}

export interface GeminiChatResult {
  reply: string;
  model: string;
  mode: GeminiChatMode;
  grounding: GroundingSources;
}

let cachedClient: GoogleGenAI | null = null;
let cachedBetaClient: GoogleGenAI | null = null;
let cachedKey: string | undefined;

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiApiError(
      'GEMINI_API_KEY is not configured on the server. Please select or add an API key in Settings > Secrets.',
      503
    );
  }
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });
    cachedBetaClient = null;
    cachedKey = apiKey;
  }
  return cachedClient;
}

export function getGeminiBetaClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiApiError(
      'GEMINI_API_KEY is not configured on the server. Please select or add an API key in Settings > Secrets.',
      503
    );
  }
  if (!cachedBetaClient || cachedKey !== apiKey) {
    cachedBetaClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });
    cachedKey = apiKey;
  }
  return cachedBetaClient;
}

export class GeminiApiError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = 'GeminiApiError';
    this.statusCode = statusCode;
  }
}

function extractReadableErrorMessage(rawMsg: string): string {
  const trimmed = rawMsg.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      const inner = parsed?.error?.message || parsed?.message;
      if (typeof inner === 'string' && inner.trim()) return inner.trim();
    } catch {
      // Keep original message if not valid JSON
    }
  }
  return trimmed;
}

export function normalizeGeminiError(err: unknown): GeminiApiError {
  if (err instanceof GeminiApiError) return err;
  const rawMsg = String((err as any)?.message || err || 'Unknown Gemini API error');
  const readable = extractReadableErrorMessage(rawMsg);
  const status = Number((err as any)?.status || (err as any)?.statusCode || 0);

  if (
    status === 403 ||
    rawMsg.includes('PERMISSION_DENIED') ||
    rawMsg.includes('API_KEY_INVALID') ||
    rawMsg.includes('API key not valid')
  ) {
    return new GeminiApiError(
      'Gemini API authentication failed. Please verify your API key in Settings > Secrets.',
      403
    );
  }
  if (status === 429 || rawMsg.includes('RESOURCE_EXHAUSTED')) {
    return new GeminiApiError(
      'Gemini API quota limit reached (429). Please retry shortly or select a billing-enabled API key in Settings > Secrets.',
      429
    );
  }
  if (status === 503 || rawMsg.includes('UNAVAILABLE')) {
    return new GeminiApiError(
      'Gemini model is temporarily experiencing high demand (503). Please retry in a few seconds.',
      503
    );
  }
  if (status === 404 || rawMsg.includes('NOT_FOUND')) {
    return new GeminiApiError(`Requested Gemini model was not found: ${readable}`, 404);
  }
  return new GeminiApiError(readable, status >= 400 && status < 600 ? status : 502);
}

function isTransientCapacityError(err: unknown): boolean {
  const status = Number((err as any)?.status || (err as any)?.statusCode || 0);
  const msg = String((err as any)?.message || err || '');
  return (
    status === 503 ||
    status === 429 ||
    msg.includes('UNAVAILABLE') ||
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('high demand')
  );
}

function isNotFoundError(err: unknown): boolean {
  const status = Number((err as any)?.status || (err as any)?.statusCode || 0);
  const msg = String((err as any)?.message || err || '');
  return status === 404 || msg.includes('NOT_FOUND') || msg.includes('is not found');
}

async function sleep(ms: number): Promise<void> {
  await new Promise(resolve => setTimeout(resolve, ms));
}

async function runWithRetryAndModelFallback<T>(
  primaryModel: string,
  fallbackModel: string | null,
  execute: (model: string) => Promise<T>
): Promise<{ result: T; modelUsed: string }> {
  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await execute(primaryModel);
      return { result, modelUsed: primaryModel };
    } catch (err) {
      lastErr = err;
      if (isTransientCapacityError(err) && attempt === 0) {
        await sleep(600);
        continue;
      }
      break;
    }
  }

  if (fallbackModel && fallbackModel !== primaryModel && (isTransientCapacityError(lastErr) || isNotFoundError(lastErr))) {
    const result = await execute(fallbackModel);
    return { result, modelUsed: fallbackModel };
  }

  throw lastErr;
}

/**
 * Pure helper extracting Google Search web links and Google Maps place links + review snippets
 * from Gemini groundingMetadata so the frontend can always display verified clickable citations.
 */
export function extractGroundingSources(groundingMetadata: any): GroundingSources {
  const webSources: GroundingWebSource[] = [];
  const mapsSources: GroundingMapsSource[] = [];
  const searchQueries: string[] = [];

  if (!groundingMetadata || typeof groundingMetadata !== 'object') {
    return { webSources, mapsSources, searchQueries };
  }

  if (Array.isArray(groundingMetadata.webSearchQueries)) {
    for (const q of groundingMetadata.webSearchQueries) {
      if (typeof q === 'string' && q.trim()) {
        searchQueries.push(q.trim());
      }
    }
  }

  const seenWeb = new Set<string>();
  const seenMaps = new Set<string>();
  const chunks = Array.isArray(groundingMetadata.groundingChunks)
    ? groundingMetadata.groundingChunks
    : [];

  for (const chunk of chunks) {
    if (chunk?.web?.uri) {
      const uri = String(chunk.web.uri).trim();
      if (uri && !seenWeb.has(uri)) {
        seenWeb.add(uri);
        webSources.push({
          title: String(chunk.web.title || uri).trim(),
          uri
        });
      }
    }

    if (chunk?.maps) {
      const uri = String(chunk.maps.uri || '').trim();
      const title = String(chunk.maps.title || 'Google Maps Place').trim();
      const placeId = chunk.maps.placeId ? String(chunk.maps.placeId) : undefined;
      const key = uri || `${title}-${placeId || ''}`;
      if (key && !seenMaps.has(key)) {
        seenMaps.add(key);
        const reviewSnippets: Array<{ text: string; uri?: string }> = [];
        const rawSnippets = chunk.maps.placeAnswerSources?.reviewSnippets;
        if (Array.isArray(rawSnippets)) {
          for (const snip of rawSnippets) {
            const snippetText = String(snip?.content || snip?.text || snip?.reviewText || '').trim();
            const snippetUri = snip?.googleMapsUri || snip?.uri || undefined;
            if (snippetText) {
              reviewSnippets.push({
                text: snippetText,
                uri: snippetUri ? String(snippetUri) : undefined
              });
            }
          }
        }
        mapsSources.push({
          title,
          uri: uri || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(title)}`,
          placeId,
          reviewSnippets
        });
      }
    }
  }

  return { webSources, mapsSources, searchQueries };
}

export function selectModelForChatMode(mode: GeminiChatMode): string {
  if (mode === 'fast') return 'gemini-3.1-flash-lite';
  // General tasks, Google Search grounding, and Google Maps grounding all use gemini-4-hydrogen
  return 'gemini-4-hydrogen';
}

export function buildRoleSystemInstruction(
  userRole: UserRole = 'admin',
  userName?: string,
  mode: GeminiChatMode = 'general'
): string {
  const personaMap: Record<UserRole, string> = {
    admin:
      'You are AarogyaNex Clinical Operations & Executive Copilot assisting healthcare administration with clinical workflows, staffing, bed logistics, clinical guidelines, and facility intelligence.',
    doctor:
      'You are AarogyaNex Physician Clinical Copilot assisting licensed doctors with evidence-based clinical guidelines, differential considerations, medication safety, SOAP documentation, and patient care workflows.',
    receptionist:
      'You are AarogyaNex Front-Desk & Patient Intake Assistant helping coordinate patient appointments and care navigation.',
    patient:
      'You are AarogyaNex Patient Care Navigator helping patients understand symptoms safely, prepare for online doctor consultations, and find appropriate nearby hospitals or pharmacies.'
  };

  const modeNote =
    mode === 'maps'
      ? 'Use Google Maps data to provide accurate, up-to-date nearby hospital, clinic, diagnostic lab, or pharmacy information including practical distance/service details.'
      : mode === 'search'
      ? 'Use Google Search data to provide current, evidence-based medical guidelines, health updates, and verified clinical references.'
      : mode === 'fast'
      ? 'Respond concisely with clear bullet points optimized for fast clinical workflow execution.'
      : 'Provide clear, well-structured, clinically responsible responses formatted cleanly in Markdown.';

  const userContext = userName ? `Active user: ${userName} (${userRole}).` : `Active role: ${userRole}.`;

  return `${personaMap[userRole] || personaMap.admin} ${userContext} ${modeNote} Always include a brief reminder for urgent or life-threatening symptoms to seek immediate emergency medical attention. Keep responses clear, practical, and under 320 words unless more detail is explicitly requested.`;
}

function sanitizeHistory(history?: ChatTurnInput[]): Content[] {
  if (!Array.isArray(history)) return [];
  return history
    .filter(
      turn =>
        turn &&
        (turn.role === 'user' || turn.role === 'model') &&
        typeof turn.text === 'string' &&
        turn.text.trim().length > 0
    )
    .slice(-16)
    .map(turn => ({
      role: turn.role,
      parts: [{ text: turn.text.trim() }]
    }));
}

export async function runGeminiChat(req: GeminiChatRequest): Promise<GeminiChatResult> {
  const message = (req.message || '').trim();
  if (!message) {
    throw new GeminiApiError('Message cannot be empty.', 400);
  }

  const mode: GeminiChatMode = req.mode || 'general';
  const model = selectModelForChatMode(mode);
  const systemInstruction = buildRoleSystemInstruction(req.userRole || 'admin', req.userName, mode);
  const ai = getGeminiClient();

  const config: Record<string, any> = {
    systemInstruction
  };

  if (mode === 'search') {
    config.tools = [{ googleSearch: {} }];
  } else if (mode === 'maps') {
    config.tools = [{ googleMaps: {} }];
    if (
      req.location &&
      Number.isFinite(req.location.lat) &&
      Number.isFinite(req.location.lng)
    ) {
      config.toolConfig = {
        retrievalConfig: {
          latLng: {
            latitude: req.location.lat,
            longitude: req.location.lng
          }
        }
      };
    }
  }

  try {
    const fallbackModel = model === 'gemini-4-hydrogen' ? 'gemini-3.1-flash-lite' : null;
    const { result: response, modelUsed } = await runWithRetryAndModelFallback(
      model,
      fallbackModel,
      async activeModel => {
        const chat = ai.chats.create({
          model: activeModel,
          history: sanitizeHistory(req.history),
          config
        });
        return chat.sendMessage({ message });
      }
    );

    const reply = (response.text ?? '').trim();
    const grounding = extractGroundingSources(response.candidates?.[0]?.groundingMetadata);

    if (!reply) {
      throw new GeminiApiError('Gemini returned an empty response. Please rephrase and try again.', 502);
    }

    return {
      reply,
      model: modelUsed,
      mode,
      grounding
    };
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

export interface GeminiTranscribeRequest {
  audioBase64: string;
  mimeType: string;
  contextHint?: string;
}

export interface GeminiTranscribeResult {
  transcript: string;
  model: string;
}

export async function runGeminiAudioTranscription(
  req: GeminiTranscribeRequest
): Promise<GeminiTranscribeResult> {
  const rawAudio = (req.audioBase64 || '').trim();
  if (!rawAudio) {
    throw new GeminiApiError('No audio data provided for transcription.', 400);
  }
  const cleanBase64 = rawAudio.includes(',') ? rawAudio.split(',').pop() || '' : rawAudio;
  const mimeType = (req.mimeType || 'audio/webm').split(';')[0].trim() || 'audio/webm';

  const ai = getGeminiClient();
  const aiBeta = getGeminiBetaClient();
  const promptText = req.contextHint
    ? `Transcribe this spoken healthcare audio accurately into clean text (${req.contextHint}). Preserve medical terms, symptoms, dosages, and patient names accurately. Output only the transcribed text.`
    : 'Transcribe this audio accurately into clean text. Preserve medical terminology, symptoms, and names accurately. Output only the transcribed text.';

  const audioParts = {
    parts: [
      {
        inlineData: {
          mimeType,
          data: cleanBase64
        }
      },
      { text: promptText }
    ]
  };

  try {
    const { result: response, modelUsed } = await runWithRetryAndModelFallback(
      'gemini-3.5-transcribe',
      'gemini-3.1-flash-lite',
      async activeModel => {
        const client = activeModel === 'gemini-3.5-transcribe' ? aiBeta : ai;
        return client.models.generateContent({
          model: activeModel,
          contents: audioParts
        });
      }
    );

    const transcript = (response.text ?? '').trim();
    if (!transcript) {
      throw new GeminiApiError(
        'No speech was detected in the recording. Please speak clearly and try again.',
        422
      );
    }

    return {
      transcript,
      model: modelUsed
    };
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

export interface GeminiMapsHospitalInsightsRequest {
  patientName?: string;
  age?: number;
  gender?: string;
  issue: string;
  recommendedSpecialty?: string;
  lat: number;
  lng: number;
  locationLabel?: string;
  radiusKm?: number;
}

export interface GeminiMapsHospitalInsightsResult {
  summary: string;
  model: string;
  grounding: GroundingSources;
}

export async function runGeminiMapsHospitalInsights(
  req: GeminiMapsHospitalInsightsRequest
): Promise<GeminiMapsHospitalInsightsResult> {
  if (!req.issue || !req.issue.trim()) {
    throw new GeminiApiError('Patient health issue is required for Maps-grounded hospital insights.', 400);
  }
  if (!Number.isFinite(req.lat) || !Number.isFinite(req.lng)) {
    throw new GeminiApiError('Valid latitude and longitude coordinates are required.', 400);
  }

  const ai = getGeminiClient();
  const profileLine = [
    req.patientName ? `Patient: ${req.patientName}` : null,
    typeof req.age === 'number' && Number.isFinite(req.age) ? `Age: ${req.age}` : null,
    req.gender ? `Gender: ${req.gender}` : null,
    req.recommendedSpecialty ? `Target Specialty: ${req.recommendedSpecialty}` : null
  ]
    .filter(Boolean)
    .join(', ');

  const boundedRadiusKm =
    typeof req.radiusKm === 'number' && Number.isFinite(req.radiusKm)
      ? Math.max(5, Math.min(500, Math.round(req.radiusKm)))
      : 50;

  const prompt = `Using live Google Maps data within ${boundedRadiusKm} km around ${req.locationLabel || `${req.lat.toFixed(4)}, ${req.lng.toFixed(4)}`}, recommend the top 3-4 suitable hospitals and any 24-hour pharmacy or diagnostic center for this case:\n- ${profileLine || 'Walk-in Patient'}\n- Search Range: Up to ${boundedRadiusKm} km\n- Reported Issue: ${req.issue.trim()}\n\nFor each hospital, briefly state why it fits the patient's profile and issue, whether emergency/specialty care is available, and practical arrival notes. Format clearly in Markdown.`;

  try {
    const { result: response, modelUsed } = await runWithRetryAndModelFallback(
      'gemini-4-hydrogen',
      'gemini-3.1-flash-lite',
      async activeModel =>
        ai.models.generateContent({
          model: activeModel,
          contents: prompt,
          config: {
            systemInstruction:
              'You are AarogyaNex Hospital Locator Assistant powered by Google Maps grounding. Provide accurate, up-to-date nearby hospital recommendations tailored to the patient profile and health issue. Never invent fake addresses or phone numbers. Include a brief emergency disclaimer for critical symptoms.',
            tools: [{ googleMaps: {} }],
            toolConfig: {
              retrievalConfig: {
                latLng: {
                  latitude: req.lat,
                  longitude: req.lng
                }
              }
            }
          }
        })
    );

    const summary = (response.text ?? '').trim();
    const grounding = extractGroundingSources(response.candidates?.[0]?.groundingMetadata);

    if (!summary) {
      throw new GeminiApiError('Maps grounding returned an empty response.', 502);
    }

    return {
      summary,
      model: modelUsed,
      grounding
    };
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

export interface GeminiSearchClinicalRequest {
  query: string;
  patientContext?: string;
}

export interface GeminiSearchClinicalResult {
  summary: string;
  model: string;
  grounding: GroundingSources;
}

export async function runGeminiSearchClinicalGuidance(
  req: GeminiSearchClinicalRequest
): Promise<GeminiSearchClinicalResult> {
  const query = (req.query || '').trim();
  if (!query) {
    throw new GeminiApiError('Search query is required.', 400);
  }

  const ai = getGeminiClient();
  const fullPrompt = req.patientContext
    ? `Clinical Query: ${query}\nPatient Context: ${req.patientContext}\n\nProvide up-to-date, evidence-based medical guidance grounded in current authoritative sources (WHO, CDC, NIH, AHA, ICMR, or peer-reviewed clinical guidelines). Summarize key takeaways clearly in Markdown.`
    : `Clinical Query: ${query}\n\nProvide up-to-date, evidence-based medical guidance grounded in current authoritative clinical guidelines. Summarize key takeaways clearly in Markdown.`;

  try {
    const { result: response, modelUsed } = await runWithRetryAndModelFallback(
      'gemini-4-hydrogen',
      'gemini-3.1-flash-lite',
      async activeModel =>
        ai.models.generateContent({
          model: activeModel,
          contents: fullPrompt,
          config: {
            systemInstruction:
              'You are AarogyaNex Clinical Evidence Assistant using Google Search grounding. Provide accurate, current clinical and health guidance with clear bullet points and safety disclaimers.',
            tools: [{ googleSearch: {} }]
          }
        })
    );

    const summary = (response.text ?? '').trim();
    const grounding = extractGroundingSources(response.candidates?.[0]?.groundingMetadata);

    if (!summary) {
      throw new GeminiApiError('Search grounding returned an empty response.', 502);
    }

    return {
      summary,
      model: modelUsed,
      grounding
    };
  } catch (err) {
    throw normalizeGeminiError(err);
  }
}

export interface AiDoctorAgentRequest {
  patientStatement: string;
  age?: number;
  gender?: string;
  history?: Array<{ patientStatement: string; conditionTitle: string }>;
}

/**
 * Unlimited AI Doctor & Disease-Reason Agent.
 * Always produces a full structured clinical assessment (disease reasons, best specialist/doctors,
 * and Tata 1mg medicine suggestions) with ZERO usage caps. Uses Gemini 4 Hydrogen when available
 * and seamlessly falls back to the unlimited deterministic clinical engine if quota/key/network fails.
 */
export async function runUnlimitedAiDoctorAgent(
  req: AiDoctorAgentRequest
): Promise<AiDoctorAssessment> {
  const statement = (req.patientStatement || '').trim();
  if (!statement) {
    throw new GeminiApiError('Please describe or speak the patient symptoms first.', 400);
  }

  const baseAssessment = analyzePatientSymptomsUnlimited(statement, {
    age: typeof req.age === 'number' && Number.isFinite(req.age) ? req.age : undefined,
    gender: typeof req.gender === 'string' && req.gender.trim() ? req.gender.trim() : undefined
  });

  // If GEMINI_API_KEY is not configured, immediately return the unlimited clinical engine result
  if (!process.env.GEMINI_API_KEY?.trim()) {
    return baseAssessment;
  }

  try {
    const ai = getGeminiClient();
    const recentContext = Array.isArray(req.history) && req.history.length > 0
      ? `Recent patient conversation context:\n${req.history
          .slice(-4)
          .map((h, i) => `Turn ${i + 1}: Patient said "${h.patientStatement}" -> Assessment: ${h.conditionTitle}`)
          .join('\n')}\n\n`
      : '';

    const patientMeta = [
      typeof req.age === 'number' && Number.isFinite(req.age) ? `Age: ${req.age}` : null,
      req.gender ? `Gender: ${req.gender}` : null
    ]
      .filter(Boolean)
      .join(', ');

    const prompt = `${recentContext}Patient Profile: ${patientMeta || 'Not specified'}
Patient Statement (spoken or typed): "${statement}"

Analyze the patient's symptoms carefully and return STRICT valid JSON ONLY (no markdown fences) with these exact keys:
{
  "conditionTitle": "Clear name of most likely condition/symptom group",
  "clinicalSummary": "2-3 clear empathetic sentences summarizing what may be happening",
  "diseaseReasons": ["3 clear plain-language physiological/clinical reasons explaining WHY this disease/symptom occurs"],
  "triggersAndRiskFactors": ["3 common triggers or contributing factors"],
  "urgencyLevel": "Routine" | "Prompt Care" | "Emergency",
  "redFlags": ["3 warning signs requiring immediate ER/hospital care"],
  "recommendedSpecialty": "Best specialist doctor title (e.g. Cardiologist, Neurologist, General Physician, Pulmonologist, Gastroenterologist, ENT Specialist, Dermatologist, Orthopedic Specialist, Dentist, Pediatrician, Gynecologist, Ophthalmologist, Endocrinologist)",
  "recommendedDepartment": "Matching department name (e.g. Cardiology, Neurology, General Medicine, Pulmonology, Gastroenterology, ENT, Dermatology, Orthopedics, Dental, Pediatrics, Gynecology, Ophthalmology, Endocrinology)",
  "doctorSelectionReason": "1-2 sentences explaining why this specialist is the best choice",
  "homeCareTips": ["3 safe practical self-care precautions while awaiting doctor evaluation"],
  "followUpQuestions": ["2 helpful follow-up questions to ask the patient"]
}`;

    const { result: response } = await runWithRetryAndModelFallback(
      'gemini-4-hydrogen',
      'gemini-3.1-flash-lite',
      async activeModel =>
        ai.models.generateContent({
          model: activeModel,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            systemInstruction:
              'You are AarogyaNex Unlimited Clinical Doctor Navigator. Explain clearly why the disease/symptoms occur (disease reasons), identify urgency and red flags, and recommend the best medical specialist. Output valid JSON only. Never claim definitive diagnosis; always promote safe medical care.'
          }
        })
    );

    const rawText = (response.text ?? '').trim();
    if (!rawText) {
      return baseAssessment;
    }

    const cleanedJson = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/```$/i, '')
      .trim();

    const parsed = JSON.parse(cleanedJson) as GeminiDoctorEnrichmentPayload;
    return mergeGeminiAiDoctorEnrichment(baseAssessment, parsed);
  } catch (err) {
    // Seamless unlimited fallback: never block the user due to quota/rate limit/transient API error
    console.warn('[AI Doctor Agent] Falling back to Unlimited Clinical Engine:', (err as any)?.message || err);
    return baseAssessment;
  }
}

