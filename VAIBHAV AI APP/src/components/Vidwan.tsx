import { useState, useEffect, useRef } from 'react';
import { Send, Loader2, ImagePlus, X, BrainCircuit, Mic, MicOff, Volume2, VolumeX, Pause, Play, Download } from 'lucide-react';
import { solveProblemStream } from '../services/geminiService';
import { LogicPoints } from './LogicPoints';
import { motion } from 'motion/react';
import { HistoryItem, ExamType } from '../types';
import { CropModal } from './CropModal';
import { useTTS } from '../lib/useTTS';
import { downloadAsPDF } from '../lib/pdfGenerator';
import { extractAcademicTags, generateFollowUpQuestions, AcademicTag } from '../lib/academicTags';

interface VidwanProps {
  onTimeSaved: (minutes: number) => void;
  onSaveHistory: (query: string, response: string) => void;
  loadedItem: HistoryItem | null;
  selectedExam: ExamType;
}

export function Vidwan({ onTimeSaved, onSaveHistory, loadedItem, selectedExam }: VidwanProps) {
  const [input, setInput] = useState('');
  const [response, setResponse] = useState('');
  const [currentSolvedQuery, setCurrentSolvedQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [selectedImage, setSelectedImage] = useState<{ data: string; mimeType: string; url: string } | null>(null);
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isListening, setIsListening] = useState(false);
  const [speechLanguage, setSpeechLanguage] = useState<'en' | 'hi' | 'hinglish'>('hinglish');
  const recognitionRef = useRef<any>(null);
  const initialInputRef = useRef('');
  const [isKeyboardActive, setIsKeyboardActive] = useState(false);
  
  // Academic Tags & Follow-Up State
  const [tags, setTags] = useState<AcademicTag[]>([]);
  const [activeTagId, setActiveTagId] = useState<string | null>(null);

  // Automatically extract tags when streaming finishes or completes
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

  useEffect(() => {
    if (!window.visualViewport) return;
    const handleResize = () => {
      const isSmall = window.visualViewport.height < window.innerHeight * 0.75;
      const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      setIsKeyboardActive(isSmall && isTouch);
    };
    window.visualViewport.addEventListener('resize', handleResize);
    handleResize();
    return () => window.visualViewport?.removeEventListener('resize', handleResize);
  }, []);
  const { isSpeaking, isPaused, speak, pause, resume, stop, isSupported } = useTTS();
  const isListeningActiveRef = useRef(false);
  const isSpeakingRef = useRef(false);
  const transcriptBufferRef = useRef('');

  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);

  const toggleListening = () => {
    if (isListening) {
      isListeningActiveRef.current = false;
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      setIsListening(false);
    } else {
      setError('');
      transcriptBufferRef.current = input;
      initialInputRef.current = input;
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (!SpeechRecognition) {
        setError("Speech recognition is not supported in this browser.");
        return;
      }

      // For safety, clear and recreate to ensure correct lang is bound
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (e) {}
        recognitionRef.current = null;
      }

      if (!recognitionRef.current) {
        const rec = new SpeechRecognition();
        rec.continuous = true;
        rec.interimResults = true;
        
        // Define lang based on state: 'en' -> 'en-US', 'hi' -> 'hi-IN', 'hinglish' -> 'en-IN' (best for Indian Hinglish accent)
        rec.lang = speechLanguage === 'hi' ? 'hi-IN' : speechLanguage === 'hinglish' ? 'en-IN' : 'en-US';

        rec.onstart = () => {
          setIsListening(true);
          isListeningActiveRef.current = true;
        };

        rec.onresult = (event: any) => {
          if (isSpeakingRef.current) {
            console.log("Suppressed recording since local speech synthesis is working.");
            return;
          }

          let finalTranscript = '';
          let interimTranscript = '';

          for (let i = event.resultIndex; i < event.results.length; ++i) {
            if (event.results[i].isFinal) {
              finalTranscript += event.results[i][0].transcript + ' ';
            } else {
              interimTranscript += event.results[i][0].transcript;
            }
          }

          if (finalTranscript) {
            transcriptBufferRef.current = (transcriptBufferRef.current.trim() + ' ' + finalTranscript.trim()).trim();
          }

          const currentDraft = transcriptBufferRef.current + (interimTranscript ? ' ' + interimTranscript : '');
          setInput(currentDraft.trim());
        };

        rec.onerror = (event: any) => {
          console.error("Speech recognition error", event.error);
          if (event.error === 'no-speech') return;
          if (event.error === 'not-allowed') {
            setError("Permission denied. Ensure microphone is allowed.");
            setIsListening(false);
            isListeningActiveRef.current = false;
          } else {
            setError(`Speech error: ${event.error}`);
          }
        };

        rec.onend = () => {
          if (isListeningActiveRef.current) {
            try {
              rec.start();
            } catch (e) {}
          } else {
            setIsListening(false);
          }
        };

        recognitionRef.current = rec;
      }

      try {
        isListeningActiveRef.current = true;
        recognitionRef.current.start();
      } catch (err) {
        console.error("Failed to start speech recognition", err);
        setIsListening(false);
        isListeningActiveRef.current = false;
      }
    }
  };

  useEffect(() => {
    return () => {
      isListeningActiveRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch (e) {}
      }
    };
  }, []);

  const scrollToBottom = () => {
    if (scrollRef.current) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  };

  useEffect(() => {
    if (isLoading) {
      scrollToBottom();
    }
  }, [response, isLoading]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file.');
      return;
    }

    const reader = new FileReader();
    reader.onloadend = () => {
      setPendingImage(reader.result as string);
      setError('');
    };
    reader.readAsDataURL(file);
  };

  const handleCropComplete = (croppedImage: string) => {
    const base64Data = croppedImage.split(',')[1];
    setSelectedImage({
      data: base64Data,
      mimeType: 'image/jpeg',
      url: croppedImage
    });
    setPendingImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCropCancel = () => {
    setPendingImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const removeImage = () => {
    setSelectedImage(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  useEffect(() => {
    if (loadedItem && loadedItem.type === 'vidwan') {
      stop();
      setInput(loadedItem.query);
      setResponse(loadedItem.response);
      setCurrentSolvedQuery(loadedItem.query);
    }
  }, [loadedItem]);

  const validateInput = (text: string) => {
    if (text.trim().length < 10) {
      return "Please provide a more detailed problem description.";
    }
    
    const doubleDollarCount = (text.match(/\$\$/g) || []).length;
    if (doubleDollarCount % 2 !== 0) {
      return "Unclosed LaTeX block math delimiter ($$).";
    }

    const textWithoutDoubleDollars = text.replace(/\$\$/g, '');
    const singleDollarCount = (textWithoutDoubleDollars.match(/\$/g) || []).length;
    if (singleDollarCount % 2 !== 0) {
      return "Unclosed LaTeX inline math delimiter ($).";
    }

    const begins = (text.match(/\\begin\{[^}]+\}/g) || []).length;
    const ends = (text.match(/\\end\{[^}]+\}/g) || []).length;
    if (begins !== ends) {
      return "Mismatched \\begin{} and \\end{} LaTeX tags.";
    }

    return "";
  };

  const handleSubmit = async (overrideInput?: string | React.MouseEvent) => {
    stop();
    const isOverrideString = typeof overrideInput === 'string';
    const queryToSubmit = isOverrideString ? overrideInput : input;
    const validationError = validateInput(queryToSubmit);
    // If there's an image, we can ignore the "too short" error, but we should still catch LaTeX errors.
    if (validationError && (!selectedImage || (validationError !== "Please provide a more detailed problem description." && !isOverrideString))) {
      setError(validationError);
      return;
    }
    setError('');
    if (!queryToSubmit.trim() && !selectedImage) return;
    setIsLoading(true);
    setResponse(''); // Clear previous response
    const submittedQuery = queryToSubmit || "Solve this problem based on the image:";
    setCurrentSolvedQuery(submittedQuery);
    
    try {
      let fullResponse = '';
      const stream = solveProblemStream(
        submittedQuery, 
        selectedExam, 
        selectedImage ? { data: selectedImage.data, mimeType: selectedImage.mimeType } : undefined
      );
      
      for await (const chunk of stream) {
        fullResponse += chunk;
        setResponse(fullResponse);
      }
      
      onSaveHistory(queryToSubmit || "Image Query", fullResponse);
      onTimeSaved(15); // Assume 15 mins saved per problem
      setSelectedImage(null);
    } catch (err: any) {
      console.error("Submission error:", err);
      setResponse(`Error: ${err.message || "Could not process request."}`);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={`flex flex-col h-full ${isKeyboardActive ? 'gap-1' : 'gap-2'} px-1`}>
      {/* Output Section */}
      <div 
        ref={scrollRef}
        className={`w-full flex-1 overflow-y-auto glass transition-[padding,border-radius,background-color,border-color] duration-150 ease-out relative group ${
          isKeyboardActive 
            ? 'p-3 rounded-xl' 
            : 'p-4 sm:p-6 rounded-[1.5rem] sm:rounded-[2rem]'
        }`}
      >
        {/* Subtle glow effect */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 blur-[100px] pointer-events-none group-hover:bg-indigo-500/10 transition-all duration-700" />
        
        {response || isLoading ? (
          <motion.div 
            initial={{ opacity: 0, y: 10 }} 
            animate={{ opacity: 1, y: 0 }}
            transition={{ type: "spring", damping: 20, stiffness: 150 }}
            className="space-y-4"
          >
            {isLoading && !response && (
              <div className="space-y-5 py-4 animate-pulse">
                <div className="flex items-center space-x-3">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-400" />
                  <span className="text-xs font-mono tracking-[0.2em] text-indigo-400 font-extrabold uppercase animate-pulse">Deciphering problem constraints...</span>
                </div>
                <div className="space-y-3 pl-7">
                  <div className="h-3.5 bg-white/5 rounded-lg w-11/12 border border-white/5" />
                  <div className="h-3.5 bg-white/5 rounded-lg w-5/6 border border-white/5" />
                  <div className="h-3.5 bg-white/5 rounded-lg w-3/4 border border-white/5" />
                  <div className="h-3.5 bg-white/5 rounded-lg w-1/2 border border-white/5" />
                </div>
              </div>
            )}

            {response && (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6 pb-4 border-b border-white/5">
                  <div className="flex items-center space-x-2">
                    <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-zinc-400">Academic Solution</span>
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                    <span className="text-[10px] font-mono text-indigo-400 font-bold tracking-wider">ACADEMIC EXCELLENCE</span>
                  </div>
                  <div className="flex items-center space-x-2 flex-wrap gap-2">
                    {isSupported && (
                      <div className="flex items-center space-x-2">
                        {isSpeaking ? (
                          <>
                            <motion.button
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              onClick={isPaused ? resume : pause}
                              className="p-1.5 px-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 hover:text-indigo-300 hover:bg-indigo-500/20 transition-all flex items-center space-x-1.5 text-xs font-mono font-bold uppercase shadow-sm"
                              title={isPaused ? "Resume Reading" : "Pause Reading"}
                            >
                              {isPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                              <span className="text-[10px] tracking-wider">{isPaused ? "Resume" : "Pause"}</span>
                            </motion.button>
                            <motion.button
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              onClick={stop}
                              className="p-1.5 px-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 hover:text-red-300 hover:bg-red-500/20 transition-all flex items-center space-x-1.5 text-xs font-mono font-bold uppercase shadow-sm"
                              title="Stop Reading"
                            >
                              <VolumeX className="w-3.5 h-3.5" />
                              <span className="text-[10px] tracking-wider">Stop</span>
                            </motion.button>
                          </>
                        ) : (
                          <motion.button
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.98 }}
                            onClick={() => speak(response)}
                            className="p-1.5 px-4 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 hover:text-indigo-300 hover:bg-indigo-500/20 transition-all flex items-center space-x-2 text-xs font-mono font-bold uppercase shadow-sm"
                            title="Read Solution Out Loud"
                          >
                            <Volume2 className="w-4 h-4" />
                            <span className="text-[10px] tracking-widest">Listen</span>
                          </motion.button>
                        )}
                      </div>
                    )}
                    
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => downloadAsPDF({
                        type: 'vidwan',
                        query: currentSolvedQuery || input || "Academic Problem Support Session",
                        response: response,
                        exam: selectedExam,
                        timestamp: new Date()
                      })}
                      className="p-1.5 px-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/20 transition-all flex items-center space-x-2 text-xs font-mono font-bold uppercase shadow-sm"
                      title="Download Solution in PDF Format"
                    >
                      <Download className="w-4 h-4" />
                      <span className="text-[10px] tracking-widest">Download PDF</span>
                    </motion.button>
                  </div>
                </div>

                <LogicPoints content={response} />
                
                {/* Interactive Academic Tags & Follow-Up System */}
                {tags.length > 0 && (
                  <div className="mt-8 pt-6 border-t border-white/5 space-y-4">
                    <div className="flex items-center space-x-2 text-zinc-400">
                      <BrainCircuit className="w-4 h-4 text-indigo-400" />
                      <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-zinc-400/95">Interactive Concept Focus Nodes:</span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {tags.map((tag) => {
                        const isActive = activeTagId === tag.id;
                        return (
                          <motion.button
                            key={tag.id}
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.97 }}
                            onClick={() => setActiveTagId(isActive ? null : tag.id)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-semibold tracking-wide border transition-all flex items-center space-x-1.5 cursor-pointer ${
                              isActive
                                ? 'bg-indigo-600 text-white border-indigo-400 shadow-[0_4px_12px_rgba(79,70,229,0.3)]'
                                : 'bg-white/5 hover:bg-white/10 hover:text-white border-white/5 text-zinc-300'
                            }`}
                          >
                            <span>#{tag.name}</span>
                            {tag.category && (
                              <span className={`text-[8px] px-1.5 py-0.5 rounded-md font-bold uppercase tracking-tight ${
                                isActive ? 'bg-white/20 text-white' : 'bg-indigo-500/15 text-indigo-400'
                              }`}>
                                {tag.category}
                              </span>
                            )}
                          </motion.button>
                        );
                      })}
                    </div>

                    {/* Expanded Follow-up Actions */}
                    {activeTagId && (
                      <motion.div
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="bg-indigo-950/25 border border-indigo-500/15 rounded-2xl p-4 mt-3 space-y-3 block"
                      >
                        <div className="flex items-center justify-between border-b border-white/5 pb-2">
                          <span className="text-[10px] font-mono font-bold text-indigo-400 uppercase tracking-widest block">
                            Suggested Follow-up Inquiries: {tags.find(t => t.id === activeTagId)?.name}
                          </span>
                          <button 
                            onClick={() => setActiveTagId(null)}
                            className="text-zinc-500 hover:text-zinc-400 text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded hover:bg-white/5"
                          >
                            Close
                          </button>
                        </div>
                        
                        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                          {generateFollowUpQuestions(tags.find(t => t.id === activeTagId)?.name || '', selectedExam).map((q, idx) => (
                            <motion.button
                              key={idx}
                              whileHover={{ scale: 1.01, backgroundColor: 'rgba(255, 255, 255, 0.03)' }}
                              whileTap={{ scale: 0.99 }}
                              onClick={() => {
                                setInput('');
                                handleSubmit(q.query);
                                setActiveTagId(null);
                              }}
                              className="p-3.5 rounded-xl border border-white/5 bg-zinc-950/40 hover:border-indigo-500/20 text-left transition-all flex flex-col justify-between space-y-2.5 h-full cursor-pointer"
                            >
                              <span className={`text-[9px] font-bold uppercase tracking-wider font-mono ${
                                q.type === 'concept' ? 'text-indigo-400' : q.type === 'shortcut' ? 'text-amber-400' : 'text-emerald-400'
                              }`}>
                                {q.label}
                              </span>
                              <p className="text-zinc-350 text-xs leading-relaxed font-medium line-clamp-2">
                                {q.query}
                              </p>
                            </motion.button>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </div>
                )}
                
                {isLoading && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 1, 0] }}
                    transition={{ duration: 0.8, repeat: Infinity }}
                    className="w-2 h-5 bg-indigo-500 rounded-full inline-block ml-1 align-middle"
                  />
                )}
              </>
            )}
          </motion.div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center space-y-8 text-zinc-500 relative overflow-hidden select-none">
            {/* Ambient Background Neural Flow Nodes */}
            <div className="absolute inset-0 pointer-events-none opacity-30 flex items-center justify-center">
              {[...Array(6)].map((_, index) => (
                <motion.div
                  key={index}
                  animate={{
                    y: [-15, -150],
                    x: [0, (index % 2 === 0 ? 30 : -30) * Math.sin(index)],
                    scale: [0.5, 1.2, 0.2],
                    opacity: [0, 0.4, 0]
                  }}
                  transition={{
                    duration: 4.5 + index * 0.8,
                    repeat: Infinity,
                    ease: "easeInOut",
                    delay: index * 0.6
                  }}
                  className={`absolute w-1.5 h-1.5 rounded-full ${index % 2 === 0 ? 'bg-indigo-400/40' : 'bg-emerald-400/40'}`}
                  style={{
                    left: `${35 + index * 10}%`,
                    bottom: '10%'
                  }}
                />
              ))}
            </div>

            <div className="relative w-28 h-28 flex items-center justify-center transform-gpu">
              {/* Outer rotating dashboard ring */}
              <motion.div 
                animate={{ rotate: 360 }}
                transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
                className="absolute inset-0 rounded-full border border-dashed border-indigo-500/10 transform-gpu"
              />
              
              {/* Middle reverse-rotating dash ring */}
              <motion.div 
                animate={{ rotate: -360 }}
                transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
                className="absolute inset-2 rounded-full border border-dashed border-emerald-500/15 transform-gpu"
              />

              {/* Inner glowing pulse engine */}
              <motion.div 
                animate={{ 
                  scale: [1, 1.08, 1],
                  boxShadow: [
                    "0 0 15px rgba(99, 102, 241, 0.1)",
                    "0 0 35px rgba(99, 102, 241, 0.45)",
                    "0 0 15px rgba(99, 102, 241, 0.1)"
                  ]
                }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                className="w-16 h-16 rounded-2xl bg-gradient-to-br from-indigo-500/25 to-indigo-750/25 flex items-center justify-center border border-indigo-500/20 transform-gpu"
              >
                <BrainCircuit className="w-8 h-8 text-indigo-400 drop-shadow-[0_0_8px_rgba(129,140,248,0.5)] transform-gpu" />
              </motion.div>
            </div>

            <div className="flex flex-col items-center space-y-2 relative z-10 text-center px-4">
              <motion.p 
                animate={{ opacity: [0.4, 0.8, 0.4] }}
                transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
                className="font-mono text-xs tracking-[0.35em] uppercase text-zinc-400 font-bold"
              >
                Drop your question
              </motion.p>
            </div>
          </div>
        )}
      </div>

      {/* Input Section */}
      <div className="w-full flex flex-col relative group shrink-0 mb-1">
        <div className="absolute -inset-1 bg-gradient-to-r from-indigo-500/10 via-purple-500/10 to-emerald-500/10 rounded-[1.5rem] blur-lg opacity-0 group-focus-within:opacity-100 transition-[opacity] duration-200"></div>
        
        <div className={`relative w-full glass bg-zinc-950/90 shadow-2xl border-white/5 transition-[border-color,box-shadow,background-color,padding,border-radius] duration-150 ease-out focus-within:border-indigo-500/40 focus-within:ring-2 focus-within:ring-indigo-500/10 ${
          isKeyboardActive 
            ? 'rounded-xl p-1 sm:p-1.5' 
            : 'rounded-[1rem] p-1.5 sm:p-2'
        }`}>
          <div className="flex items-start gap-2 sm:gap-3">
            {selectedImage && (
              <motion.div 
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="relative inline-block shrink-0"
              >
                <img src={selectedImage.url} alt="Selected" className="h-8 w-8 sm:h-10 sm:w-10 rounded-lg border border-indigo-500/40 object-cover shadow-lg" />
                <button
                  onClick={removeImage}
                  className="absolute -top-1 -right-1 p-1 bg-zinc-900 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 rounded-full border border-white/10 transition-all shadow-xl backdrop-blur-md"
                >
                  <X className="w-1 h-1" />
                </button>
              </motion.div>
            )}
            <textarea
              value={input}
              onChange={(e) => {
                setInput(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ask anything..."
              className={`w-full bg-transparent text-zinc-100 placeholder-zinc-700 focus:outline-none resize-none font-sans text-sm sm:text-base leading-relaxed ${
                isKeyboardActive ? 'min-h-[32px] max-h-[80px]' : 'min-h-[40px] max-h-[120px]'
              } py-1`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
                  handleSubmit();
                }
              }}
            />
          </div>

          <div className="mt-1 pb-0.5 border-t border-white/5 flex items-center justify-between">
            <div className={`flex items-center ${isKeyboardActive ? 'space-x-1' : 'space-x-2'}`}>
              <input
                type="file"
                accept="image/*"
                ref={fileInputRef}
                onChange={handleImageUpload}
                className="hidden"
              />
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => fileInputRef.current?.click()}
                className="p-1.5 text-zinc-500 hover:text-indigo-400 transition-colors rounded-lg hover:bg-white/5"
                title="Upload Image"
              >
                <ImagePlus className="w-4 h-4 sm:w-5 h-5" />
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={toggleListening}
                className={`p-1.5 transition-[color,background-color] duration-150 rounded-lg ${
                  isListening
                  ? 'text-red-500 bg-red-500/10 animate-pulse ring-1 ring-red-500/30'
                  : 'text-zinc-500 hover:text-indigo-400 hover:bg-white/5'
                }`}
                title={isListening ? "Stop Voice Input" : "Voice Input (Speech to Text)"}
              >
                {isListening ? (
                  <MicOff className="w-4 h-4 sm:w-5 h-5" />
                ) : (
                  <Mic className="w-4 h-4 sm:w-5 h-5" />
                )}
              </motion.button>
              
              {error ? (
                <p className="text-red-400/80 text-[10px] sm:text-[11px] font-semibold tracking-wide truncate max-w-[100px] sm:max-w-xs">
                  {error}
                </p>
              ) : (
                <div className="flex items-center space-x-1.5 opacity-35">
                  <div className="w-1.5 h-1.5 rounded-full bg-indigo-500" />
                  <span className="text-[10px] font-mono font-bold text-zinc-500 uppercase tracking-widest">Active</span>
                </div>
              )}
            </div>

            <div className="flex items-center space-x-1 sm:space-x-3">
              <span className="text-[10px] text-zinc-700 font-bold font-mono hidden md:inline-block tracking-tighter">
                CTRL + ENTER
              </span>
              <button
                onClick={handleSubmit}
                disabled={isLoading || (!input.trim() && !selectedImage)}
                className={`flex items-center justify-center transition-[background-color,color,box-shadow,border-color] duration-150 ease-out font-bold tracking-widest ${
                  isLoading || (!input.trim() && !selectedImage)
                  ? 'bg-zinc-800/30 text-zinc-600'
                  : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-600/20'
                } w-8.5 h-8.5 rounded-full sm:w-auto sm:h-auto sm:px-5 sm:py-2 sm:rounded-xl text-[10px] sm:text-[11px]`}
                title="Solve Problem"
              >
                {isLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline-block ml-1.5">SOLVE</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>


      {pendingImage && (
        <CropModal
          image={pendingImage}
          onCropComplete={handleCropComplete}
          onCancel={handleCropCancel}
        />
      )}
    </div>
  );
}
