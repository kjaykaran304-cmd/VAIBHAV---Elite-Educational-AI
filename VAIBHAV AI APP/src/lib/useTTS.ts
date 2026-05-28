import { useState, useEffect, useRef } from 'react';

export function cleanTextForSpeech(text: string): string {
  if (!text) return '';

  let speech = text;

  // 1. Structural titles/headings with clean vocal patterns
  speech = speech.replace(/###\s*(.*?)\n/g, '$1. ');

  // 2. Bold/Italic Markdown markers
  speech = speech.replace(/\*\*(.*?)\*\*/g, '$1');
  speech = speech.replace(/\*(.*?)\*/g, '$1');
  speech = speech.replace(/_(.*?)_/g, '$1');

  // 3. Clear labels
  speech = speech.replace(/\*\*Risk vs\. Reward Matrix:\*\*/gi, 'Risk versus Reward Matrix. ');
  speech = speech.replace(/\*\*Recommended Action Path:\*\*/gi, 'Recommended Action Path. ');
  speech = speech.replace(/\*\*First Principles Breakdown:\*\*/gi, 'First Principles Breakdown. ');
  speech = speech.replace(/\*\*Step-by-Step Logic:\*\*/gi, 'Step by Step Logic. ');
  speech = speech.replace(/\*\*The JEE Edge:\*\*/gi, 'The JEE Edge shortcut tip. ');
  speech = speech.replace(/\*\*Mental Check:\*\*/gi, 'Mental Check. ');

  // 4. Clean up lists (remove list markdown characters)
  speech = speech.replace(/^\s*[-*+]\s+/gm, '');
  speech = speech.replace(/^\s*\d+\.\s+/gm, '');

  // 5. Clean LaTeX mathematical expressions (from display and inline math)
  speech = speech.replace(/\$\$(.*?)\$\$/gs, (_, math) => cleanMath(math));
  speech = speech.replace(/\$(.*?)\$/g, (_, math) => cleanMath(math));

  // 6. Clean remaining LaTeX elements
  speech = speech.replace(/\\(text|mathrm|mathbf|mathsf|mathit){(.*?)}/g, ' $2 ');
  speech = speech.replace(/\\(frac){(.*?)}{(.*?)}/g, ' $2 over $3 ');
  speech = speech.replace(/\\(begin|end){(.*?)}/g, ' ');
  speech = speech.replace(/\\([a-zA-Z]+)/g, ' $1 '); // Replace commands
  speech = speech.replace(/[\{\}]/g, ' ');

  // 7. Slices of extra spacing or carriage returns
  speech = speech.replace(/\s+/g, ' ');
  speech = speech.replace(/\.+\s*\.*/g, '. ');

  return speech.trim();
}

function cleanMath(math: string): string {
  let text = math;

  // Replace symbols with words
  const symbolMap: { [key: string]: string } = {
    '\\\\alpha': ' alpha ',
    '\\\\beta': ' beta ',
    '\\\\gamma': ' gamma ',
    '\\\\delta': ' delta ',
    '\\\\theta': ' theta ',
    '\\\\lambda': ' lambda ',
    '\\\\mu': ' mu ',
    '\\\\pi': ' pi ',
    '\\\\sigma': ' sigma ',
    '\\\\omega': ' omega ',
    '\\\\phi': ' phi ',
    '\\\\epsilon': ' epsilon ',
    '\\\\eta': ' eta ',
    '\\\\tau': ' tau ',
    '\\\\Delta': ' delta ',
    '\\\\infty': ' infinity ',
    '\\\\rightarrow': ' approaches ',
    '\\\\to': ' to ',
    '\\\\approx': ' approximately ',
    '\\\\neq': ' is not equal to ',
    '\\\\le': ' less than or equal to ',
    '\\\\leq': ' less than or equal to ',
    '\\\\ge': ' greater than or equal to ',
    '\\\\geq': ' greater than or equal to ',
    '\\\\pm': ' plus or minus ',
    '\\\\times': ' times ',
    '\\\\div': ' divided by ',
    '\\\\cdot': ' times ',
    '=': ' equals ',
    '\\+': ' plus ',
    '-': ' minus ',
    '/': ' over ',
  };

  for (const [key, val] of Object.entries(symbolMap)) {
    text = text.replace(new RegExp(key, 'g'), val);
  }

  // Carets for powers
  text = text.replace(/\^\{(.*?)\}/g, ' to the power of $1 ');
  text = text.replace(/\^(.)/g, ' to the power of $1 ');

  // Subscripts
  text = text.replace(/_\{(.*?)\}/g, ' sub $1 ');
  text = text.replace(/_(.)/g, ' sub $1 ');

  // Additional spaces for clarity in speech
  text = text.replace(/[\{\}]/g, ' ');

  return text;
}

export interface UseTTSResult {
  isSpeaking: boolean;
  isPaused: boolean;
  speak: (text: string) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  isSupported: boolean;
}

export function useTTS(): UseTTSResult {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      setIsSupported(true);
    }
  }, []);

  const stop = () => {
    if (!isSupported) return;
    window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setIsPaused(false);
  };

  const pause = () => {
    if (!isSupported) return;
    window.speechSynthesis.pause();
    setIsPaused(true);
  };

  const resume = () => {
    if (!isSupported) return;
    window.speechSynthesis.resume();
    setIsPaused(false);
  };

  const speak = (rawText: string) => {
    if (!isSupported) return;

    // First stop any current speech
    window.speechSynthesis.cancel();

    const sanitized = cleanTextForSpeech(rawText);
    
    if (!sanitized) return;

    const utterance = new SpeechSynthesisUtterance(sanitized);
    
    // Explicitly set the volume to the absolute maximum level
    utterance.volume = 1.0;

    // Adjust rate and pitch to be slightly slower (0.95) for outstanding clarity and easy comprehension of textbooks
    utterance.rate = 0.95; 
    utterance.pitch = 1.02; // Slightly warmer/happier tone of guidance

    // Select an Indian English (en-IN) or a clear English voice if possible
    const voices = window.speechSynthesis.getVoices();
    const optimalVoice = 
      voices.find((v) => v.lang === 'en-IN' && v.name.includes('Google')) ||
      voices.find((v) => v.lang === 'en-IN') ||
      voices.find((v) => v.lang.startsWith('en-') && (v.name.includes('Natural') || v.name.includes('Google'))) ||
      voices.find((v) => v.lang.startsWith('en-')) ||
      voices[0];

    if (optimalVoice) {
      utterance.voice = optimalVoice;
    }

    utterance.onstart = () => {
      setIsSpeaking(true);
      setIsPaused(false);
    };

    utterance.onerror = (e) => {
      console.error('Speech synthesis utterance error:', e);
      setIsSpeaking(false);
      setIsPaused(false);
    };

    utterance.onend = () => {
      setIsSpeaking(false);
      setIsPaused(false);
    };

    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  return {
    isSpeaking,
    isPaused,
    speak,
    pause,
    resume,
    stop,
    isSupported,
  };
}
