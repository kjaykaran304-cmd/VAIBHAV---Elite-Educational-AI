/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect, useRef } from 'react';
import { Vidwan } from './components/Vidwan';
import { Sarthii } from './components/Sarthii';
import { CoPilot } from './components/CoPilot';
import { EfficiencyTracker } from './components/EfficiencyTracker';
import { HistoryPanel } from './components/HistoryPanel';
import { HomeScreen } from './components/HomeScreen';
import { Terminal, BrainCircuit, History, Sun, Moon, Maximize2, Minimize2, Headphones } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { HistoryItem, ExamType } from './types';

export default function App() {
  const [activeTab, setActiveTab] = useState<'vidwan' | 'sarthii' | 'copilot'>('vidwan');
  const [minutesSaved, setMinutesSaved] = useState(0);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [loadedItem, setLoadedItem] = useState<HistoryItem | null>(null);
  const [selectedExam, setSelectedExam] = useState<ExamType | null>(null);
  const [isCoPilotFloated, setIsCoPilotFloated] = useState(false);
  const [theme, setTheme] = useState<'deep-space' | 'light-academic'>(() => {
    return (localStorage.getItem('vaibhav-theme') as 'deep-space' | 'light-academic') || 'deep-space';
  });
  const [viewMode, setViewMode] = useState<'web' | 'android'>(() => {
    return (localStorage.getItem('vaibhav-viewmode') as 'web' | 'android') || 'android';
  });
  const [currentTime, setCurrentTime] = useState('09:41');
  const [isImmersive, setIsImmersive] = useState(false);
  const [focusDuration, setFocusDuration] = useState(0);
  const [focusAudioActive, setFocusAudioActive] = useState(false);
  
  const [isMobile, setIsMobile] = useState(false);
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 640 || 'ontouchstart' in window || navigator.maxTouchPoints > 0);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  const isMobileLayout = viewMode === 'android' || isMobile;

  useEffect(() => {
    if (isMobileLayout) {
      if (isCoPilotFloated) {
        setIsCoPilotFloated(false);
      }
      if (activeTab === 'copilot') {
        setActiveTab('vidwan');
      }
    }
  }, [viewMode, isMobile, activeTab, isCoPilotFloated]);
  
  const oscRef = useRef<OscillatorNode | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);

  // Background binaural hum/soundtrack toggle
  const toggleFocusAudio = () => {
    try {
      if (focusAudioActive) {
        if (oscRef.current) {
          try { oscRef.current.stop(); } catch (e) {}
          oscRef.current.disconnect();
          oscRef.current = null;
        }
        if (gainRef.current) {
          gainRef.current = null;
        }
        setFocusAudioActive(false);
      } else {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContextClass) return;

        const ctx = new AudioContextClass();
        audioCtxRef.current = ctx;

        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        // 95Hz and triangle sound generates an ultra-relaxing, highly scientific low alpha wave binaural rhythm
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(95, ctx.currentTime);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(110, ctx.currentTime);

        gain.gain.setValueAtTime(0.08, ctx.currentTime); // very safe, subtle background focus hum

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start();

        oscRef.current = osc;
        gainRef.current = gain;
        setFocusAudioActive(true);
      }
    } catch (err) {
      console.error("Failed to play focus binaural beats:", err);
    }
  };

  // Safe release of AudioContext when exiting Focus Mode or on unmount
  const stopFocusAudio = () => {
    if (oscRef.current) {
      try { oscRef.current.stop(); } catch (e) {}
      oscRef.current.disconnect();
      oscRef.current = null;
    }
    if (gainRef.current) {
      gainRef.current = null;
    }
    setFocusAudioActive(false);
  };

  // Focus duration count & cleanup on immersive toggle
  useEffect(() => {
    let focusTimer: NodeJS.Timeout | null = null;
    if (isImmersive) {
      setFocusDuration(0);
      focusTimer = setInterval(() => {
        setFocusDuration((prev) => prev + 1);
      }, 1000);
    } else {
      setFocusDuration(0);
      stopFocusAudio();
    }
    return () => {
      if (focusTimer) clearInterval(focusTimer);
      stopFocusAudio();
    };
  }, [isImmersive]);

  // Global Escape Key Listener to leave focus mode easily
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isImmersive) {
        setIsImmersive(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isImmersive]);

  const formatFocusTime = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const secs = (totalSeconds % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  };

  useEffect(() => {
    if (theme === 'light-academic') {
      document.body.classList.add('light-academic');
    } else {
      document.body.classList.remove('light-academic');
    }
    localStorage.setItem('vaibhav-theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('vaibhav-viewmode', viewMode);
  }, [viewMode]);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const hours = now.getHours().toString().padStart(2, '0');
      const minutes = now.getMinutes().toString().padStart(2, '0');
      setCurrentTime(`${hours}:${minutes}`);
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  const handleTimeSaved = (mins: number) => {
    setMinutesSaved((prev) => prev + mins);
  };

  const handleSaveHistory = (type: 'vidwan' | 'sarthii' | 'copilot', query: string, response: string) => {
    const newItem: HistoryItem = {
      id: Date.now().toString(),
      type,
      query,
      response,
      timestamp: Date.now(),
    };
    setHistory((prev) => [newItem, ...prev]);
  };

  const handleSelectHistory = (item: HistoryItem) => {
    if (isMobileLayout && item.type === 'copilot') {
      setActiveTab('vidwan');
      setLoadedItem({ ...item, type: 'vidwan' as const });
    } else {
      setActiveTab(item.type);
      setLoadedItem(item);
    }
    setIsHistoryOpen(false);
  };

  // Virtual Android OS Buttons Handlers
  const handleAndroidBack = () => {
    if (isHistoryOpen) {
      setIsHistoryOpen(false);
    } else if (isImmersive) {
      setIsImmersive(false);
    } else if (selectedExam !== null) {
      setSelectedExam(null);
    }
  };

  const handleAndroidHome = () => {
    setSelectedExam(null);
    setIsHistoryOpen(false);
    setIsImmersive(false);
  };

  const handleAndroidOverview = () => {
    setIsHistoryOpen((prev) => !prev);
  };

  const renderAppContent = () => {
    return (
      <AnimatePresence mode="wait">
        {!selectedExam ? (
          <motion.div 
            key="home-screen" 
            exit={{ opacity: 0, scale: 0.99 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            className="h-full overflow-y-auto"
          >
            <HomeScreen onSelect={setSelectedExam} />
          </motion.div>
        ) : (
          <motion.div 
            key="app-content"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            className="h-full bg-transparent text-zinc-100 flex flex-col font-sans selection:bg-indigo-500/30 overflow-hidden relative"
          >
            {/* Decorative background glow */}
            <div className="fixed top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-600/10 rounded-full blur-[120px] pointer-events-none -z-10 transform-gpu" />
            <div className="fixed bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-emerald-600/10 rounded-full blur-[120px] pointer-events-none -z-10 transform-gpu" />

            {/* Ambient slow breath backgrounds for Focus Mode, lowering screen strain */}
            {isImmersive && (
              <motion.div
                animate={{
                  opacity: [0.15, 0.35, 0.15],
                }}
                transition={{
                  duration: 6,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="fixed inset-0 pointer-events-none -z-20 bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.06)_0%,transparent_70%)] transform-gpu"
              />
            )}

            {/* Minimalist Escape / Exit button in the left corner during Focus Mode */}
            <AnimatePresence>
              {isImmersive && (
                <motion.div
                  initial={{ x: -20, opacity: 0 }}
                  animate={{ x: 0, opacity: 0.35 }}
                  whileHover={{ opacity: 1 }}
                  exit={{ x: -20, opacity: 0 }}
                  transition={{ type: "spring", damping: 22, stiffness: 180 }}
                  className="fixed top-4 left-4 z-40"
                >
                  <motion.button
                    whileHover={{ scale: 1.08 }}
                    whileTap={{ scale: 0.92 }}
                    onClick={() => setIsImmersive(false)}
                    className={`flex items-center justify-center backdrop-blur-md border w-8 h-8 rounded-full transition-all duration-200 shadow-sm ${
                      theme === 'light-academic'
                        ? 'bg-zinc-100/80 border-zinc-300/80 text-zinc-650 hover:text-zinc-900 hover:bg-zinc-200/95 hover:border-indigo-500/40'
                        : 'bg-zinc-950/70 border-white/10 text-zinc-400 hover:text-white hover:bg-zinc-900/80 hover:border-indigo-500/30 shadow-[0_4px_20px_rgba(0,0,0,0.5)]'
                    }`}
                    title="Exit Focus Mode (Esc)"
                  >
                    <Minimize2 className="w-4 h-4" />
                  </motion.button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Header */}
            {!isImmersive && (
              <header className="flex flex-col sm:flex-row items-center justify-between px-4 sm:px-10 py-1.5 sm:py-2.5 border-b border-white/5 bg-zinc-950/40 backdrop-blur-2xl z-10 shrink-0 gap-2 sm:gap-0">
              <div className="flex items-center space-x-4 w-full sm:w-auto justify-between sm:justify-start">
                <div className="flex items-center space-x-3 sm:space-x-4 px-1 sm:px-2">
                  <motion.div 
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: "spring", damping: 15, stiffness: 200 }}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="w-8 h-8 sm:w-9 sm:h-9 bg-gradient-to-br from-indigo-500 to-indigo-700 rounded-[0.7rem] sm:rounded-lg flex items-center justify-center shadow-[0_0_20px_rgba(79,70,229,0.3)] border border-white/10"
                  >
                    <Terminal className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-white" />
                  </motion.div>
                  <motion.div
                    initial={{ opacity: 0, x: -5 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.2 }}
                  >
                    <h1 className="font-bold text-xl sm:text-2xl tracking-tight leading-none text-white h-[22.9965px]">
                      VAIBHAV
                    </h1>
                    <span className="text-[9px] sm:text-[10px] font-mono text-zinc-500 uppercase tracking-[0.2em] font-semibold mt-0.5 block">Elite AI Engine v1.0</span>
                  </motion.div>
                </div>
                
                <div className="flex items-center space-x-2 sm:hidden">
                  <button
                    onClick={() => setTheme((prev) => prev === 'deep-space' ? 'light-academic' : 'deep-space')}
                    className="p-1.5 bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-zinc-100 rounded-lg transition-colors duration-150 border border-white/5"
                    title={theme === 'deep-space' ? "Switch to Light Academic Mode" : "Switch to Deep Space Mode"}
                  >
                    {theme === 'deep-space' ? (
                      <Sun className="w-4 h-4 text-amber-500" />
                    ) : (
                      <Moon className="w-4 h-4 text-indigo-400" />
                    )}
                  </button>
                  <button
                    onClick={() => setIsHistoryOpen(true)}
                    className="p-1.5 bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-zinc-100 rounded-lg transition-colors duration-150 border border-white/5"
                    title="View History"
                  >
                    <History className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setIsImmersive(true)}
                    className="p-1.5 bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-zinc-100 rounded-lg transition-colors duration-150 border border-white/5"
                    title="Enter Immersive Study"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              
              <div className="flex items-center space-x-3 sm:space-x-4 w-full sm:w-auto justify-between sm:justify-end px-1 sm:px-2">
                <div className="relative flex-1 sm:flex-none">
                  <select
                    value={selectedExam || "JEE"}
                    onChange={(e) => setSelectedExam(e.target.value as ExamType)}
                    className="w-full sm:w-auto appearance-none bg-white/5 border border-white/10 hover:border-indigo-500/30 text-zinc-200 text-xs sm:text-sm font-medium rounded-lg px-3 py-1.5 pr-8 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-[border-color,box-shadow,background-color] duration-150 cursor-pointer outline-none shadow-lg opacity-90 hover:opacity-100"
                  >
                    <option value="JEE" className="bg-zinc-900">JEE</option>
                    <option value="NEET" className="bg-zinc-900">NEET</option>
                    <option value="NDA" className="bg-zinc-900">NDA</option>
                    <option value="CA" className="bg-zinc-900">CA</option>
                    <option value="UPSC" className="bg-zinc-900">UPSC</option>
                    <option value="Other" className="bg-zinc-900">Other</option>
                  </select>
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-500">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
                  </div>
                </div>
                <EfficiencyTracker minutesSaved={minutesSaved} />
                <button
                  onClick={() => setTheme((prev) => prev === 'deep-space' ? 'light-academic' : 'deep-space')}
                  className="hidden sm:flex p-2.5 bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-zinc-100 rounded-xl transition-colors duration-150 border border-white/5"
                  title={theme === 'deep-space' ? "Switch to Light Academic Mode" : "Switch to Deep Space Mode"}
                >
                  {theme === 'deep-space' ? (
                    <Sun className="w-5 h-5 text-amber-500" />
                  ) : (
                    <Moon className="w-5 h-5 text-indigo-400" />
                  )}
                </button>
                <button
                  onClick={() => setIsHistoryOpen(true)}
                  className="hidden sm:flex p-2.5 bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-zinc-100 rounded-xl transition-colors duration-150 border border-white/5 group"
                  title="View History"
                >
                  <History className="w-5 h-5 group-hover:rotate-12 transition-transform" />
                </button>
                <button
                  onClick={() => setIsImmersive(true)}
                  className="hidden sm:flex p-2.5 bg-white/5 hover:bg-white/10 text-zinc-400 hover:text-zinc-100 rounded-xl transition-colors duration-150 border border-white/5 group"
                  title="Enter Immersive Study"
                >
                  <Maximize2 className="w-5 h-5 group-hover:scale-110 transition-transform" />
                </button>
              </div>
            </header>
            )}

            {/* Main Content */}
            <main className={`flex-1 flex flex-col w-full mx-auto px-4 sm:px-6 py-2 sm:py-3 lg:py-4 min-h-0 transition-all duration-500 ${isImmersive ? 'max-w-6xl pt-12 sm:pt-14' : 'max-w-5xl'}`}>
              
              {/* Navigation */}
              {!isImmersive && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.2 }}
                  className="flex flex-row items-center justify-between gap-2 sm:gap-3 mb-2 sm:mb-2.5 shrink-0"
                >
                  <div className="flex space-x-1 p-1 rounded-lg sm:rounded-xl border border-white/5 bg-zinc-900/50 backdrop-blur-md w-full sm:w-fit shadow-2xl">
                    <button
                      onClick={() => setActiveTab('vidwan')}
                      className={`relative flex-1 sm:flex-none flex items-center justify-center space-x-2 px-3 sm:px-8 py-1.5 rounded-lg sm:rounded-xl text-[11px] sm:text-sm font-bold tracking-[0.1em] transition-colors duration-200 outline-none select-none ${
                        activeTab === 'vidwan' 
                          ? 'text-white' 
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      {activeTab === 'vidwan' && (
                        <motion.div
                          layoutId="activeTabPill"
                          className="absolute inset-0 bg-indigo-650 rounded-lg sm:rounded-xl shadow-[0_0_20px_rgba(79,70,229,0.3)] border border-white/10"
                          transition={{ type: "spring", stiffness: 380, damping: 30 }}
                        />
                      )}
                      <Terminal className="w-3.5 h-3.5 sm:w-4 sm:h-4 relative z-10" />
                      <span className="relative z-10">VIDWAN</span>
                    </button>
                    <button
                      onClick={() => setActiveTab('sarthii')}
                      className={`relative flex-1 sm:flex-none flex items-center justify-center space-x-2 px-3 sm:px-8 py-1.5 rounded-lg sm:rounded-xl text-[11px] sm:text-sm font-bold tracking-[0.1em] transition-colors duration-200 outline-none select-none ${
                        activeTab === 'sarthii' 
                          ? 'text-white' 
                          : 'text-zinc-500 hover:text-zinc-300'
                      }`}
                    >
                      {activeTab === 'sarthii' && (
                        <motion.div
                          layoutId="activeTabPill"
                          className="absolute inset-0 bg-emerald-650 rounded-lg sm:rounded-xl shadow-[0_0_20px_rgba(5,150,105,0.3)] border border-white/10"
                          transition={{ type: "spring", stiffness: 380, damping: 30 }}
                        />
                      )}
                      <BrainCircuit className="w-3.5 h-3.5 sm:w-4 sm:h-4 relative z-10" />
                      <span className="relative z-10">SARTHII</span>
                    </button>
                    {!isMobileLayout && (
                      <button
                        onClick={() => setActiveTab('copilot')}
                        className={`relative flex-1 sm:flex-none flex items-center justify-center space-x-2 px-3 sm:px-8 py-1.5 rounded-lg sm:rounded-xl text-[11px] sm:text-sm font-bold tracking-[0.1em] transition-colors duration-200 outline-none select-none ${
                          activeTab === 'copilot' 
                            ? 'text-white' 
                            : 'text-zinc-500 hover:text-zinc-300'
                        }`}
                      >
                        {activeTab === 'copilot' && (
                          <motion.div
                            layoutId="activeTabPill"
                            className="absolute inset-0 bg-indigo-700 rounded-lg sm:rounded-xl shadow-[0_0_20px_rgba(79,70,229,0.3)] border border-white/10"
                            transition={{ type: "spring", stiffness: 380, damping: 30 }}
                          />
                        )}
                        <Headphones className="w-3.5 h-3.5 sm:w-4 sm:h-4 relative z-10" />
                        <span className="relative z-10">CO-PILOT</span>
                      </button>
                    )}
                  </div>
                </motion.div>
              )}

              {/* Tab Content */}
              <div className="flex-1 relative min-h-0">
                <AnimatePresence mode="wait">
                  {activeTab === 'vidwan' ? (
                    <motion.div
                      key="vidwan"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.15, ease: "easeOut" }}
                      className="absolute inset-0"
                    >
                      <Vidwan 
                        onTimeSaved={handleTimeSaved} 
                        onSaveHistory={(q, r) => handleSaveHistory('vidwan', q, r)}
                        loadedItem={loadedItem}
                        selectedExam={selectedExam || "Other"}
                      />
                    </motion.div>
                  ) : activeTab === 'sarthii' ? (
                    <motion.div
                      key="sarthii"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.15, ease: "easeOut" }}
                      className="absolute inset-0"
                    >
                      <Sarthii 
                        onTimeSaved={handleTimeSaved}
                        onSaveHistory={(q, r) => handleSaveHistory('sarthii', q, r)}
                        loadedItem={loadedItem}
                        selectedExam={selectedExam || "Other"}
                      />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="copilot"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.15, ease: "easeOut" }}
                      className="absolute inset-0"
                    >
                      {isCoPilotFloated ? (
                        <div className="flex flex-col items-center justify-center h-full text-center p-6 space-y-4">
                          <div className="relative">
                            <span className="flex h-3 w-3 absolute -top-1 -right-1">
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                              <span className="relative inline-flex rounded-full h-3 w-3 bg-indigo-500"></span>
                            </span>
                            <Headphones className="w-14 h-14 text-indigo-400 border-white/5 border p-2.5 bg-zinc-950/80 rounded-2xl shadow-xl" />
                          </div>
                          <div>
                            <h3 className="text-sm font-bold tracking-wider text-zinc-200 uppercase font-mono">Co-Pilot Operating in Float Mode</h3>
                            <p className="text-xs text-zinc-500 max-w-xs leading-relaxed mt-1">
                              The live academic assistant has popped out to a floating window. It listens to your voice or the lecturer's stream in Hindi/English as you browse.
                            </p>
                          </div>
                          <button 
                            onClick={() => setIsCoPilotFloated(false)}
                            className="px-5 py-2 text-xs font-mono font-bold uppercase tracking-wider bg-indigo-650 hover:bg-indigo-600 rounded-xl text-white border border-white/10 shadow-lg shadow-indigo-600/10 transition-all cursor-pointer"
                          >
                            Re-dock to Main View
                          </button>
                        </div>
                      ) : (
                        <CoPilot 
                          onTimeSaved={handleTimeSaved}
                          onSaveHistory={(q, r) => handleSaveHistory('copilot', q, r)}
                          loadedItem={loadedItem}
                          selectedExam={selectedExam || "Other"}
                          isFloated={false}
                          onToggleFloat={() => setIsCoPilotFloated(true)}
                          theme={theme}
                        />
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </main>

            {/* Global Draggable/Floating CoPilot Window overlaying Sarthii/Vidwan pages */}
            <AnimatePresence>
              {isCoPilotFloated && selectedExam && !isMobileLayout && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 20 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 20 }}
                  className="absolute bottom-14 left-2 right-2 sm:left-auto sm:right-4 w-auto sm:w-[360px] max-h-[70vh] sm:max-h-[480px] z-50 pointer-events-auto"
                >
                  <CoPilot 
                    onTimeSaved={handleTimeSaved}
                    onSaveHistory={(q, r) => handleSaveHistory('copilot', q, r)}
                    loadedItem={loadedItem}
                    selectedExam={selectedExam || "Other"}
                    isFloated={true}
                    onToggleFloat={() => setIsCoPilotFloated(false)}
                    theme={theme}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <HistoryPanel
              isOpen={isHistoryOpen}
              onClose={() => setIsHistoryOpen(false)}
              history={history}
              onSelect={handleSelectHistory}
            />
          </motion.div>
        )}
      </AnimatePresence>
    );
  };

  return (
    <div className={`min-h-screen w-screen bg-zinc-950 text-zinc-100 flex flex-col font-sans select-none overflow-x-hidden ${viewMode === 'android' ? 'items-center justify-center' : ''}`}>
      {/* Premium Layout Mode Toggler (Desktop Only) */}
      <div className="hidden sm:flex fixed top-4 right-1/2 translate-x-1/2 bg-zinc-900/90 backdrop-blur-md p-1 rounded-full border border-white/10 shadow-[0_8px_32px_rgba(0,0,0,0.5)] z-[60] scale-95 hover:scale-100 transition-transform">
        <button
          onClick={() => setViewMode('android')}
          className={`px-4 py-1.5 rounded-full text-[10px] font-bold tracking-wider font-mono uppercase transition-all flex items-center space-x-1.5 ${
            viewMode === 'android' 
              ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-605/30' 
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/5'
          }`}
        >
          <span>📱 Android View</span>
        </button>
        <button
          onClick={() => setViewMode('web')}
          className={`px-4 py-1.5 rounded-full text-[10px] font-bold tracking-wider font-mono uppercase transition-all flex items-center space-x-1.5 ${
            viewMode === 'web' 
              ? 'bg-gradient-to-r from-indigo-600 to-indigo-700 text-white shadow-lg shadow-indigo-605/30' 
              : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/5'
          }`}
        >
          <span>🌐 Web View</span>
        </button>
      </div>

      {viewMode === 'android' ? (
        /* Android App Inside the Window Mockup - Beautifully responsive, behaves as pure fluid height on real mobile */
        <div className="relative w-full max-w-full sm:max-w-[395px] h-screen sm:h-[825px] sm:max-h-[95vh] rounded-none sm:rounded-[3.25rem] bg-zinc-950 p-0 sm:p-[1.5px] border-0 sm:border-[12px] border-zinc-900 shadow-none sm:shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9),0_0_50px_rgba(79,70,229,0.15)] flex flex-col overflow-hidden sm:my-8 scale-100 origin-center transition-all">
          {/* Physical Side Buttons on desktop */}
          <div className="hidden sm:block absolute top-[180px] -right-[15px] w-1.5 h-12 bg-zinc-850 rounded-l-md border border-r-0 border-white/5 shadow-md z-1" />
          <div className="hidden sm:block absolute top-[250px] -right-[15px] w-1.5 h-16 bg-zinc-850 rounded-l-md border border-r-0 border-white/5 shadow-md z-1" />

          {/* Top Notch / Punch Hole Camera */}
          <div className="hidden sm:flex absolute top-3 left-1/2 -translate-x-1/2 w-4.5 h-4.5 rounded-full bg-black/95 border border-white/10 z-50 items-center justify-center shadow-inner">
            <div className="w-1.5 h-1.5 rounded-full bg-indigo-900/50" />
          </div>

          {/* Custom Android Status Bar */}
          <div className="hidden sm:flex h-8 shrink-0 bg-black/40 backdrop-blur-md border-b border-white/5 items-center justify-between px-6 select-none z-40 text-zinc-400 font-sans">
            <div className="flex items-center space-x-1.5">
              <span className="text-[11px] font-mono font-bold tracking-tight text-zinc-300">{currentTime}</span>
              {/* Graduation Cap Android System Notification Icon */}
              <svg className="w-3.5 h-3.5 text-indigo-400" fill="currentColor" viewBox="0 0 24 24"><path d="M12 3L1 9l11 6 9-4.91V17h2V9L12 3z"/></svg>
            </div>
            <div className="flex items-center space-x-2.5">
              <span className="text-[9px] font-mono font-bold tracking-widest text-emerald-400/95 leading-none">5G</span>
              {/* Network icon */}
              <svg className="w-3.5 h-3.5 text-zinc-400" fill="currentColor" viewBox="0 0 24 24"><path d="M12 3c-1.2 0-2.4.2-3.6.7L12 12l3.6-8.3c-1.2-.5-2.4-.7-3.6-.7z"/></svg>
              <div className="flex items-center space-x-0.5">
                <div className="w-5.5 h-3 rounded-[3px] border border-emerald-500/50 p-0.5 flex items-center bg-zinc-950">
                  <div className="h-full w-full bg-emerald-500 rounded-[1px]" />
                </div>
                <div className="w-0.5 h-1.5 bg-emerald-500/50 rounded-r-sm" />
              </div>
            </div>
          </div>

          {/* App Viewport inside Android Screen */}
          <div className="flex-1 relative overflow-hidden bg-zinc-950 flex flex-col min-h-0">
            {renderAppContent()}
          </div>

          {/* Bottom Virtual Bar for Android OS Keys */}
          <div className="hidden sm:flex h-11 shrink-0 bg-black/40 relative items-center justify-between px-16 border-t border-white/5 select-none z-40 text-zinc-500">
            <button 
              onClick={handleAndroidBack}
              className="p-2 hover:text-zinc-300 transition-colors duration-150 active:scale-90"
              title="Back"
            >
              <svg className="w-4 h-4 transform -rotate-90 fill-current" viewBox="0 0 24 24"><path d="M14 6l-6 6 6 6z"/></svg>
            </button>
            <button 
              onClick={handleAndroidHome}
              className="p-2 hover:text-zinc-300 transition-colors duration-150 active:scale-90"
              title="Home"
            >
              <div className="w-3.5 h-3.5 rounded-full border-2 border-current hover:border-zinc-300" />
            </button>
            <button 
              onClick={handleAndroidOverview}
              className="p-2 hover:text-zinc-300 transition-colors duration-150 active:scale-90"
              title="Overview Tasks"
            >
              <div className="w-3.5 h-3.5 border-2 border-current rounded-sm hover:border-zinc-300" />
            </button>
          </div>
        </div>
      ) : (
        /* Full Edge-to-Edge Web Layout */
        <div className="w-full h-screen">
          {renderAppContent()}
        </div>
      )}
    </div>
  );
}
