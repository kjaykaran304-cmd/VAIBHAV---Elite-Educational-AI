import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BrainCircuit, Mic, MicOff, Sparkles, Volume2, VolumeX,
  Copy, FileText, Check, AlertCircle, Headphones, 
  Minimize2, Maximize2, Languages, Compass, ArrowRight,
  ClipboardList, Pin, HelpCircle, Flame, Trash2
} from 'lucide-react';
import { getCoPilotResponseStream } from '../services/geminiService';
import { LogicPoints } from './LogicPoints';
import { useTTS } from '../lib/useTTS';
import { downloadAsPDF } from '../lib/pdfGenerator';
import { extractAcademicTags, generateFollowUpQuestions, AcademicTag } from '../lib/academicTags';
import { ExamType, HistoryItem } from '../types';

interface CoPilotProps {
  onTimeSaved: (minutes: number) => void;
  onSaveHistory: (query: string, response: string) => void;
  loadedItem: HistoryItem | null;
  selectedExam: ExamType;
  isFloated?: boolean;
  onToggleFloat?: () => void;
  theme?: 'deep-space' | 'light-academic';
}

const SHORTCUTS_BY_EXAM: Record<ExamType, Array<{ label: string, query: string, text: string }>> = {
  JEE: [
    { 
      label: "Collision 1D Steps", 
      query: "Derivation steps for velocities after 1D elastic collision using Conservation of Momentum and Restitution.",
      text: "In head-on elastic collision of two bodies with velocities $u_1, u_2$: momentum is conserved $m_1 u_1 + m_2 u_2 = m_1 v_1 + m_2 v_2$. The coefficient of restitution is $e = -\\frac{v_2 - v_1}{u_2 - u_1} = 1$"
    },
    { 
      label: "Maxwell's Displacement", 
      query: "Physical significance of displacement current in Maxwell's curl equation.",
      text: "Ampere-Maxwell law states: $\\nabla \\times \\vec{B} = \\mu_0 \\vec{J} + \\mu_0 \\epsilon_0 \\frac{\\partial \\vec{E}}{\\partial t}$. This introduces displacement current term to preserve charge continuity in time-varying E-fields."
    },
    { 
      label: "Decay Proofs", 
      query: "Mathematical proof linking mean life and half life constants in nuclear physics",
      text: "Radioactive law: $\\frac{dN}{dt} = -\\lambda N$. Integration yields $N(t) = N_0 e^{-\\lambda t}$. Solving for half-life gives $T_{1/2} = \\frac{\\ln 2}{\\lambda}$. Mean life is derived as average value $\\tau = \\frac{1}{\\lambda}$."
    }
  ],
  NEET: [
    { 
      label: "Link Bio-Reaction", 
      query: "Prerequisite enzyme complex and inputs for Krebs cycle link transition",
      text: "At the end of Glycolysis, pyruvic acid enters the mitochondrial matrix, undergoing oxidative decarboxylation to form Acetyl Co-A in the link reaction catalyzed by pyruvate dehydrogenase complex."
    },
    { 
      label: "Lenz Sign & Energy", 
      query: "Thermodynamic energy conservation requirements for negative sign in Lenz law",
      text: "Faraday's law writes $\\mathcal{E} = -\\frac{d\\Phi_B}{dt}$. The minus sign is Lenz's Law, representing that induced EMF creates currents opposing change in magnetic flux, satisfying the First Law of Thermodynamics."
    },
    { 
      label: "Henderson Buffer", 
      query: "Henderson-Hasselbalch derivation for weak acid buffer solutions",
      text: "Buffer formula: Dissociation constant is $K_a = \\frac{[H^+][A^-]}{[HA]}$. Taking negative base-10 logarithms of both sides results in: $pH = pK_a + \\log\\frac{[A^-]}{[HA]}$."
    }
  ],
  NDA: [
    { 
      label: "Vector Projections", 
      query: "Mathematical projection of vector 'a' onto target vector 'b'",
      text: "Scalar projection of vector $\\vec{a}$ on $\\vec{b}$ is equal to the dot product of vector $\\vec{a}$ and the unit vector in direction of $\\vec{b}$: $\\text{Proj} = \\frac{\\vec{a} \\cdot \\vec{b}}{|\\vec{b}|}$."
    },
    { 
      label: "Coriolis Mechanics", 
      query: "Coriolis atmospheric acceleration formula and vector spin directions",
      text: "Coriolis force acceleration vector formula is $a_c = 2(\\vec{v} \\times \\vec{\\Omega})$. Because Earth spins, winds deflect to right in Northern hemisphere and left in Southern Hemisphere."
    },
    { 
      label: "Golden constitutional Triangle", 
      query: "Legal interconnectivity of Articles 14, 19, and 21 in Indian jurisprudence",
      text: "In Maneka Gandhi vs Union of India, Supreme Court ruled that Article 21, 14, and 19 overarch and overlap in a 'golden triangle' protecting human freedoms."
    }
  ],
  CA: [
    { 
      label: "Bookkeeping balances", 
      query: "Bookkeeping equation balancing formulas and structural credits",
      text: "Modern double-entry bookkeeping system states: $\\text{Assets} = \\text{Liabilities} + \\text{Owner's Equity}$. Every transactional account maintains strict algebraic balance."
    },
    { 
      label: "Auditor Sec 143", 
      query: "Duties, statutory powers, and audit reporting protocols under Companies Section 143",
      text: "Under Section 143 of Companies Act 2013, the auditor has absolute right of physical access to accounting Ledgers, files, vouchers, and credit structures."
    },
    { 
      label: "Revenue Timing AS-9", 
      query: "Timing guidelines for transaction finalization under Accounting Standard-9",
      text: "AS-9 declares revenue must be recognized when key transaction risks and rewards transfer to buyer, and no significant uncertainty exists on collection."
    }
  ],
  UPSC: [
    { 
      label: "Basic Structure Pillars", 
      query: "Origin and legal milestones of the Doctrine of Basic Structure in India",
      text: "Basic Structure doctrine established in Kesavananda Bharati case (1973). Limits amending power under Article 368 from altering essential features like federalism and democracy."
    },
    { 
      label: "Western Disturbances", 
      query: "Meteorological origin of jet stream disturbances impacting Rabi irrigation",
      text: "Western disturbances are temperate cyclonic atmospheric storms originating in the Mediterranean. Subtropical westerly jet streams carry them over Punjab, ensuring vital Rabi crop moisture."
    },
    { 
      label: "Fiscal Deficits", 
      query: "Mathematical definition separating Primary Deficit from general Fiscal Deficit",
      text: "Deficits: $\\text{Fiscal Deficit} = \\text{Total Budgeted Expenditure} - \\text{Revenue receipts + non-debt Capital receipts}$. Primary deficit is $\\text{Fiscal Deficit} - \\text{Interest Payments}$."
    }
  ],
  Other: [
    { 
      label: "Euler Series", 
      query: "Proof of Euler's identity from infinite Taylor expansions",
      text: "Expansions of $e^x$, $\\sin x$, and $\\cos x$ show that substituting $x = i\\theta$ results in Euler's formula: $e^{i\\theta} = \\cos\\theta + i\\sin\\theta$. Tapping $\\theta = \\pi$ produces $e^{i\\pi} + 1 = 0$."
    },
    { 
      label: "Taylor Formula", 
      query: "General formulation of high-degree Taylor polynomial approximations",
      text: "Taylor series centered around constant $a$: $f(x) = f(a) + f'(a)(x-a) + \\frac{f''(a)}{2!}(x-a)^2 + \\dots = \\sum_{n=0}^{\\infty} \\frac{f^{(n)}(a)}{n!} (x-a)^n$."
    },
    { 
      label: "Uncertainty bounding", 
      query: "Physical derivation of the Heisenberg uncertainty limit in matrix mechanics",
      text: "From operator commutation relation $[\\hat{x}, \\hat{p}] = i\\hbar$, the natural physical bound of precision in phase space is defined by standard deviations $\\Delta x \\cdot \\Delta p \\ge \\frac{\\hbar}{2}$."
    }
  ]
};

export function CoPilot({ 
  onTimeSaved, 
  onSaveHistory, 
  loadedItem, 
  selectedExam, 
  isFloated = false, 
  onToggleFloat,
  theme = 'deep-space'
}: CoPilotProps) {
  
  const isLight = theme === 'light-academic';
  const [transcript, setTranscript] = useState('');
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  // Essential simplified controls
  const [speechLanguage, setSpeechLanguage] = useState<'en' | 'hi' | 'hinglish'>('hinglish');
  const [isLiveListening, setIsLiveListening] = useState(false);
  const [isAutoInterpret, setIsAutoInterpret] = useState(true); 
  const [isWidgetMinimised, setIsWidgetMinimised] = useState(false);
  const [showHowItWorks, setShowHowItWorks] = useState(false);

  // Dynamic tags
  const [tags, setTags] = useState<AcademicTag[]>([]);
  const [activeTagId, setActiveTagId] = useState<string | null>(null);

  // Micro 5-bar voice amplitude simulator
  const [micVolBars, setMicVolBars] = useState<number[]>([15, 12, 10, 12, 15]);

  const recognitionRef = useRef<any>(null);
  const isListeningActiveRef = useRef<boolean>(false);
  const transcriptBufferRef = useRef<string>('');
  const volTimerRef = useRef<any>(null);
  
  const { isSpeaking, isPaused, speak, pause, resume, stop, isSupported } = useTTS();

  const isSpeakingRef = useRef(false);
  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);

  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 640 || 'ontouchstart' in window || navigator.maxTouchPoints > 0);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && isListeningActiveRef.current) {
        if (recognitionRef.current) {
          try {
            recognitionRef.current.start();
          } catch (e) {}
        } else {
          startSpeechEngine();
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, []);

  // Pulse simulated mic volumes when active
  useEffect(() => {
    if (isLiveListening) {
      volTimerRef.current = setInterval(() => {
        setMicVolBars(Array.from({ length: 5 }, () => Math.floor(Math.random() * 80) + 15));
      }, 100);
    } else {
      if (volTimerRef.current) clearInterval(volTimerRef.current);
      setMicVolBars([15, 15, 15, 15, 15]);
    }
    return () => {
      if (volTimerRef.current) clearInterval(volTimerRef.current);
    };
  }, [isLiveListening]);

  // Load selected history item
  useEffect(() => {
    if (loadedItem && loadedItem.type === 'copilot' as any) {
      setResponse(loadedItem.response);
      setQuery(loadedItem.query);
      setTranscript("Loaded response from history vaults.");
      setError('');
      setIsWidgetMinimised(false);
    }
  }, [loadedItem]);

  // Handle Tag updates
  useEffect(() => {
    if (!isLoading && response) {
      const extracted = extractAcademicTags(response);
      setTags(extracted);
      setActiveTagId(null);
    } else if (isLoading) {
      setTags([]);
      setActiveTagId(null);
    }
  }, [response, isLoading]);

  const handleCopy = async () => {
    if (!response) return;
    try {
      await navigator.clipboard.writeText(response);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error(err);
    }
  };

  const handleExportPDF = () => {
    if (!response) return;
    try {
      downloadAsPDF({
        type: 'copilot',
        query: `Lecture Transcription Notes:\n"${transcript}"\n\nDoubt Context:\n"${query || 'Live Instant Sync'}"`,
        response,
        exam: selectedExam,
        timestamp: Date.now()
      });
    } catch (err) {
      setError("Failed to construct academic PDF snapshot.");
    }
  };

  const handleSubmit = async (overrideQuery?: string, overrideTranscript?: string) => {
    stop();
    const activeQuery = overrideQuery !== undefined ? overrideQuery : query;
    const activeTranscript = overrideTranscript !== undefined ? overrideTranscript : transcript;

    if (!activeTranscript.trim() && !activeQuery.trim()) {
      setError("Please dictate or type lecture text, or list some target concepts.");
      return;
    }

    setIsLoading(true);
    setResponse('');
    setError('');

    try {
      let fullResponse = '';
      const stream = getCoPilotResponseStream(activeTranscript, activeQuery, selectedExam);
      
      for await (const chunk of stream) {
        fullResponse += chunk;
        setResponse(fullResponse);
      }

      const label = activeQuery || activeTranscript.slice(0, 35) + "...";
      onSaveHistory(label, fullResponse);
      onTimeSaved(6);
    } catch (err: any) {
      setError(err.message || "VAIBHAV Co-Pilot encountered an error compiling calculations.");
    } finally {
      setIsLoading(false);
    }
  };

  const triggerAutoInterpret = async (accumulatedText: string) => {
    if (isLoading || !accumulatedText.trim()) return;
    setIsLoading(true);
    setResponse('');
    setError('');

    try {
      let fullResponse = '';
      const stream = getCoPilotResponseStream(accumulatedText, '', selectedExam);
      for await (const chunk of stream) {
        fullResponse += chunk;
        setResponse(fullResponse);
      }
      onSaveHistory("Live Class Auto-Interpretation", fullResponse);
      onTimeSaved(4);
    } catch (err: any) {
      console.error("Auto interpretation failed", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (isLiveListening) {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      const timer = setTimeout(() => {
        if (isListeningActiveRef.current) startSpeechEngine();
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [speechLanguage]);

  const startSpeechEngine = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError("Web Speech microphone captures are not supported on this platform.");
      setIsLiveListening(false);
      isListeningActiveRef.current = false;
      return;
    }

    const rec = new SpeechRecognition();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = speechLanguage === 'hi' ? 'hi-IN' : speechLanguage === 'hinglish' ? 'en-IN' : 'en-US';

    rec.onstart = () => {
      console.log("CoPilot auto translation stream listening in:", rec.lang, "Active mode:", speechLanguage);
    };

    rec.onresult = (event: any) => {
      if (isSpeakingRef.current) {
        console.log("Suppressed recording since local speech synthesis is working.");
        return;
      }

      let interimTranscript = '';
      let finalTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript + ' ';
        } else {
          interimTranscript += event.results[i][0].transcript;
        }
      }

      if (finalTranscript) {
        transcriptBufferRef.current += finalTranscript;
        setTranscript(transcriptBufferRef.current);

        const wordsCount = transcriptBufferRef.current.split(/\s+/).filter(Boolean).length;
        if (isAutoInterpret && wordsCount > 8 && wordsCount % 12 === 0) {
          triggerAutoInterpret(transcriptBufferRef.current);
        }
      }

      if (interimTranscript) {
        setTranscript(transcriptBufferRef.current + interimTranscript);
      }
    };

    rec.onerror = (event: any) => {
      if (event.error === 'no-speech') return;
      if (event.error === 'not-allowed') {
        setError("Microphone permission denied.");
        setIsLiveListening(false);
        isListeningActiveRef.current = false;
      }
    };

    rec.onend = () => {
      if (isListeningActiveRef.current) {
        try {
          rec.start();
        } catch (e) {}
      }
    };

    recognitionRef.current = rec;
    rec.start();
  };

  const toggleLiveListening = () => {
    if (isLiveListening) {
      isListeningActiveRef.current = false;
      if (recognitionRef.current) recognitionRef.current.stop();
      setIsLiveListening(false);
    } else {
      setError('');
      setIsLiveListening(true);
      isListeningActiveRef.current = true;
      startSpeechEngine();
    }
  };

  const clearSandbox = () => {
    transcriptBufferRef.current = '';
    setTranscript('');
    setQuery('');
    setResponse('');
    setTags([]);
    setActiveTagId(null);
    setError('');
    stop();
  };

  useEffect(() => {
    return () => {
      isListeningActiveRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {}
      }
      stop();
    };
  }, []);

  const availableShortcuts = SHORTCUTS_BY_EXAM[selectedExam] || SHORTCUTS_BY_EXAM.Other;

  return (
    <motion.div 
      layout="position"
      drag={isFloated && !isMobile}
      dragMomentum={false}
      dragElastic={0.02}
      className={`flex flex-col h-full rounded-2xl p-4 sm:p-5 overflow-y-auto space-y-4 select-none relative transition-all duration-300 ${
        isLight 
          ? (isFloated 
              ? 'bg-white border-indigo-600/40 shadow-[0_24px_64px_rgba(0,0,0,0.15)] border-[1.5px] text-zinc-900' 
              : 'bg-white border border-zinc-200 shadow-md text-zinc-900')
          : (isFloated 
              ? 'bg-zinc-950/98 border-indigo-500/40 shadow-[0_24px_64px_rgba(0,0,0,0.9)] border-[1.5px] backdrop-blur-2xl text-zinc-100' 
              : 'bg-zinc-950/40 border border-white/5 backdrop-blur-md shadow-lg text-zinc-100')
      }`}
    >
      {/* High-fidelity CSS Animations for subtle wave bars */}
      <style>{`
        @keyframes subtleScale {
          0%, 100% { height: 10%; }
          50% { height: 90%; }
        }
      `}</style>

      {/* COMPACT & GORGEOUS ADVANCED HUD HEADER */}
      <div className={`draggable-header flex items-center justify-between border-b pb-3 ${
        isLight ? 'border-zinc-200' : 'border-white/5'
      } ${isFloated ? 'cursor-grab active:cursor-grabbing' : ''}`}>
        <div className="flex items-center space-x-2">
          {isLiveListening ? (
            <span className="flex h-2.5 w-2.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
            </span>
          ) : (
            <div className={`w-2 h-2 rounded-full animate-pulse ${
              isLight ? 'bg-indigo-600 shadow-[0_0_8px_rgba(79,70,229,0.4)]' : 'bg-indigo-500 rounded-full shadow-[0_0_8px_rgba(99,102,241,0.5)]'
            }`} />
          )}
          
          <div>
            <div className="flex items-center gap-1.5 leading-none">
              <span className={`text-[10px] font-mono font-black uppercase tracking-widest flex items-center gap-1 ${
                isLight ? 'text-zinc-800' : 'text-zinc-100'
              }`}>
                <Headphones className={`w-3.5 h-3.5 ${isLight ? 'text-indigo-650' : 'text-indigo-400'}`} />
                VAIBHAV CO-PILOT
              </span>
              {isFloated && (
                <span className={`text-[7px] border px-1 py-0.2 rounded font-black tracking-wide uppercase ${
                  isLight ? 'bg-indigo-50 text-indigo-700 border-indigo-200/50' : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                }`}>POP-OUT</span>
              )}
            </div>
          </div>
        </div>

        {/* COMPACT CONTROL BUTTONS */}
        <div className="flex items-center space-x-1">
          {/* How It Works Toggle */}
          <button
            onClick={() => setShowHowItWorks(!showHowItWorks)}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer border ${
              isLight
                ? `hover:bg-zinc-100 ${showHowItWorks ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'text-zinc-500 border-transparent'}`
                : `hover:bg-white/5 ${showHowItWorks ? 'bg-indigo-950/30 text-indigo-300 border-indigo-500/15' : 'text-zinc-400 hover:text-white border-transparent'}`
            }`}
            title="System Operating Guide"
          >
            <HelpCircle className="w-3.5 h-3.5" />
          </button>

          {/* Minimize/Maximize Workspace */}
          <button
            onClick={() => setIsWidgetMinimised(!isWidgetMinimised)}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
              isLight ? 'hover:bg-zinc-100 text-zinc-500 hover:text-zinc-800' : 'hover:bg-white/5 text-zinc-400 hover:text-white'
            }`}
            title={isWidgetMinimised ? "Open CoPilot Desktop" : "Collapse View"}
          >
            {isWidgetMinimised ? <Maximize2 className="w-3.5 h-3.5" /> : <Minimize2 className="w-3.5 h-3.5" />}
          </button>
          
          {/* Portability toggle */}
          {onToggleFloat && (
            <button
              onClick={onToggleFloat}
              className={`p-1.5 rounded-lg transition-all cursor-pointer border ${
                isLight 
                  ? `${isFloated ? 'bg-indigo-50 text-indigo-700 border-indigo-200' : 'border-transparent text-zinc-500 hover:text-zinc-800 hover:bg-zinc-100'}`
                  : `${isFloated ? 'bg-indigo-950/40 text-indigo-350 border-indigo-550/20 shadow-inner border-transparent' : 'border border-transparent text-zinc-400 hover:text-white hover:bg-white/5'}`
              }`}
              title={isFloated ? "Dock to Layout Side" : "Pop panel outward"}
            >
              <Pin className="w-3.5 h-3.5 rotate-45" />
            </button>
          )}
        </div>
      </div>

      <AnimatePresence>
        {!isWidgetMinimised && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="space-y-4"
          >
            {/* INSTRUCTIONS PANEL */}
            {showHowItWorks && (
              <motion.div 
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className={`rounded-xl p-3.5 text-xs space-y-2 relative border ${
                  isLight
                    ? 'bg-indigo-50/70 border-indigo-200/50 text-indigo-950'
                    : 'bg-indigo-950/15 border border-indigo-500/15 text-zinc-350'
                }`}
              >
                <div className={`flex items-center space-x-1.5 font-bold font-mono uppercase text-[9px] tracking-wider ${
                  isLight ? 'text-indigo-750' : 'text-indigo-300'
                }`}>
                  <Flame className="w-3 h-3 text-amber-500 animate-pulse" />
                  <span>Lecture Real-time Assistance Blueprint</span>
                </div>
                <p className={`leading-relaxed font-medium text-[11px] ${
                  isLight ? 'text-zinc-700' : 'text-zinc-400'
                }`}>
                  Co-pilot listens continuously during active classroom lectures to instantly decode skipping formula steps, definitions, or complex class prerequisites. Start the dictate mode or choose any lesson trigger pill below.
                </p>
                <button 
                  onClick={() => setShowHowItWorks(false)}
                  className={`absolute top-2 right-2.5 text-xs font-mono select-none px-1 rounded-md ${
                    isLight ? 'text-zinc-400 hover:text-zinc-650' : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  ✕
                </button>
              </motion.div>
            )}

            {/* UNIFIED INPUT & LIVE RECORD CONSOLE */}
            <div className={`rounded-xl p-3.5 flex flex-col space-y-3 relative overflow-hidden ${
              isLight 
                ? 'bg-zinc-50 border border-zinc-200 shadow-sm' 
                : 'bg-zinc-950/60 border border-white/5 backdrop-blur-md'
            }`}>
              
              {/* Captured text/Doubt area */}
              <div className="flex flex-col space-y-1">
                <div className="flex items-center justify-between px-1">
                  <span className={`text-[9px] font-mono font-bold uppercase tracking-wider flex items-center gap-1.5 ${
                    isLight ? 'text-zinc-600' : 'text-zinc-500'
                  }`}>
                    <ClipboardList className={`w-3.5 h-3.5 ${isLight ? 'text-indigo-605' : 'text-indigo-400'}`} />
                    Lecture Transcription & Script Context:
                  </span>
                  {transcript && (
                    <span className={`text-[8px] font-mono border px-1.5 py-0.5 rounded font-black ${
                      isLight 
                        ? 'text-indigo-750 bg-indigo-50/70 border-indigo-150' 
                        : 'text-indigo-400 bg-indigo-500/10 border-indigo-500/20'
                    }`}>
                      {transcript.trim().split(/\s+/).filter(Boolean).length} WORDS
                    </span>
                  )}
                </div>

                <div className="relative group">
                  <textarea
                    value={transcript}
                    onChange={(e) => setTranscript(e.target.value)}
                    placeholder="Capture lecture via dictation mic, select an instant trigger shortcut, or paste lecture scripts directly here..."
                    className={`w-full text-xs p-3 rounded-xl min-h-[95px] max-h-[140px] focus:outline-none transition-all font-mono tracking-wide leading-relaxed scrollbar-none ${
                      isLight
                        ? 'bg-white border border-zinc-250 text-zinc-800 placeholder:text-zinc-400 focus:border-indigo-650 focus:ring-1 focus:ring-indigo-100'
                        : 'bg-black/30 border border-white/5 hover:border-zinc-800/80 focus:border-indigo-500/50 text-zinc-200 placeholder:text-zinc-600'
                    }`}
                  />
                  {isLiveListening && (
                    <div className={`absolute right-2.5 bottom-2.5 flex items-center space-x-1.5 py-1 px-2 rounded-lg border backdrop-blur-md ${
                      isLight
                        ? 'bg-red-50 border-red-200 text-red-700'
                        : 'bg-red-950/40 border border-red-500/20 text-red-200'
                    }`}>
                      <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-ping" />
                      <span className="text-[7.5px] font-mono uppercase font-black tracking-widest leading-none">MIC ACTIVE</span>
                    </div>
                  )}
                </div>
              </div>

              {/* INTEGRATED DICTATION SLIDER CONTROL BAR */}
              <div className={`flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-2.5 border-t ${
                isLight ? 'border-zinc-205' : 'border-white/5'
              }`}>
                <div className="flex items-center flex-wrap gap-2">
                  <button
                    onClick={toggleLiveListening}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-mono font-black uppercase tracking-wider flex items-center space-x-1.5 transition-all outline-none cursor-pointer border ${
                      isLiveListening 
                        ? (isLight 
                            ? 'bg-gradient-to-r from-red-500 to-red-650 border-red-405 text-white shadow-sm font-bold' 
                            : 'bg-gradient-to-r from-red-650 to-red-800 border-red-500/30 text-white shadow-md shadow-red-950/30 font-bold')
                        : (isLight 
                            ? 'bg-white border-zinc-250 text-zinc-700 hover:text-indigo-650 hover:bg-zinc-50 hover:border-zinc-300' 
                            : 'bg-zinc-900 border-white/5 text-zinc-350 hover:text-indigo-400 hover:bg-zinc-855')
                    }`}
                  >
                    {isLiveListening ? <Mic className="w-3.5 h-3.5 animate-pulse text-white" /> : <Mic className="w-3.5 h-3.5" />}
                    <span>{isLiveListening ? 'Stop Mic' : 'Listen Lecture'}</span>
                  </button>

                  {/* Tiny discrete sound bars when active */}
                  {isLiveListening && (
                    <div className="flex items-end space-x-0.5 h-3 mr-1">
                      {micVolBars.map((h, i) => (
                        <div
                          key={i}
                          className="w-0.5 rounded-full bg-gradient-to-t from-indigo-500 to-red-500"
                          style={{ 
                            height: `${h}%`,
                            animation: 'subtleScale 1.2s infinite',
                            animationDelay: `${i * 80}ms`
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex items-center">
                  <label className={`flex items-center space-x-1.5 cursor-pointer select-none ${
                    isLight ? 'text-zinc-550 hover:text-zinc-700' : 'text-zinc-500 hover:text-zinc-400'
                  }`}>
                    <input
                      type="checkbox"
                      checked={isAutoInterpret}
                      onChange={(e) => setIsAutoInterpret(e.target.checked)}
                      className={`rounded focus:ring-0 w-3.5 h-3.5 cursor-pointer ${
                        isLight ? 'border-zinc-300 bg-white text-indigo-605' : 'border-white/10 bg-zinc-900 text-indigo-600'
                      }`}
                    />
                    <span className="text-[9px] font-mono uppercase font-black tracking-wider">Auto-Explain (12w)</span>
                  </label>
                </div>
              </div>
            </div>

            {/* HORIZONTAL SUGGESTED LECTURE TRIGGER CHIPS */}
            <div className="flex flex-col space-y-1">
              <span className={`text-[8.5px] font-mono font-black uppercase tracking-widest px-1 ${
                isLight ? 'text-zinc-500' : 'text-zinc-550'
              }`}>
                Quick Lesson Scenarios:
              </span>
              <div className="flex items-center space-x-1.5 overflow-x-auto pb-1.5 scrollbar-none select-none">
                {availableShortcuts.map((scenario, index) => (
                  <button
                    key={index}
                    onClick={() => {
                      clearSandbox();
                      setTranscript(scenario.text);
                      setQuery(scenario.query);
                      handleSubmit(scenario.query, scenario.text);
                    }}
                    className={`flex-shrink-0 px-2.5 py-1 text-[9px] font-mono font-bold active:scale-[0.97] transition-all cursor-pointer rounded-lg flex items-center space-x-1 ${
                      isLight
                        ? 'border border-zinc-250 bg-white text-zinc-700 hover:border-indigo-600/40 hover:bg-indigo-50 shadow-sm'
                        : 'border border-white/5 bg-zinc-900/60 text-zinc-300 hover:border-indigo-500/30 hover:bg-indigo-950/20'
                    }`}
                  >
                    <span>⚡ {scenario.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* OPTIONAL SPECIFIC QUERY INPUT */}
            <div className="flex flex-col space-y-1.5">
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Specific academic inquiry / custom doubt (optional override)..."
                className={`w-full text-[11px] py-2 px-3 rounded-xl focus:outline-none transition-all ${
                  isLight
                    ? 'bg-white border border-zinc-250 text-zinc-800 placeholder:text-zinc-400 focus:border-indigo-600 focus:ring-1 focus:ring-indigo-100 shadow-sm'
                    : 'bg-zinc-950/40 border border-white/5 hover:border-zinc-800 focus:border-indigo-500 text-zinc-200 placeholder:text-zinc-600'
                }`}
              />
            </div>

            {/* EXHAUSTIVE RESOLVE AND RESET DECK */}
            <div className={`flex items-center justify-between border-t pt-3 ${
              isLight ? 'border-zinc-200' : 'border-white/5'
            }`}>
              <div className={`text-[9px] font-mono font-bold uppercase ${
                isLight ? 'text-zinc-600 font-extrabold' : 'text-zinc-650'
              }`}>
                TARGET: {selectedExam}
              </div>

              <div className="flex items-center space-x-1.5">
                {transcript && (
                  <button
                    onClick={clearSandbox}
                    className={`p-1 px-1.5 border rounded-lg transition-colors cursor-pointer ${
                      isLight 
                        ? 'border-zinc-200 hover:bg-zinc-50 text-zinc-600 hover:text-zinc-900' 
                        : 'border-white/5 hover:bg-white/5 text-zinc-400 hover:text-white'
                    }`}
                    title="Clear Board"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}

                <button
                  onClick={() => handleSubmit()}
                  disabled={isLoading || (!transcript.trim() && !query.trim())}
                  className={`px-3.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center space-x-1 border shadow-md cursor-pointer disabled:cursor-not-allowed transition-all ${
                    isLight
                      ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-550 hover:to-indigo-650 disabled:from-zinc-100 disabled:to-zinc-100 text-white disabled:text-zinc-400 border-indigo-500/20'
                      : 'bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 disabled:from-zinc-900 disabled:to-zinc-900 text-white disabled:text-zinc-550 border-white/10'
                  }`}
                >
                  {isLoading ? (
                    <>
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                        className="w-3 h-3 border border-zinc-200 border-t-transparent rounded-full shrink-0"
                      />
                      <span>Resolving...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      <span>Analyse Stream</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* ERROR VIEW */}
            {error && (
              <motion.div
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                className="p-2.5 bg-red-950/15 border border-red-500/15 rounded-xl flex items-center space-x-2 text-red-200 text-[11px] font-mono leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                <p>{error}</p>
              </motion.div>
            )}

            {/* INTEGRATED FULL SCIENTIFIC INTERPRETATION CONTAINER */}
            {(response || isLoading) && (
              <div className={`rounded-2xl p-4 space-y-3.5 shadow-xl relative overflow-hidden border ${
                isLight 
                  ? 'bg-zinc-50/90 border-zinc-250 shadow-md text-zinc-900' 
                  : 'bg-zinc-950/80 border border-white/5 text-zinc-200'
              }`}>
                <div className="absolute top-0 left-0 w-1 h-full bg-indigo-600" />
                
                <div className={`flex items-center justify-between border-b pb-2 ${
                  isLight ? 'border-zinc-200' : 'border-white/5'
                }`}>
                  <span className={`text-[9px] font-mono font-extrabold uppercase tracking-widest flex items-center gap-1 ${
                    isLight ? 'text-indigo-700' : 'text-indigo-400'
                  }`}>
                    <BrainCircuit className={`w-3.5 h-3.5 ${isLight ? 'text-emerald-600' : 'text-emerald-400'}`} />
                    VAIBHAV ACADEMIC DEEP RESOLUTION
                  </span>
                  
                  <div className="flex items-center space-x-1 shrink-0">
                    {response && (
                      <>
                        <button
                          onClick={handleCopy}
                          className={`p-1 px-1.5 rounded-lg transition-colors border cursor-pointer ${
                            isLight
                              ? 'bg-white border-zinc-200 text-zinc-500 hover:text-zinc-800 hover:bg-zinc-50'
                              : 'bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white border-white/5'
                          }`}
                          title="Copy Full Resolution"
                        >
                          {copied ? <Check className="w-3.5 h-3.5 text-emerald-605" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          onClick={handleExportPDF}
                          className={`p-1 px-1.5 rounded-lg transition-colors border cursor-pointer ${
                            isLight
                              ? 'bg-white border-zinc-200 text-zinc-500 hover:text-indigo-650 hover:bg-zinc-50'
                              : 'bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-white border-white/5'
                          }`}
                          title="Compile Premium PDF"
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
                        {isSupported && (
                          <button
                            onClick={() => isSpeaking ? pause() : speak(response)}
                            className={`p-1 px-1.5 rounded-lg border text-[10px] font-bold select-none cursor-pointer ${
                              isSpeaking 
                                ? 'bg-emerald-600 text-white border-emerald-505' 
                                : (isLight
                                    ? 'bg-white border-zinc-200 text-zinc-500 hover:text-zinc-800 hover:bg-zinc-50'
                                    : 'bg-white/5 border border-white/5 text-zinc-400 hover:text-white')
                            }`}
                            title={isSpeaking ? "Pause Speak Assist" : "TTS Lecture Readback"}
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className={`prose prose-invert max-w-none text-[11px] leading-relaxed select-text ${
                  isLight ? 'text-zinc-800' : 'text-zinc-200'
                }`}>
                  <LogicPoints content={response} isLight={isLight} />
                  
                  {/* HIGH-yield INTERACTIVE TOPIC BUBBLES */}
                  {tags.length > 0 && (
                    <div className={`mt-4 pt-3 border-t space-y-2 block ${
                      isLight ? 'border-zinc-200' : 'border-white/5'
                    }`}>
                      <div className="flex items-center space-x-1 text-zinc-500">
                        <Compass className={`w-3.5 h-3.5 ${isLight ? 'text-indigo-600' : 'text-indigo-400'}`} />
                        <span className={`text-[8.5px] font-mono font-black uppercase tracking-wider ${
                          isLight ? 'text-zinc-600' : 'text-zinc-400'
                        }`}>
                          Deconstruct Prerequisites Deeper:
                        </span>
                      </div>
                      
                      <div className="flex flex-wrap gap-1 pt-1 select-none">
                        {tags.map((tag) => {
                          const isActive = activeTagId === tag.id;
                          return (
                            <motion.button
                              key={tag.id}
                              whileHover={{ scale: 1.01 }}
                              whileTap={{ scale: 0.99 }}
                              onClick={() => setActiveTagId(isActive ? null : tag.id)}
                              className={`px-2.5 py-1 focus:outline-none rounded-lg text-[9px] font-bold border transition-all flex items-center space-x-1 cursor-pointer ${
                                isActive
                                  ? 'bg-indigo-600 text-white border-indigo-400 shadow-[0_2px_8px_rgba(79,70,229,0.2)]'
                                  : (isLight
                                      ? 'bg-white hover:bg-zinc-100 hover:text-zinc-800 border-zinc-200 text-zinc-600'
                                      : 'bg-white/5 hover:bg-white/10 hover:text-white border-white/5 text-zinc-400')
                              }`}
                            >
                              <span>#{tag.name}</span>
                              {tag.category && (
                                <span className={`text-[7.5px] px-1 rounded font-black uppercase tracking-tight ${
                                  isActive 
                                    ? 'bg-white/20 text-white' 
                                    : (isLight ? 'bg-indigo-100 text-indigo-750' : 'bg-indigo-500/10 text-indigo-450')
                                }`}>
                                  {tag.category}
                                </span>
                              )}
                            </motion.button>
                          );
                        })}
                      </div>

                      {/* CLARIFYING FLOW DRILLDOWNS */}
                      {activeTagId && (
                        <motion.div
                          initial={{ opacity: 0, y: 3 }}
                          animate={{ opacity: 1, y: 0 }}
                          className={`rounded-xl p-3 mt-2 space-y-2.5 block text-left border ${
                            isLight
                              ? 'bg-indigo-50/40 border-indigo-200/55'
                              : 'bg-indigo-950/10 border border-indigo-500/15 font-sans'
                          }`}
                        >
                          <div className={`flex items-center justify-between border-b pb-1.5 ${
                            isLight ? 'border-indigo-150' : 'border-white/5'
                          }`}>
                            <span className={`text-[9px] font-mono uppercase font-black tracking-wider ${
                              isLight ? 'text-indigo-800' : 'text-indigo-300'
                            }`}>
                              Deep Drilldown: #{tags.find(t => t.id === activeTagId)?.name}
                            </span>
                            <button 
                              onClick={() => setActiveTagId(null)}
                              className={`text-[9px] font-mono px-1 rounded cursor-pointer font-bold ${
                                isLight ? 'text-zinc-400 hover:text-zinc-700' : 'text-zinc-500 hover:text-zinc-300'
                              }`}
                            >
                              ✕
                            </button>
                          </div>

                          <div className="grid grid-cols-1 gap-1.5 font-sans">
                            {generateFollowUpQuestions(tags.find(t => t.id === activeTagId)?.name || '', selectedExam).map((q, idx) => (
                              <button
                                key={idx}
                                onClick={() => {
                                  setQuery(q.query);
                                  handleSubmit(q.query);
                                  setActiveTagId(null);
                                }}
                                className={`p-2.5 rounded-lg text-left transition-all flex items-center justify-between gap-3 cursor-pointer w-full group focus:outline-none border ${
                                  isLight
                                    ? 'bg-white border-zinc-200 hover:border-indigo-400 hover:shadow-xs'
                                    : 'bg-zinc-950/80 border border-white/5 hover:border-indigo-500/30'
                                }`}
                              >
                                <div className="space-y-0.5 max-w-[92%] pointer-events-none">
                                  <span className={`text-[7.5px] font-black uppercase tracking-widest font-mono block ${
                                    q.type === 'concept' ? 'text-indigo-600' : q.type === 'shortcut' ? 'text-amber-600' : 'text-emerald-600'
                                  }`}>
                                    {q.label}
                                  </span>
                                  <p className={`text-[10px] font-mono truncate ${
                                    isLight ? 'text-zinc-800' : 'text-zinc-400'
                                  }`}>
                                    {q.query}
                                  </p>
                                </div>
                                <ArrowRight className={`w-3.5 h-3.5 transition-all shrink-0 ${
                                  isLight ? 'text-zinc-400 group-hover:text-indigo-600' : 'text-zinc-650 group-hover:text-indigo-400'
                                }`} />
                              </button>
                            ))}
                          </div>
                        </motion.div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* COMPACT FLOATER SIGNAL BAR (WHEN COLLAPSED) */}
      {isWidgetMinimised && (
        <div className={`text-center py-1 text-[10px] font-mono flex items-center justify-center gap-1.5 ${
          isLight ? 'text-zinc-600' : 'text-zinc-500'
        }`}>
          {isLiveListening ? (
            <span className="flex h-1.5 w-1.5 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-red-500"></span>
            </span>
          ) : (
            <div className={`w-1.5 h-1.5 rounded-full animate-pulse ${isLight ? 'bg-indigo-600' : 'bg-indigo-500'}`} />
          )}
          <span className="text-[9px] uppercase tracking-wider font-semibold">Co-Pilot Listening stream active in background...</span>
          <button
            onClick={() => setIsWidgetMinimised(false)}
            className="text-[9px] text-indigo-600 dark:text-indigo-400 font-extrabold hover:underline ml-1.5 uppercase cursor-pointer"
          >
            Show
          </button>
        </div>
      )}
    </motion.div>
  );
}
