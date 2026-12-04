import { describe, expect, it } from 'vitest';
import {
  isSpeechRecognitionSupported,
  mapVoiceErrorToState,
} from '@/hooks/useVoiceInput';

describe('useVoiceInput helpers', () => {
  it('maps permission errors to permission-denied state', () => {
    expect(mapVoiceErrorToState('not-allowed').status).toBe(
      'permission-denied'
    );
    expect(mapVoiceErrorToState('service-not-allowed').status).toBe(
      'permission-denied'
    );
    expect(mapVoiceErrorToState('not-allowed').message).toContain(
      'Microphone permission denied'
    );
  });

  it('maps operational speech errors to error state with clear messages', () => {
    const noSpeech = mapVoiceErrorToState('no-speech');
    expect(noSpeech.status).toBe('error');
    expect(noSpeech.message).toContain('No speech detected');

    const audioCapture = mapVoiceErrorToState('audio-capture');
    expect(audioCapture.status).toBe('error');
    expect(audioCapture.message).toContain('No microphone');

    const network = mapVoiceErrorToState('network');
    expect(network.status).toBe('error');
    expect(network.message).toContain('network error');

    const unknown = mapVoiceErrorToState('something-else');
    expect(unknown.status).toBe('error');
    expect(unknown.message).toContain('Voice recognition failed');
  });

  it('reports false for speech recognition support in Node environment', () => {
    expect(isSpeechRecognitionSupported()).toBe(false);
  });
});
