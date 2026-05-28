import { Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export function EfficiencyTracker({ minutesSaved }: { minutesSaved: number }) {
  return (
    <div className="flex items-center space-x-1.5 bg-white/5 backdrop-blur-md border border-white/10 px-2 sm:px-4 py-1.5 sm:py-2 rounded-full shadow-lg">
      <Clock className="w-5 h-5 text-indigo-400" />
      <div className="flex items-baseline space-x-1.5 overflow-hidden">
        <AnimatePresence mode="popLayout">
          <motion.span
            key={minutesSaved}
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            className="font-mono text-lg font-bold text-indigo-400"
          >
            {minutesSaved}
          </motion.span>
        </AnimatePresence>
        <span className="hidden sm:inline text-xs text-zinc-400 uppercase tracking-widest font-bold">min saved</span>
      </div>
    </div>
  );
}
