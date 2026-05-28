import { X, Terminal, BrainCircuit, Copy, Check, MessageSquare, Quote } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { HistoryItem } from '../types';
import { useState } from 'react';

interface HistoryPanelProps {
  isOpen: boolean;
  onClose: () => void;
  history: HistoryItem[];
  onSelect: (item: HistoryItem) => void;
}

export function HistoryPanel({ isOpen, onClose, history, onSelect }: HistoryPanelProps) {
  const [copyStatus, setCopyStatus] = useState<{ id: string; type: 'query' | 'response' } | null>(null);

  const handleCopy = (id: string, text: string, type: 'query' | 'response') => {
    navigator.clipboard.writeText(text);
    setCopyStatus({ id, type });
    setTimeout(() => setCopyStatus(null), 2000);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/40 backdrop-blur-md z-40"
          />
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 26, stiffness: 320 }}
            className="fixed top-0 right-0 h-full w-full max-w-md bg-zinc-950/80 backdrop-blur-2xl border-l border-white/10 shadow-2xl z-50 flex flex-col"
          >
            <div className="flex items-center justify-between p-6 border-b border-white/5">
              <h2 className="text-2xl font-bold text-zinc-100 tracking-tight">Search History</h2>
              <button
                onClick={onClose}
                className="p-2 text-zinc-500 hover:text-zinc-300 hover:bg-zinc-900 rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {history.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-zinc-600 space-y-3">
                  <span className="font-mono text-sm uppercase tracking-widest">[ NO HISTORY ]</span>
                </div>
              ) : (
                history.map((item) => (
                  <div
                    key={item.id}
                    className="group relative"
                  >
                    <button
                      onClick={() => onSelect(item)}
                      className="w-full text-left p-4 pb-14 rounded-2xl bg-white/5 border border-white/5 hover:bg-white/10 hover:border-white/10 transition-all backdrop-blur-sm shadow-xl"
                    >
                      <div className="flex items-center space-x-2 mb-3">
                        {item.type === 'vidwan' ? (
                          <Terminal className="w-4 h-4 text-indigo-400" />
                        ) : item.type === 'sarthii' ? (
                          <BrainCircuit className="w-4 h-4 text-emerald-400" />
                        ) : (
                          <MessageSquare className="w-4 h-4 text-indigo-400" />
                        )}
                        <span className="text-base font-mono text-zinc-500 uppercase tracking-wider font-bold">
                          {item.type === 'vidwan' ? 'Vidwan' : item.type === 'sarthii' ? 'Sarthii' : 'CoPilot'}
                        </span>
                        <span className="text-sm text-zinc-600 ml-auto font-medium">
                          {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-lg text-zinc-300 line-clamp-3 leading-relaxed">
                        {item.query}
                      </p>
                    </button>

                    <div className="absolute bottom-4 left-4 right-4 flex items-center space-x-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopy(item.id, item.query, 'query');
                        }}
                        className="flex-1 flex items-center justify-center space-x-2 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 transition-all text-zinc-400 hover:text-zinc-100"
                        title="Copy Query"
                      >
                        {copyStatus?.id === item.id && copyStatus?.type === 'query' ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-400" />
                            <span className="text-[10px] font-bold uppercase tracking-widest">Query Copied</span>
                          </>
                        ) : (
                          <>
                            <Quote className="w-4 h-4 opacity-50" />
                            <span className="text-[10px] font-bold uppercase tracking-widest">Copy Query</span>
                          </>
                        )}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCopy(item.id, item.response, 'response');
                        }}
                        className="flex-1 flex items-center justify-center space-x-2 py-2 px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 transition-all text-zinc-400 hover:text-zinc-100"
                        title="Copy Response"
                      >
                        {copyStatus?.id === item.id && copyStatus?.type === 'response' ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-400" />
                            <span className="text-[10px] font-bold uppercase tracking-widest">Response Copied</span>
                          </>
                        ) : (
                          <>
                            <MessageSquare className="w-4 h-4 opacity-50" />
                            <span className="text-[10px] font-bold uppercase tracking-widest">Copy Result</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
