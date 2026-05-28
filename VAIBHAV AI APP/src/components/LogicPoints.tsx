import { memo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import remarkGfm from 'remark-gfm';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';

const CHEMICAL_ELEMENTS = new Set([
  'H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne',
  'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar', 'K', 'Ca',
  'Sc', 'Ti', 'V', 'Cr', 'Mn', 'Fe', 'Co', 'Ni', 'Cu', 'Zn',
  'Ga', 'Ge', 'As', 'Se', 'Br', 'Kr', 'Rb', 'Sr', 'Y', 'Zr',
  'Nb', 'Mo', 'Tc', 'Ru', 'Rh', 'Pd', 'Ag', 'Cd', 'In', 'Sn',
  'Sb', 'Te', 'I', 'Xe', 'Cs', 'Ba', 'La', 'Ce', 'Pr', 'Nd',
  'Pm', 'Sm', 'Eu', 'Gd', 'Tb', 'Dy', 'Ho', 'Er', 'Tm', 'Yb',
  'Lu', 'Hf', 'Ta', 'W', 'Re', 'Os', 'Ir', 'Pt', 'Au', 'Hg',
  'Tl', 'Pb', 'Bi', 'Po', 'At', 'Rn', 'Fr', 'Ra', 'Ac', 'Th',
  'Pa', 'U'
]);

const SAFE_CHEM_SINGLE_LETTERS = new Set(['H', 'C', 'N', 'O']);

function getSingleElement(str: string): string | null {
  const match = str.match(/([A-Z][a-z]?)/);
  return match ? match[1] : null;
}

function countUniqueElements(str: string): number {
  const elements = new Set<string>();
  let i = 0;
  while (i < str.length) {
    const match = str.slice(i).match(/^([A-Z][a-z]?)/);
    if (match) {
      const sym = match[1];
      if (CHEMICAL_ELEMENTS.has(sym)) {
        elements.add(sym);
      }
      i += sym.length;
    } else {
      i++;
    }
  }
  return elements.size;
}

function isChemicalFormula(str: string): boolean {
  if (!str) return false;
  
  let i = 0;
  let hasElement = false;
  
  while (i < str.length) {
    const char = str[i];
    
    // Check brackets and charge symbols
    if (['(', ')', '[', ']', '+', '-'].includes(char)) {
      i++;
      continue;
    }
    
    // Check numbers
    if (/\d/.test(char)) {
      i++;
      continue;
    }
    
    // Check subscript
    if (char === '_') {
      i++;
      if (str[i] === '{') {
        const closeIdx = str.indexOf('}', i);
        if (closeIdx !== -1) {
          i = closeIdx + 1;
        } else {
          i++;
        }
      } else {
        i++;
      }
      continue;
    }
    
    // Check superscript
    if (char === '^') {
      i++;
      if (str[i] === '{') {
        const closeIdx = str.indexOf('}', i);
        if (closeIdx !== -1) {
          i = closeIdx + 1;
        } else {
          i++;
        }
      } else {
        i++;
      }
      continue;
    }
    
    // Check element symbol: capital letter followed optionally by lowercase letter
    const elementMatch = str.slice(i).match(/^([A-Z][a-z]?)/);
    if (elementMatch) {
      const matchStr = elementMatch[1];
      if (CHEMICAL_ELEMENTS.has(matchStr)) {
        hasElement = true;
        i += matchStr.length;
        continue;
      }
    }
    
    return false;
  }
  
  if (!hasElement) return false;

  const numElements = countUniqueElements(str);
  if (numElements === 1) {
    const elem = getSingleElement(str);
    if (elem && elem.length === 1 && !SAFE_CHEM_SINGLE_LETTERS.has(elem)) {
      const hasChemicalScript = /(_[2348]|\^|\{)/.test(str);
      if (!hasChemicalScript) {
        return false;
      }
    }
  }

  return true;
}

function processInnerMath(inner: string): string {
  return inner.replace(/[A-Z][A-Za-z0-9_^{}()\[\]+-]*/g, (word) => {
    const coefMatch = word.match(/^(\d+)(.*)$/);
    const coef = coefMatch ? coefMatch[1] : '';
    const rest = coefMatch ? coefMatch[2] : word;

    if (isChemicalFormula(rest)) {
      if (rest.startsWith('\\mathrm') || rest.includes('\\mathrm')) {
        return word;
      }
      return coef + `\\mathrm{${rest}}`;
    }
    return word;
  });
}

function preprocessMarkdown(content: string): string {
  if (!content) return content;

  // 1. Protect code blocks first
  const codePlaceholders: string[] = [];
  let temp = content.replace(/(```[\s\S]*?```|`[^`\n]+`)/g, (match) => {
    codePlaceholders.push(match);
    return `ABCCODEPLACEHOLDERXYZ${codePlaceholders.length - 1}ABCCODEPLACEHOLDERXYZ`;
  });

  // 2. Protect existing math blocks
  const mathPlaceholders: string[] = [];
  // Double dollars
  temp = temp.replace(/\$\$([\s\S]*?)\$\$/g, (match, inner) => {
    mathPlaceholders.push(`$$${inner}$$`);
    return `ABCMATHPLACEHOLDERXYZ${mathPlaceholders.length - 1}ABCMATHPLACEHOLDERXYZ`;
  });
  // Single dollars
  temp = temp.replace(/\$([^\$\n]+)\$/g, (match, inner) => {
    mathPlaceholders.push(`$${inner}$`);
    return `ABCMATHPLACEHOLDERXYZ${mathPlaceholders.length - 1}ABCMATHPLACEHOLDERXYZ`;
  });

  // 3. Scan remaining plain text for standard sub/superscripts e.g. H_2O, x^2, e^{i\pi}
  const scriptBlockRegex = /\b[A-Za-z0-9_^{}()\[\]+-]*(?:_(\d|[A-Za-z]\b|\{[^}]+\})|\^(\d|[A-Za-z+-]\b|\{[^}]+\}))[A-Za-z0-9_^{}()\[\]+-]*/g;
  temp = temp.replace(scriptBlockRegex, (match) => {
    mathPlaceholders.push(`$${match}$`);
    return `ABCMATHPLACEHOLDERXYZ${mathPlaceholders.length - 1}ABCMATHPLACEHOLDERXYZ`;
  });

  // 4. Escape remaining raw underscores, carets, and dollar signs to prevent leakage or markdown corruption
  temp = temp.replace(/_/g, '\\_');
  temp = temp.replace(/\^/g, '\\^');
  temp = temp.replace(/\$/g, '\\$');

  // 5. Format all math blocks now
  const formattedMathPlaceholders = mathPlaceholders.map((block) => {
    if (block.startsWith('$$') && block.endsWith('$$')) {
      const inner = block.slice(2, -2);
      return `$$${processInnerMath(inner)}$$`;
    } else if (block.startsWith('$') && block.endsWith('$')) {
      const inner = block.slice(1, -1);
      return `$${processInnerMath(inner)}$`;
    }
    return block;
  });

  // 6. Restore math blocks
  temp = temp.replace(/ABCMATHPLACEHOLDERXYZ(\d+)ABCMATHPLACEHOLDERXYZ/g, (match, indexStr) => {
    const idx = parseInt(indexStr, 10);
    return formattedMathPlaceholders[idx] ?? match;
  });

  // 7. Restore code blocks
  temp = temp.replace(/ABCCODEPLACEHOLDERXYZ(\d+)ABCCODEPLACEHOLDERXYZ/g, (match, indexStr) => {
    const idx = parseInt(indexStr, 10);
    return codePlaceholders[idx] ?? match;
  });

  return temp;
}

interface LogicPointsProps {
  content: string;
  isPrint?: boolean;
  isLight?: boolean;
}

export const LogicPoints = memo(function LogicPoints({ content, isPrint = false, isLight = false }: LogicPointsProps) {
  const showLight = isPrint || isLight;

  return (
    <div className={`prose prose-base md:prose-lg max-w-none prose-p:leading-relaxed ${
      showLight 
        ? 'prose-slate text-zinc-900 font-serif' 
        : 'prose-invert prose-pre:bg-zinc-900 prose-pre:border prose-pre:border-zinc-800'
    }`}>
      <style>{`
        /* Display equations scroll gracefully on overflow */
        .katex-display {
          overflow-x: auto !important;
          overflow-y: visible !important;
          padding: 0.75rem 0 !important;
          margin: 1rem 0 !important;
          max-width: 100% !important;
          display: block !important;
        }

        /* Ensure KaTeX mathml screen-reader code never renders or overlays */
        .katex-mathml {
          display: none !important;
          width: 0 !important;
          height: 0 !important;
          overflow: hidden !important;
          position: absolute !important;
        }

        /* Standardize inline KaTeX structure without breaking positional metrics */
        .katex {
          white-space: nowrap !important; /* Keep components together */
          font-size: 1.05em !important;
          line-height: inherit !important;
        }

        /* Wrap overflowing equations inside inline blocks cleanly */
        .katex-html {
          max-width: 100% !important;
          display: inline-block !important;
          vertical-align: middle !important;
          overflow: visible !important;
        }
      `}</style>
      <ReactMarkdown
        remarkPlugins={[remarkMath, remarkGfm]}
        rehypePlugins={[rehypeKatex]}
        components={{
          h1: ({node, ...props}) => (
            <h1 className={`text-3xl md:text-4xl font-bold tracking-tight mb-4 mt-8 ${
              showLight ? 'text-zinc-900 font-serif font-bold text-2xl border-b-2 border-zinc-200 pb-2' : 'text-zinc-100'
            }`} {...props} />
          ),
          h2: ({node, ...props}) => (
            <h2 className={`text-2xl md:text-3xl font-semibold tracking-tight mt-8 mb-4 ${
              showLight ? 'text-zinc-900 font-serif font-semibold text-xl border-b border-zinc-200 pb-2' : 'text-zinc-200'
            }`} {...props} />
          ),
          h3: ({node, ...props}) => (
            <h3 className={`text-xl md:text-2xl font-medium tracking-tight mt-6 mb-3 ${
              showLight ? 'text-zinc-850 font-serif text-lg' : 'text-zinc-300'
            }`} {...props} />
          ),
          p: ({node, ...props}) => (
            <p className={`mb-5 text-lg md:text-xl font-serif leading-relaxed ${
              showLight ? 'text-zinc-900 text-[14px] leading-[1.8]' : 'text-zinc-300'
            }`} {...props} />
          ),
          ul: ({node, ...props}) => (
            <ul className={`list-disc list-inside mb-5 space-y-3 text-lg md:text-xl ${
              showLight ? 'text-zinc-900 text-[14px] list-outside ml-4' : 'text-zinc-300'
            }`} {...props} />
          ),
          ol: ({node, ...props}) => (
            <ol className={`list-decimal list-inside mb-5 space-y-3 text-lg md:text-xl ${
              showLight ? 'text-zinc-900 text-[14px] list-outside ml-4' : 'text-zinc-300'
            }`} {...props} />
          ),
          li: ({node, ...props}) => (
            <li className={`font-serif leading-relaxed ${
              showLight ? 'text-zinc-900 text-[14px] mb-2' : 'text-zinc-300'
            }`} {...props} />
          ),
          strong: ({node, ...props}) => (
            <strong className={`font-bold ${
              showLight ? 'text-zinc-900 font-semibold' : 'text-zinc-100'
            }`} {...props} />
          ),
          blockquote: ({node, ...props}) => (
            <blockquote className={`border-l-4 border-indigo-500 pl-4 italic my-6 py-2 rounded-r-lg ${
              showLight ? 'text-zinc-800 bg-zinc-50 border-r border-t border-b border-zinc-100' : 'text-zinc-400 bg-white/5'
            }`} {...props} />
          ),
          code: ({node, className, children, ...props}) => {
            const match = /language-(\w+)/.exec(className || '');
            return !match ? (
              <code className={`px-2 py-0.5 rounded font-mono text-sm ${
                showLight ? 'bg-zinc-100 text-indigo-800' : 'bg-zinc-800 text-indigo-300'
              }`} {...props}>
                {children}
              </code>
            ) : (
              <pre className={`p-5 rounded-2xl overflow-x-auto my-6 shadow-2xl ${
                showLight ? 'bg-zinc-50 border border-zinc-200 text-zinc-900' : 'bg-zinc-900 border border-zinc-800'
              }`}>
                <code className={className} {...props}>
                  {children}
                </code>
              </pre>
            );
          },
        }}
      >
        {preprocessMarkdown(content)}
      </ReactMarkdown>
    </div>
  );
}, (prevProps, nextProps) => prevProps.content === nextProps.content && prevProps.isPrint === nextProps.isPrint);

