import { createRoot } from 'react-dom/client';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import { LogicPoints } from '../components/LogicPoints';

interface PDFData {
  type: 'vidwan' | 'sarthii' | 'copilot';
  query: string;
  response: string;
  exam: string | null;
  timestamp: string | number | Date;
}

function generateCacheKey(type: string, query: string, response: string, exam: string | null): string {
  const combined = `${type}|${query}|${response}|${exam || ''}`;
  let hash = 0;
  for (let i = 0; i < combined.length; i++) {
    const char = combined.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0; // Convert to 32bit integer
  }
  return `vaibhav_pdf_pages_${hash}`;
}

function createProgressOverlay() {
  // Ensure we don't end up with duplicate overlays
  const existing = document.getElementById('pdf-progress-overlay');
  if (existing) {
    try {
      document.body.removeChild(existing);
    } catch {
      // ignore
    }
  }

  // Create style element for animations
  const styleId = 'pdf-progress-styles';
  let styleEl = document.getElementById(styleId);
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = styleId;
    styleEl.textContent = `
      @keyframes pdfPulse {
        0%, 100% { transform: scale(1); opacity: 0.6; }
        50% { transform: scale(1.2); opacity: 0.25; }
      }
      @keyframes pdfSpin {
        to { transform: rotate(360deg); }
      }
      .pdf-pulse-el {
        animation: pdfPulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite;
      }
      .pdf-spin-el {
        animation: pdfSpin 1.5s linear infinite;
      }
    `;
    document.head.appendChild(styleEl);
  }

  // Query actual theme class directly from document body
  const isLightMode = document.body.classList.contains('light-academic');

  // Themes style mappings
  const bgOverlay = isLightMode ? 'rgba(244, 244, 245, 0.85)' : 'rgba(9, 9, 11, 0.85)';
  const boxBg = isLightMode ? '#ffffff' : '#181c24';
  const boxBorder = isLightMode ? '1px solid #e4e4e7' : '1px solid #2e3748';
  const boxShadow = isLightMode ? '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)' : '0 25px 50px -12px rgba(0, 0, 0, 0.6)';
  
  const pulseColor = isLightMode ? 'rgba(79, 70, 229, 0.1)' : 'rgba(99, 102, 241, 0.15)';
  const iconBg = isLightMode ? 'rgba(79, 70, 229, 0.05)' : 'rgba(99, 102, 241, 0.1)';
  const iconBorder = isLightMode ? '1px solid rgba(79, 70, 229, 0.2)' : '1px solid rgba(99, 102, 241, 0.25)';
  const iconColor = isLightMode ? '#4f46e5' : '#818cf8';

  const titleColor = isLightMode ? '#18181b' : '#f4f4f5';
  const statusColor = isLightMode ? '#52525b' : '#a1a1aa';
  
  const trackBg = isLightMode ? '#e4e4e7' : '#1e293b';
  const labelColor = isLightMode ? '#71717a' : '#71717a';

  const overlay = document.createElement('div');
  overlay.id = 'pdf-progress-overlay';
  overlay.style.cssText = `
    position: fixed;
    inset: 0;
    background-color: ${bgOverlay};
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    z-index: 100000;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 16px;
    font-family: ui-sans-serif, system-ui, -apple-system, sans-serif;
    transition: opacity 0.25s ease;
    opacity: 1;
  `;

  overlay.innerHTML = `
    <div style="background-color: ${boxBg}; border: ${boxBorder}; border-radius: 16px; padding: 24px; width: 100%; max-width: 380px; display: flex; flex-direction: column; align-items: center; gap: 16px; text-align: center; box-shadow: ${boxShadow}; box-sizing: border-box;">
      <div style="position: relative; width: 64px; height: 64px; display: flex; align-items: center; justify-content: center; box-sizing: border-box;">
        <div class="pdf-pulse-el" style="position: absolute; inset: 0; border-radius: 9999px; background-color: ${pulseColor};"></div>
        <div style="position: relative; border-radius: 12px; background-color: ${iconBg}; padding: 12px; border: ${iconBorder}; display: flex; align-items: center; justify-content: center;">
          <svg style="width: 28px; height: 28px; color: ${iconColor};" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </div>
      </div>

      <div style="display: flex; flex-direction: column; gap: 4px; box-sizing: border-box; width: 100%;">
        <h3 style="color: ${titleColor}; font-weight: 600; font-size: 17px; margin: 0; line-height: 1.4; letter-spacing: -0.01em;">Preparing Study Guideline PDF</h3>
        <p id="pdf-progress-status" style="color: ${statusColor}; font-size: 13.5px; margin: 0; min-height: 20px; font-weight: 400; line-height: 1.4;">Connecting to high-res rendering engine...</p>
      </div>

      <div style="width: 100%; display: flex; flex-direction: column; gap: 8px; margin-top: 8px; box-sizing: border-box;">
        <div style="width: 100%; height: 8px; background-color: ${trackBg}; border-radius: 9999px; overflow: hidden; box-sizing: border-box;">
          <div id="pdf-progress-bar" style="height: 100%; width: 0%; background: linear-gradient(to right, #6366f1, #a855f7, #10b981); border-radius: 9999px; transition: width 0.2s cubic-bezier(0.4, 0, 0.2, 1);"></div>
        </div>
        <div style="display: flex; justify-content: space-between; align-items: center; font-size: 11px; color: ${labelColor}; font-family: monospace; box-sizing: border-box; width: 100%;">
          <span>EXPORT PROGRESS</span>
          <span id="pdf-progress-percent">0%</span>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(overlay);

  return {
    update: (percent: number, status: string) => {
      const progressBar = document.getElementById('pdf-progress-bar');
      const progressStatus = document.getElementById('pdf-progress-status');
      const progressPercent = document.getElementById('pdf-progress-percent');
      if (progressBar) progressBar.style.width = `${percent}%`;
      if (progressStatus) progressStatus.textContent = status;
      if (progressPercent) progressPercent.textContent = `${percent}%`;
    },
    destroy: () => {
      overlay.style.opacity = '0';
      setTimeout(() => {
        if (document.body.contains(overlay)) {
          document.body.removeChild(overlay);
        }
      }, 250);
    }
  };
}

export async function downloadAsPDF({ type, query, response, exam, timestamp }: PDFData) {
  const cacheKey = generateCacheKey(type, query, response, exam);
  const overlay = createProgressOverlay();

  // Try retrieving cached pages first to bypass multi-second canvas re-renders
  try {
    const cachedData = sessionStorage.getItem(cacheKey);
    if (cachedData) {
      const cachedPages = JSON.parse(cachedData) as string[];
      if (Array.isArray(cachedPages) && cachedPages.length > 0) {
        document.body.style.cursor = 'progress';

        overlay.update(15, 'Retrieving pre-rendered textbook pages...');
        await new Promise((resolve) => setTimeout(resolve, 200));

        const pdf = new jsPDF({
          orientation: 'portrait',
          unit: 'mm',
          format: 'a4',
        });

        const imgWidth = 210;
        const topMarginMm = 16;
        const printableHeightMm = 297 - 16 - 24; // matches standard printableVerticalSpace

        overlay.update(45, 'Assembling textbook chapters...');
        await new Promise((resolve) => setTimeout(resolve, 300));

        for (let pageNum = 1; pageNum <= cachedPages.length; pageNum++) {
          if (pageNum > 1) {
            pdf.addPage();
          }
          const sliceData = cachedPages[pageNum - 1];
          pdf.addImage(sliceData, 'JPEG', 0, topMarginMm, imgWidth, printableHeightMm);

          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(8);
          pdf.setTextColor(148, 163, 184); // Slate 400
          pdf.text(
            `VAIBHAV STUDY RESOURCE  |  Section: ${type === 'vidwan' ? 'VIDWAN' : 'SARTHII'}  |  CONFIDENTIAL`,
            15,
            287
          );
          pdf.text(`Page ${pageNum}`, 195, 287, { align: 'right' });
        }

        overlay.update(85, 'Authoring PDF booklet document...');
        await new Promise((resolve) => setTimeout(resolve, 200));

        const cleanStamp = new Date().toISOString().split('T')[0];
        const fileTitle = `Vaibhav_${type}_${cleanStamp}.pdf`;
        
        overlay.update(100, 'All chapters retrieved! Saving file...');
        pdf.save(fileTitle);

        await new Promise((resolve) => setTimeout(resolve, 300));
        overlay.destroy();
        document.body.style.cursor = 'default';
        return;
      }
    }
  } catch (e) {
    console.warn('Cached PDF pages retrieval failed, proceeding with full render:', e);
  }

  // Turn cursor to 'progress' to indicate to the student that the PDF is being actively compiled
  document.body.style.cursor = 'progress';
  overlay.update(5, 'Prefetching high-fidelity styling frameworks...');

  // Prefetch KaTeX CSS synchronously to inline it with absolute font URLs
  // This is a definitive fix for html2canvas to correctly parse woff2 font files in sandbox context.
  let inlineKatexCss = '';
  try {
    const cssRes = await fetch('https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css');
    if (cssRes.ok) {
      const rawCss = await cssRes.text();
      // Replace relative paths like "url(fonts/..." with full absolute CDN domains so html2canvas matches metrics perfectly
      inlineKatexCss = rawCss.replace(/url\((["']?)(\.\/)?fonts\//g, 'url($1https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/fonts/');
    }
  } catch (e) {
    console.warn('Could not prefetch KaTeX CSS dynamically, falling back to standard CDN link:', e);
  }

  overlay.update(15, 'Creating secure sandbox container...');

  // 1. Create a programmatic same-origin iframe to isolate styles.
  // This completely shields html2canvas from the parent document's Tailwind stylesheet
  // (which contains high-modern "oklch" color variables that break the html2canvas parser).
  // We place the iframe in the viewport with near-zero opacity (0.01) to force the browser
  // to load resources and run full webfont rendering and paint passes, solving KaTeX cutoffs.
  const iframe = document.createElement('iframe');
  
  iframe.style.position = 'fixed';
  iframe.style.top = '0';
  iframe.style.left = '0';
  iframe.style.width = '800px';
  iframe.style.height = '4000px'; // Set a tall height to avoid clipping during render
  iframe.style.border = 'none';
  iframe.style.pointerEvents = 'none';
  iframe.style.zIndex = '-999999';
  iframe.style.opacity = '0.01';

  document.body.appendChild(iframe);

  const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
  if (!iframeDoc) {
    document.body.style.cursor = 'default';
    if (document.body.contains(iframe)) {
      document.body.removeChild(iframe);
    }
    overlay.destroy();
    throw new Error('Cannot access local iframe render workspace.');
  }

  // 2. Write crisp textbook-grade custom styles and KaTeX CDN to the iframe context
  iframeDoc.open();
  iframeDoc.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>Academic PDF Export</title>
        <!-- Fallback CDN Link for Standard KaTeX Sizing -->
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css" crossorigin="anonymous" />
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Georgia:ital,wght@0,400;0,700;1,400&family=Playfair+Display:wght@700&display=swap');
          
          /* Inlined KaTeX styles with absolute URL font references for precise glyph metrics in html2canvas */
          ${inlineKatexCss}

          body {
            margin: 0;
            padding: 0;
            font-family: 'Georgia', 'Times New Roman', serif;
            background-color: #ffffff;
            color: #1e293b;
            box-sizing: border-box;
            width: 800px;
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
          }

          #pdf-root {
            width: 800px;
            box-sizing: border-box;
            background-color: #ffffff;
            color: #1e293b;
            padding: 45px 55px;
            overflow: visible;
          }

          .header-section {
            border-bottom: 3px double #cbd5e1;
            padding-bottom: 18px;
            margin-bottom: 25px;
          }

          .student-query-box {
            background-color: #f8fafc;
            border-left: 3px solid #64748b;
            border-top: 1px solid #e2e8f0;
            border-right: 1px solid #e2e8f0;
            border-bottom: 1px solid #e2e8f0;
            border-radius: 4px;
            padding: 16px 20px;
            margin-bottom: 25px;
            font-family: 'Georgia', serif;
            font-size: 13.5px;
            font-style: italic;
            color: #334155;
            white-space: pre-wrap;
            word-break: break-word;
            line-height: 1.62;
          }

          .section-title {
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
            font-weight: 800;
            font-size: 10px;
            text-transform: uppercase;
            letter-spacing: 0.15em;
            margin-bottom: 12px;
          }

          /* Overrides for rendering dark/neon prose elements inside Light PDF Academic format */
          .solution-markdown {
            color: #1e293b;
            font-family: 'Georgia', serif;
            font-size: 14px;
            line-height: 1.75;
          }
          
          .text-zinc-100 { color: #010409 !important; font-weight: 800; font-family: 'Georgia', serif; }
          .text-zinc-200 { color: #0f172a !important; font-weight: 700; font-family: 'Georgia', serif; }
          .text-zinc-300 { color: #1e293b !important; font-family: 'Georgia', serif; }
          .text-zinc-400 { color: #475569 !important; }
          .text-indigo-300 { color: #1e3a8a !important; } /* High contrast indigo */
          .border-indigo-500 { border-color: #3b82f6 !important; }

          /* Standard classic academic print formatting with smaller text size */
          p {
            font-family: 'Georgia', serif !important;
            font-size: 14.5px !important;
            line-height: 1.8 !important;
            color: #1e293b !important;
            margin-bottom: 1.15rem !important;
          }
          
          h1 {
            font-family: 'Georgia', serif !important;
            font-size: 22px !important;
            font-weight: 700 !important;
            color: #0f172a !important;
            margin-top: 1.8rem !important;
            margin-bottom: 0.9rem !important;
            line-height: 1.35 !important;
          }
          
          h2 {
            font-family: 'Georgia', serif !important;
            font-size: 18px !important;
            font-weight: 700 !important;
            color: #0f172a !important;
            margin-top: 1.6rem !important;
            margin-bottom: 0.8rem !important;
            border-bottom: 1px solid #cbd5e1 !important;
            padding-bottom: 5px !important;
            line-height: 1.4 !important;
          }

          h3 {
            font-family: 'Georgia', serif !important;
            font-size: 15px !important;
            font-weight: 600 !important;
            color: #1e293b !important;
            margin-top: 1.3rem !important;
            margin-bottom: 0.6rem !important;
          }

          ul, ol {
            margin-bottom: 1.1rem !important;
            padding-left: 1.25rem !important;
          }

          li {
            font-family: 'Georgia', serif !important;
            margin-bottom: 0.6rem !important;
            color: #1e293b !important;
            font-size: 14.5px !important;
            line-height: 1.75 !important;
          }

          blockquote {
            border-left: 4px solid #3b82f6 !important;
            background-color: #f8fafc !important;
            padding: 12px 18px !important;
            border-radius: 0 4px 4px 0 !important;
            margin: 18px 0 !important;
            font-style: italic !important;
          }

          pre {
            background-color: #f8fafc !important;
            border: 1px solid #e2e8f0 !important;
            border-radius: 6px !important;
            padding: 16px !important;
            overflow-x: auto !important;
            margin: 18px 0 !important;
          }

          code {
            font-family: Menlo, Monaco, Consolas, "Courier New", monospace !important;
            font-size: 0.85em !important;
            color: #1e3a8a !important;
            background-color: #f1f5f9 !important;
            padding: 2px 4px !important;
            border-radius: 4px !important;
          }

          pre code {
            background-color: transparent !important;
            padding: 0 !important;
            color: inherit !important;
          }

          /* Safe formatting for display blocks without altering inner math structures */
          .katex-display {
            display: block !important;
            margin: 1.25rem 0 !important;
            text-align: center !important;
            max-width: 100% !important;
            overflow-y: visible !important;
          }

          /* Ensure KaTeX mathml screen-reader code never renders or overlays inside PDF */
          .katex-mathml {
            display: none !important;
            width: 0 !important;
            height: 0 !important;
            overflow: hidden !important;
            position: absolute !important;
          }

          /* Standardize inline KaTeX structure without breaking positional metrics */
          .katex {
            color: #000000 !important;
            white-space: nowrap !important; /* Keep components together */
          }

          /* Wrap overflowing equations inside inline blocks cleanly */
          .katex-html {
            max-width: 100% !important;
            display: inline-block !important;
            vertical-align: middle !important;
            overflow: visible !important;
          }

          /* Do NOT override KaTeX's internal vlist layouts, keeping absolute positioning pristine! */

          /* Standardize prose alignments */
          .prose {
            max-width: none !important;
          }
        </style>
      </head>
      <body>
        <div id="pdf-root"></div>
      </body>
    </html>
  `);
  iframeDoc.close();

  // Try to append local compiled KaTeX stylings if present from parent context
  try {
    const parentStyles = document.querySelectorAll('style');
    parentStyles.forEach((styleNode) => {
      if (styleNode.textContent && (styleNode.textContent.includes('katex') || styleNode.textContent.includes('.vlist'))) {
        const cloned = styleNode.cloneNode(true) as HTMLStyleElement;
        if (cloned.textContent) {
          // Replace unsupported 'oklch(...)' colors with safe standard hex/rgb format
          cloned.textContent = cloned.textContent.replace(/oklch\([^)]+\)/g, '#000000');
        }
        iframeDoc.head.appendChild(cloned);
      }
    });
  } catch (e) {
    console.warn("Failed to copy parent math style node:", e);
  }

  const primaryThemeColor = type === 'vidwan' ? '#4f46e5' : type === 'sarthii' ? '#059669' : '#6366f1'; 
  const accentText = type === 'vidwan' ? 'VIDWAN ACADEMIC SOLVER' : type === 'sarthii' ? 'SARTHII CAREER & STRATEGY' : 'CO-PILOT LECTURE ASSISTANT';

  const formattedDate = new Date(timestamp).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });

  const targetExamLabel = exam ? `Target Exam: ${exam.toUpperCase()}` : 'General CBSE / Aspirant Guidance';

  const rootContainer = iframeDoc.getElementById('pdf-root');
  if (!rootContainer) {
    document.body.style.cursor = 'default';
    if (document.body.contains(iframe)) {
      document.body.removeChild(iframe);
    }
    throw new Error('Could not find sandbox root structure.');
  }

  // 3. Inject print layout html cleanly into iframe
  rootContainer.innerHTML = `
    <div class="header-section" style="border-top: 5px solid ${primaryThemeColor}; padding-top: 18px;">
      <div style="display: flex; justify-content: space-between; align-items: flex-end;">
        <div>
          <h1 style="margin: 0; font-family: 'Georgia', serif; font-size: 21px; font-weight: 800; letter-spacing: -0.01em; color: #0f172a; line-height: 1.1;">VAIBHAV STUDY COMPANION</h1>
          <p style="margin: 6px 0 0 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-size: 9px; font-weight: 800; color: ${primaryThemeColor}; text-transform: uppercase; letter-spacing: 0.18em;">${accentText}</p>
        </div>
        <div style="text-align: right; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;">
          <p style="margin: 0; font-size: 9px; font-weight: bold; color: #475569; letter-spacing: 0.05em; text-transform: uppercase;">${targetExamLabel}</p>
          <p style="margin: 4px 0 0 0; font-size: 8.5px; color: #64748b; font-weight: 500;">${formattedDate}</p>
        </div>
      </div>
    </div>

    <div class="section-title" style="color: ${primaryThemeColor}; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-weight: 800; font-size: 9px; letter-spacing: 0.15em; text-transform: uppercase; margin-bottom: 12px; margin-top: 24px;">STUDENT QUESTION / PROBLEM TEXT</div>
    <div class="student-query-box" id="student-query-box"></div>

    <div class="section-title" style="color: ${primaryThemeColor}; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; font-weight: 800; font-size: 9px; letter-spacing: 0.15em; text-transform: uppercase; margin-bottom: 12px; margin-top: 24px;">${type === 'vidwan' ? 'STEP-BY-STEP SOLUTION & LOGIC' : 'STRATEGIC ANALYSIS ROADMAP'}</div>
    <div id="solution-markdown" class="solution-markdown"></div>
  `;

  // Safely assign user question text avoiding markup injections
  iframeDoc.getElementById('student-query-box')!.textContent = query;

  const solutionDiv = iframeDoc.getElementById('solution-markdown')!;
  
  overlay.update(35, 'Compiling math equations & interactive nodes...');
  // 4. Mount React renderer directly inside the off-screen iframe context
  const root = createRoot(solutionDiv);
  root.render(<LogicPoints content={response} isPrint={true} />);

  try {
    // Wait for React rendering tree to populate inside iframe
    let checkAttempts = 0;
    while (solutionDiv.children.length === 0 && checkAttempts < 50) {
      await new Promise((resolve) => setTimeout(resolve, 30));
      checkAttempts++;
    }

    overlay.update(45, 'Synthesizing standard academic structures...');
    // Adjust the iframe's height to match the fully rendered textbook height dynamically
    // This is critical because if the iframe height collapses, the browser will optimize
    // rendering out for any elements below the fold, resulting in blank or unrendered text.
    try {
      const computedHeight = rootContainer.scrollHeight || rootContainer.offsetHeight || 5000;
      iframe.style.height = `${computedHeight + 800}px`;
    } catch (e) {
      console.warn("Could not dynamically adjust iframe render heights:", e);
    }

    // Wait for mathematical Web Fonts to be fully loaded and parsed by the browser
    try {
      if ((iframe.contentWindow as any).document?.fonts?.ready) {
        await (iframe.contentWindow as any).document.fonts.ready;
      }
    } catch {
      // Fallback
    }

    // Additional stabilizing delay to guarantee KaTeX elements are mathematically formatted and painted
    // Since the iframe is active inside the viewport, 1800ms is perfect to buffer jsdelivr font-loading.
    // Stagger progress updates during the delay to make it highly dynamic
    const delayStep = 1800 / 4;
    for (let i = 0; i < 4; i++) {
      const currentPct = 50 + (i * 6); // 50%, 56%, 62%, 68%
      overlay.update(currentPct, 'Stabilizing math formulas & webfonts...');
      await new Promise((resolve) => setTimeout(resolve, delayStep));
    }

    overlay.update(75, 'Capturing high-density vector canvas (may take a moment)...');

    // 5. Render standard high-definition screenshot canvas off the printed container
    const canvas = await html2canvas(rootContainer, {
      scale: 2.2, // Multiples standard size for extreme high-density crisp textbook outlines
      useCORS: true,
      allowTaint: false, // Critical: must be false, otherwise loading CORS font files details taints the canvas and breaks toDataURL downloads
      backgroundColor: '#ffffff',
      logging: false,
    });

    overlay.update(85, 'Calculating precise page splits...');

    // 6. Split canvas pages with high precision on standard portrait A4 margins
    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const imgWidth = 210; // A4 Width in mm
    const pageHeight = 297; // A4 Height in mm
    const canvasWidth = canvas.width;
    const canvasHeight = canvas.height;

    // Define textbook margin heights in millimeters
    const topMarginMm = 16;
    const bottomMarginMm = 24;
    const printableHeightMm = pageHeight - topMarginMm - bottomMarginMm; // 257 mm

    // Proportional canvas pixel height for the slice to match standard printable vertical space
    const pxPageHeight = Math.floor(canvasWidth * (printableHeightMm / imgWidth));

    // Dynamic scale factor based on the rendered canvas vs document width (800 pixels inside iframe)
    const scaleFactor = canvasWidth / 800;

    // Detect the exact vertical bounds of block elements to calculate smart page breaks
    interface BlockReg {
      top: number;
      bottom: number;
      tagName: string;
    }
    const blocks: BlockReg[] = [];
    const rootRect = rootContainer.getBoundingClientRect();

    const registerBlock = (el: HTMLElement) => {
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (rect.height <= 0) return;
      
      const top = rect.top - rootRect.top;
      const bottom = rect.bottom - rootRect.top;
      
      if (el === rootContainer) return;

      blocks.push({
        top,
        bottom,
        tagName: el.tagName,
      });
    };

    // Register all key structural elements in #pdf-root
    const headerEl = iframeDoc.querySelector('.header-section') as HTMLElement;
    if (headerEl) registerBlock(headerEl);

    const titleEls = Array.from(iframeDoc.querySelectorAll('.section-title')) as HTMLElement[];
    titleEls.forEach(el => registerBlock(el));

    const queryBoxEl = iframeDoc.querySelector('.student-query-box') as HTMLElement;
    if (queryBoxEl) registerBlock(queryBoxEl);

    // Register prose elements where text/latex/formulas reside
    const proseEl = iframeDoc.querySelector('.solution-markdown > .prose') as HTMLElement;
    if (proseEl) {
      const children = Array.from(proseEl.children) as HTMLElement[];
      children.forEach(child => {
        if (child.tagName === 'UL' || child.tagName === 'OL') {
          // Register child list items individually so breaks can occur cleanly between them
          const lis = Array.from(child.querySelectorAll('li')) as HTMLElement[];
          if (lis.length > 0) {
            lis.forEach(li => registerBlock(li));
          } else {
            registerBlock(child);
          }
        } else {
          registerBlock(child);
        }
      });

      // Include all display math blocks in page break detection so equations NEVER split
      const katexDisplays = Array.from(proseEl.querySelectorAll('.katex-display')) as HTMLElement[];
      katexDisplays.forEach(el => registerBlock(el));
    }

    // Function to calculate the optimal unscaled break point
    const findBestBreakPoint = (yOffsetCss: number, maxPageHeight: number, totalHeight: number): number => {
      const targetSplit = yOffsetCss + maxPageHeight;
      if (targetSplit >= totalHeight) {
        return totalHeight;
      }

      // Find any elements currently intersected by targetSplit
      const intersected = blocks.filter(b => b.top < targetSplit && b.bottom > targetSplit);
      
      if (intersected.length > 0) {
        // We only break before a block if its top is positioned within the bottom 35% of the page.
        // If a block is extremely tall and begins in the upper 65% of the page, we let it slice or break naturally
        // to prevent creating awkward, extremely short or repetitive page splits that cause overlaps.
        const minAllowedTop = yOffsetCss + (maxPageHeight * 0.65);

        const validTops = intersected
          .map(b => b.top)
          .filter(top => top >= minAllowedTop && top < targetSplit);

        if (validTops.length > 0) {
          // Break cleanly before the highest block element located in the bottom margin region
          return Math.min(...validTops);
        }
      }

      return targetSplit;
    };

    const totalHeightCss = rootContainer.scrollHeight;
    let yCss = 0;
    let pageNum = 1;
    const pageImages: string[] = [];

    // Let's estimate total pages: totalHeightCss divided by maxPageHeightCss
    const estMaxPageHeightCss = 800 * (printableHeightMm / imgWidth);
    const totalPagesEst = Math.max(1, Math.ceil(totalHeightCss / estMaxPageHeightCss));

    while (yCss < totalHeightCss) {
      if (pageNum > 1) {
        pdf.addPage();
      }

      // Calculate the optimal unscaled break height for this page to avoid block splits
      const maxPageHeightCss = 800 * (printableHeightMm / imgWidth);
      const nextYCss = findBestBreakPoint(yCss, maxPageHeightCss, totalHeightCss);
      const sliceHeightCss = nextYCss - yCss;

      // Update progress percent
      const slicePct = Math.min(94, 85 + Math.floor((pageNum / totalPagesEst) * 8));
      overlay.update(slicePct, `Slicing layout & assembling page ${pageNum}...`);

      // Transform CSS dimensions to scaled high-res canvas pixels
      const canvasSliceY = Math.floor(yCss * scaleFactor);
      const canvasSliceHeight = Math.ceil(sliceHeightCss * scaleFactor);

      // Create a slice canvas specifically scaled to fit the standard printable area
      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = canvasWidth;
      sliceCanvas.height = pxPageHeight;

      const sCtx = sliceCanvas.getContext('2d');
      if (sCtx) {
        // Render with clean professional white background
        sCtx.fillStyle = '#ffffff';
        sCtx.fillRect(0, 0, canvasWidth, pxPageHeight);
        
        const drawHeight = Math.min(canvasSliceHeight, canvasHeight - canvasSliceY);
        sCtx.drawImage(
          canvas,
          0, canvasSliceY, canvasWidth, drawHeight, // source rectangle
          0, 0, canvasWidth, drawHeight // destination rectangle
        );
      }

      const sliceData = sliceCanvas.toDataURL('image/jpeg', 0.95);
      pageImages.push(sliceData);
      
      // Draw the computed slice image within the designated A4 margins
      pdf.addImage(sliceData, 'JPEG', 0, topMarginMm, imgWidth, printableHeightMm);

      // Print clean, textbook headers and page indices at bottom margins
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(148, 163, 184); // Slate 400
      pdf.text(
        `VAIBHAV STUDY RESOURCE  |  Section: ${type === 'vidwan' ? 'VIDWAN' : type === 'sarthii' ? 'SARTHII' : 'CO-PILOT'}  |  CONFIDENTIAL`,
        15,
        287
      );
      pdf.text(`Page ${pageNum}`, 195, 287, { align: 'right' });

      yCss = nextYCss;
      pageNum++;

      // Safety guard to avoid any potential infinite loop
      if (sliceHeightCss <= 0) {
        break;
      }
    }

    overlay.update(96, 'Caching newly rendered page vectors...');
    // Save generated page images to sessionStorage local cache
    try {
      const serialized = JSON.stringify(pageImages);
      try {
        sessionStorage.setItem(cacheKey, serialized);
      } catch (quotaError) {
        console.warn('sessionStorage quota exceeded or error. Attempting to clear existing pdf companion caches...');
        for (let i = 0; i < sessionStorage.length; i++) {
          const key = sessionStorage.key(i);
          if (key && key.startsWith('vaibhav_pdf_pages_')) {
            sessionStorage.removeItem(key);
            i--; // adjust index after removal
          }
        }
        sessionStorage.setItem(cacheKey, serialized);
      }
    } catch (saveError) {
      console.warn('Could not save pages to session cache:', saveError);
    }

    // 7. Save compiled PDF file to user browser
    overlay.update(100, 'All chapters successfully compiled! Download starting.');
    const cleanStamp = new Date().toISOString().split('T')[0];
    const fileTitle = `Vaibhav_${type}_${cleanStamp}.pdf`;
    pdf.save(fileTitle);
    await new Promise((resolve) => setTimeout(resolve, 500));
  } catch (error) {
    console.error('Error compiling PDF resource output:', error);
  } finally {
    overlay.destroy();
    // 8. Restore cursor, unmount tree, and discard temporary iframe context
    document.body.style.cursor = 'default';
    try {
      root.unmount();
    } catch {
      // Fallback
    }
    if (document.body.contains(iframe)) {
      document.body.removeChild(iframe);
    }
  }
}
