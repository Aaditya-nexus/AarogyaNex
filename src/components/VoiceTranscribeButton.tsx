import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Square, Upload } from 'lucide-react';
import { api } from '../services/api';

interface VoiceTranscribeButtonProps {
  onTranscript: (text: string) => void;
  contextHint?: string;
  label?: string;
  compact?: boolean;
  allowFileUpload?: boolean;
  onError?: (msg: string) => void;
  className?: string;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('Failed to encode audio recording.'));
    reader.readAsDataURL(blob);
  });
}

export const VoiceTranscribeButton: React.FC<VoiceTranscribeButtonProps> = ({
  onTranscript,
  contextHint,
  label = 'Voice Input',
  compact = false,
  allowFileUpload = false,
  onError,
  className = ''
}) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [seconds, setSeconds] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => setSeconds(s => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
      }
    };
  }, []);

  const submitBlobForTranscription = async (blob: Blob, fallbackMime: string) => {
    try {
      setIsTranscribing(true);
      const base64 = await blobToBase64(blob);
      const mimeType = (blob.type || fallbackMime || 'audio/webm').split(';')[0];
      const res = await api.geminiTranscribeAudio({
        audioBase64: base64,
        mimeType,
        contextHint
      });
      if (res.transcript) {
        onTranscript(res.transcript);
      }
    } catch (err: any) {
      onError?.(err?.message || 'Audio transcription failed.');
    } finally {
      setIsTranscribing(false);
    }
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      onError?.('Microphone recording is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const preferredTypes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg'
      ];
      const supportedType =
        typeof MediaRecorder !== 'undefined' && typeof MediaRecorder.isTypeSupported === 'function'
          ? preferredTypes.find(t => MediaRecorder.isTypeSupported(t)) || ''
          : '';

      const recorder = supportedType
        ? new MediaRecorder(stream, { mimeType: supportedType })
        : new MediaRecorder(stream);

      chunksRef.current = [];
      recorder.ondataavailable = ev => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const mime = recorder.mimeType || supportedType || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: mime });
        stream.getTracks().forEach(t => t.stop());
        streamRef.current = null;
        if (blob.size < 100) {
          onError?.('Recording was too short. Please speak for at least 1 second.');
          return;
        }
        await submitBlobForTranscription(blob, mime);
      };

      mediaRecorderRef.current = recorder;
      setSeconds(0);
      setIsRecording(true);
      recorder.start();
    } catch (err: any) {
      onError?.(
        err?.name === 'NotAllowedError'
          ? 'Microphone permission denied. Please allow microphone access to dictate audio.'
          : err?.message || 'Unable to access microphone.'
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleAudioFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      onError?.('Audio file exceeds 15 MB limit.');
      return;
    }
    await submitBlobForTranscription(file, file.type || 'audio/mpeg');
  };

  const formatTimer = (secs: number) => {
    const m = String(Math.floor(secs / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className={`inline-flex items-center gap-1.5 ${className}`}>
      <button
        type="button"
        onClick={isRecording ? stopRecording : startRecording}
        disabled={isTranscribing}
        title={
          isRecording
            ? 'Stop recording and transcribe with Gemini (gemini-3.5-transcribe)'
            : 'Record voice from microphone and transcribe with Gemini (gemini-3.5-transcribe)'
        }
        className={`inline-flex items-center gap-1.5 rounded-xl font-semibold transition disabled:opacity-50 ${
          compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3 py-2 text-xs'
        } ${
          isRecording
            ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-xs'
            : 'bg-slate-100 dark:bg-slate-800 hover:bg-cyan-50 dark:hover:bg-cyan-950/50 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
        }`}
      >
        {isTranscribing ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-600 dark:text-cyan-400" />
            <span>Transcribing...</span>
          </>
        ) : isRecording ? (
          <>
            <Square className="w-3 h-3 fill-current animate-pulse" />
            <span>Stop ({formatTimer(seconds)})</span>
          </>
        ) : (
          <>
            <Mic className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
            <span>{label}</span>
          </>
        )}
      </button>

      {allowFileUpload && (
        <>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={handleAudioFileUpload}
            className="hidden"
          />
          <button
            type="button"
            disabled={isRecording || isTranscribing}
            onClick={() => fileInputRef.current?.click()}
            title="Upload an audio clip (.mp3, .wav, .webm, .m4a) for Gemini transcription"
            className={`inline-flex items-center gap-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold transition disabled:opacity-50 ${
              compact ? 'px-2 py-1.5 text-[11px]' : 'px-2.5 py-2 text-xs'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Audio File</span>
          </button>
        </>
      )}
    </div>
  );
};
