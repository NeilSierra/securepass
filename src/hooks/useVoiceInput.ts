'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export type VoiceInputStatus =
  | 'idle'
  | 'listening'
  | 'success'
  | 'permission-denied'
  | 'unsupported-browser'
  | 'error';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionConstructor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getSpeechRecognitionConstructor() !== null;
}

export function mapVoiceErrorToState(errorCode: string): {
  status: Extract<VoiceInputStatus, 'permission-denied' | 'error'>;
  message: string;
} {
  if (errorCode === 'not-allowed' || errorCode === 'service-not-allowed') {
    return {
      status: 'permission-denied',
      message:
        'Microphone permission denied. Allow mic access in browser settings or type manually.',
    };
  }
  if (errorCode === 'no-speech') {
    return {
      status: 'error',
      message: 'No speech detected. Try speaking again or type manually.',
    };
  }
  if (errorCode === 'audio-capture') {
    return {
      status: 'error',
      message: 'No microphone was found on this device. Type manually instead.',
    };
  }
  if (errorCode === 'network') {
    return {
      status: 'error',
      message:
        'Speech recognition network error. Check your connection or type manually.',
    };
  }
  if (errorCode === 'aborted') {
    return {
      status: 'error',
      message: 'Voice input stopped.',
    };
  }
  return {
    status: 'error',
    message: 'Voice recognition failed. Please try again or type manually.',
  };
}

interface UseVoiceInputOptions {
  onTranscript: (text: string) => void;
  onNotify?: (type: 'success' | 'error' | 'info', message: string) => void;
}

export function useVoiceInput({
  onTranscript,
  onNotify,
}: UseVoiceInputOptions) {
  const [status, setStatus] = useState<VoiceInputStatus>('idle');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const hasFinalResultRef = useRef(false);

  const onTranscriptRef = useRef(onTranscript);
  onTranscriptRef.current = onTranscript;
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignore abort errors on unmount
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  const clearStatus = useCallback(() => {
    setStatus('idle');
    setStatusMessage(null);
  }, []);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
    }
  }, []);

  const startListening = useCallback(async () => {
    if (status === 'listening') {
      stopListening();
      return;
    }

    const RecognitionCtor = getSpeechRecognitionConstructor();
    if (!RecognitionCtor) {
      const msg =
        'Voice input is not supported in this browser. You can still type manually.';
      setStatus('unsupported-browser');
      setStatusMessage(msg);
      onNotifyRef.current?.('error', msg);
      return;
    }

    // Verify/request microphone permission first when MediaDevices API is available
    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices?.getUserMedia
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        for (const track of stream.getTracks()) {
          track.stop();
        }
      } catch (err) {
        const errName = err instanceof Error ? err.name : '';
        if (
          errName === 'NotAllowedError' ||
          errName === 'PermissionDeniedError' ||
          errName === 'SecurityError'
        ) {
          const mapped = mapVoiceErrorToState('not-allowed');
          setStatus(mapped.status);
          setStatusMessage(mapped.message);
          onNotifyRef.current?.('error', mapped.message);
          return;
        }
        if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          const mapped = mapVoiceErrorToState('audio-capture');
          setStatus(mapped.status);
          setStatusMessage(mapped.message);
          onNotifyRef.current?.('error', mapped.message);
          return;
        }
      }
    }

    try {
      const recognition = new RecognitionCtor();
      recognition.lang =
        (typeof navigator !== 'undefined' && navigator.language) || 'en-US';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;

      hasFinalResultRef.current = false;
      recognitionRef.current = recognition;

      recognition.onstart = () => {
        setStatus('listening');
        setStatusMessage('Listening… speak now (click mic to stop).');
      };

      recognition.onresult = (event) => {
        let combined = '';
        let sawFinal = false;
        for (let i = 0; i < event.results.length; i += 1) {
          const result = event.results[i];
          combined += result[0]?.transcript ?? '';
          if (result.isFinal) {
            sawFinal = true;
          }
        }
        const cleaned = combined.trim();
        onTranscriptRef.current(cleaned);

        if (sawFinal && cleaned && !hasFinalResultRef.current) {
          hasFinalResultRef.current = true;
          const msg = `Voice recognized: "${cleaned}"`;
          setStatus('success');
          setStatusMessage(msg);
          onNotifyRef.current?.('success', msg);
        }
      };

      recognition.onerror = (event) => {
        const mapped = mapVoiceErrorToState(event.error);
        setStatus(mapped.status);
        setStatusMessage(mapped.message);
        if (event.error !== 'aborted') {
          onNotifyRef.current?.('error', mapped.message);
        }
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        setStatus((prev) => {
          if (prev === 'listening' && !hasFinalResultRef.current) {
            setStatusMessage('Listening stopped.');
            return 'idle';
          }
          return prev;
        });
      };

      recognition.start();
    } catch {
      const msg =
        'Unable to start speech recognition. Please type your search manually.';
      setStatus('error');
      setStatusMessage(msg);
      onNotifyRef.current?.('error', msg);
    }
  }, [status, stopListening]);

  return {
    status,
    statusMessage,
    isListening: status === 'listening',
    startListening,
    stopListening,
    clearStatus,
  };
}
