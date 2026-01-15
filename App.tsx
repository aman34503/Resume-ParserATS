
import React, { useState, useRef, useEffect } from 'react';
import { AppState, AnalysisResult, TemplateType } from './types';
import { optimizeResume } from './geminiService';
import { extractTextFromFile } from './fileParser';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

// --- Sub-components ---

const Header: React.FC = () => (
  <header className="bg-white border-b border-slate-200 sticky top-0 z-10 shadow-sm">
    <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <div className="bg-blue-600 text-white p-2 rounded-xl shadow-lg shadow-blue-200">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h1 className="text-xl font-black tracking-tight text-slate-900">ATS MASTER</h1>
      </div>
      <div className="hidden md:flex items-center gap-6 text-xs font-bold text-slate-400 uppercase tracking-widest">
        <span className="text-blue-600">Analyze</span>
        <span className="w-4 h-[1px] bg-slate-200"></span>
        <span>Optimize</span>
        <span className="w-4 h-[1px] bg-slate-200"></span>
        <span>Shortlist</span>
      </div>
    </div>
  </header>
);

const Footer: React.FC = () => (
  <footer className="bg-white border-t border-slate-200 py-10 px-4 mt-auto">
    <div className="max-w-6xl mx-auto text-center">
      <p className="text-sm font-bold text-slate-400 tracking-widest uppercase mb-2">Engineered for Success</p>
      <p className="text-xs text-slate-300">ATS Master AI Engine &copy; {new Date().getFullYear()}</p>
    </div>
  </footer>
);

const ProgressBar: React.FC<{ progress: number }> = ({ progress }) => (
  <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden border border-slate-200">
    <div 
      className={`h-full transition-all duration-1000 ease-out ${
        progress > 80 ? 'bg-emerald-500' : progress > 50 ? 'bg-amber-500' : 'bg-rose-500'
      }`} 
      style={{ width: `${progress}%` }} 
    />
  </div>
);

// --- Main App ---

export default function App() {
  const [appState, setAppState] = useState<AppState>(AppState.IDLE);
  const [resumeText, setResumeText] = useState('');
  const [jdText, setJdText] = useState('');
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<TemplateType>(TemplateType.LATEX);
  
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsParsing(true);
    setError(null);
    try {
      const text = await extractTextFromFile(file);
      setResumeText(text);
    } catch (err: any) {
      setError(err.message || 'Failed to extract text.');
    } finally {
      setIsParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleOptimize = async () => {
    if (!resumeText.trim() || !jdText.trim()) {
      setError('Provide both your CV and the JD.');
      return;
    }
    setError(null);
    setAppState(AppState.ANALYZING);
    try {
      const optimized = await optimizeResume(resumeText, jdText);
      setResult(optimized);
      setAppState(AppState.COMPLETED);
    } catch (err: any) {
      setError(err.message || 'Optimization failed.');
      setAppState(AppState.ERROR);
    }
  };

  const handleReset = () => {
    setAppState(AppState.IDLE);
    setResult(null);
    setError(null);
  };

  const downloadPDF = async () => {
    if (!previewRef.current) return;
    setIsExporting(true);
    
    // Smooth transition for high quality capture
    try {
      const element = previewRef.current;
      
      // We want to capture the whole element, even if it's longer than the screen,
      // but the goal is to FIT it on one page.
      const canvas = await html2canvas(element, {
        scale: 2, // Sufficient for professional print quality
        useCORS: true,
        logging: false,
        backgroundColor: "#ffffff",
        // Ensure we capture everything inside the container
        width: element.offsetWidth,
        height: element.offsetHeight,
        onclone: (clonedDoc) => {
          // You can perform last minute styling changes on the cloned element here
          const clonedElement = clonedDoc.querySelector('.a4-container') as HTMLElement;
          if (clonedElement) {
            clonedElement.style.boxShadow = 'none';
          }
        }
      });

      const imgData = canvas.toDataURL('image/png', 1.0);
      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: 'a4'
      });
      
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      
      // Forcefully map the captured canvas to the single A4 page dimensions
      pdf.addImage(imgData, 'PNG', 0, 0, pageWidth, pageHeight, undefined, 'FAST');
      pdf.save(`Optimized_Resume_OnePage.pdf`);
    } catch (err) {
      console.error(err);
      alert('PDF generation failed. Using raw copy might be safer.');
    } finally {
      setIsExporting(false);
    }
  };

  const getTemplateStyles = () => {
    switch(selectedTemplate) {
      case TemplateType.MODERN: return "resume-modern";
      case TemplateType.CLASSIC: return "resume-classic";
      case TemplateType.MINIMAL: return "resume-minimal";
      case TemplateType.LATEX: return "resume-latex";
      default: return "";
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header />

      <main className="flex-grow py-12 px-4 bg-slate-50/50">
        <div className="max-w-7xl mx-auto">
          {appState === AppState.IDLE && (
            <div className="grid lg:grid-cols-2 gap-10 animate-fadeIn">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black text-slate-900 uppercase tracking-widest">1. Your Current Resume</h3>
                  <button onClick={() => fileInputRef.current?.click()} className="text-[10px] font-black uppercase text-blue-600 hover:text-blue-700 bg-blue-50 px-3 py-1 rounded-full transition-colors">
                    {isParsing ? 'Parsing...' : 'Upload CV'}
                  </button>
                  <input type="file" ref={fileInputRef} className="hidden" accept=".pdf,.docx,.doc" onChange={handleFileUpload} />
                </div>
                <textarea
                  className="w-full h-[600px] p-6 bg-white border-2 border-slate-100 rounded-3xl shadow-sm focus:border-blue-500 focus:ring-0 outline-none transition-all resize-none text-slate-600 font-mono text-sm leading-relaxed"
                  placeholder="Paste your resume or upload a file..."
                  value={resumeText}
                  onChange={(e) => setResumeText(e.target.value)}
                />
              </div>
              <div className="space-y-4">
                <h3 className="text-xs font-black text-slate-900 uppercase tracking-widest">2. Target Job Description</h3>
                <textarea
                  className="w-full h-[600px] p-6 bg-white border-2 border-slate-100 rounded-3xl shadow-sm focus:border-blue-500 focus:ring-0 outline-none transition-all resize-none text-slate-600 font-mono text-sm leading-relaxed"
                  placeholder="Paste the target Job Description..."
                  value={jdText}
                  onChange={(e) => setJdText(e.target.value)}
                />
              </div>
              <div className="lg:col-span-2 flex justify-center">
                <button
                  onClick={handleOptimize}
                  className="bg-slate-900 hover:bg-black text-white font-black py-5 px-14 rounded-full shadow-2xl hover:scale-105 transition-all flex items-center gap-3"
                >
                  <span className="uppercase tracking-widest text-sm">Generate One-Page Resume</span>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M13 10V3L4 14h7v7l9-11h-7z" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
              </div>
              {error && <div className="lg:col-span-2 text-center text-rose-500 text-sm font-bold">{error}</div>}
            </div>
          )}

          {appState === AppState.ANALYZING && (
            <div className="flex flex-col items-center justify-center py-40">
              <div className="w-16 h-16 border-4 border-slate-200 border-t-blue-600 rounded-full animate-spin mb-6"></div>
              <p className="text-sm font-black text-slate-900 uppercase tracking-widest">Architecting One-Page Professional Profile...</p>
            </div>
          )}

          {appState === AppState.COMPLETED && result && (
            <div className="space-y-10 animate-fadeIn">
              {/* Analytics Header */}
              <div className="grid sm:grid-cols-4 gap-6">
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">ATS Alignment</p>
                  <div className="text-3xl font-black text-slate-900 mb-2">{result.score}%</div>
                  <ProgressBar progress={result.score} />
                </div>
                <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Keywords</p>
                  <div className="text-3xl font-black text-blue-600 mb-2">{result.keywordMatch}%</div>
                  <ProgressBar progress={result.keywordMatch} />
                </div>
                <div className="sm:col-span-2 bg-slate-900 text-white p-6 rounded-3xl shadow-xl flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-1">One-Page Ready</p>
                    <p className="text-xs opacity-70">Strictly formatted for A4 standard.</p>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={handleReset} className="px-4 py-2 text-xs font-bold hover:bg-white/10 rounded-xl transition-colors">Edit Input</button>
                    <button 
                      onClick={downloadPDF} 
                      disabled={isExporting}
                      className="bg-blue-600 hover:bg-blue-500 text-white px-6 py-2 rounded-xl text-xs font-black uppercase tracking-widest flex items-center gap-2 shadow-lg shadow-blue-500/20"
                    >
                      {isExporting ? (
                        <>
                          <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                          Exporting...
                        </>
                      ) : 'Download One-Page PDF'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Layout: Templates & Preview */}
              <div className="grid lg:grid-cols-12 gap-10">
                <div className="lg:col-span-3 space-y-6">
                  <div className="bg-white p-6 rounded-3xl shadow-sm border border-slate-100 sticky top-24">
                    <h4 className="text-[10px] font-black text-slate-900 uppercase tracking-widest mb-6">Select Template</h4>
                    <div className="space-y-3">
                      {[
                        { id: TemplateType.LATEX, name: 'Standard Overleaf', desc: 'Serif, horizontal separators' },
                        { id: TemplateType.MODERN, name: 'Silicon Valley', desc: 'Sans-serif, clean hierarchy' },
                        { id: TemplateType.CLASSIC, name: 'Professional', desc: 'Traditional centered layout' },
                        { id: TemplateType.MINIMAL, name: 'Ultra Minimal', desc: 'Space optimized, monospace' }
                      ].map((t) => (
                        <button 
                          key={t.id}
                          onClick={() => setSelectedTemplate(t.id)}
                          className={`w-full text-left p-4 rounded-2xl border-2 transition-all ${selectedTemplate === t.id ? 'border-blue-600 bg-blue-50/50 shadow-sm' : 'border-slate-50 hover:border-slate-100'}`}
                        >
                          <div className={`font-black text-xs ${selectedTemplate === t.id ? 'text-blue-600' : 'text-slate-800'}`}>{t.name}</div>
                          <div className="text-[10px] text-slate-400 mt-1">{t.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="lg:col-span-9 flex flex-col items-center">
                  <div className="mb-4 text-[10px] font-bold text-slate-400 uppercase tracking-widest">A4 Live Preview (Scaling to fit)</div>
                  {/* The A4 Render Area */}
                  <div className="w-full overflow-x-auto pb-10 flex justify-center">
                    <div 
                      ref={previewRef}
                      className={`a4-container ${getTemplateStyles()} transition-all duration-300 overflow-hidden`}
                    >
                      {/* Professional LaTeX-style Logic */}
                      {result.optimizedResume.split('\n').map((line, i) => {
                        const trimmedLine = line.trim();
                        if (!trimmedLine) return <div key={i} className="h-1.5"></div>;
                        
                        // Header detection (all caps sections)
                        const isHeading = trimmedLine === trimmedLine.toUpperCase() && trimmedLine.length > 3 && !trimmedLine.includes('|');
                        const isName = i === 0 && !isHeading;

                        if (isName) {
                          return (
                            <div key={i} className={`text-center mb-2 ${selectedTemplate === TemplateType.LATEX ? 'text-2xl font-black tracking-tighter' : 'text-3xl font-black'}`}>
                              {trimmedLine}
                            </div>
                          );
                        }

                        if (isHeading) {
                          return (
                            <div key={i} className={`mt-4 mb-2 ${selectedTemplate === TemplateType.LATEX ? 'relative' : ''}`}>
                              <h2 className={`font-black uppercase tracking-widest text-xs ${selectedTemplate === TemplateType.MODERN ? 'text-blue-600' : 'text-slate-900'}`}>
                                {trimmedLine}
                              </h2>
                              {(selectedTemplate === TemplateType.LATEX || selectedTemplate === TemplateType.CLASSIC) && <hr className="border-t-[1px] border-slate-800 mt-0.5 mb-1.5 opacity-80" />}
                            </div>
                          );
                        }

                        // Contact info line detection
                        const isContactLine = trimmedLine.includes('|') || trimmedLine.includes('@');
                        if (isContactLine) {
                          return (
                            <div key={i} className="text-center text-[9px] text-slate-500 font-medium tracking-wide mb-4">
                              {trimmedLine}
                            </div>
                          );
                        }

                        // Bullet point detection
                        const isBullet = trimmedLine.startsWith('•') || trimmedLine.startsWith('-') || trimmedLine.startsWith('*');

                        return (
                          <div key={i} className={`text-[10.5px] leading-snug mb-1 ${isBullet ? 'pl-4 -indent-4' : ''} ${selectedTemplate === TemplateType.LATEX ? 'text-slate-800 font-serif' : 'text-slate-700'}`}>
                            {trimmedLine}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  
                  <div className="mt-4 p-4 bg-amber-50 rounded-xl border border-amber-100 flex items-start gap-3 max-w-xl">
                    <svg className="w-5 h-5 text-amber-500 shrink-0" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd"></path></svg>
                    <p className="text-xs text-amber-700 leading-relaxed">
                      <strong>Single Page Optimization:</strong> The AI has condensed your profile to fit exactly one page. If content looks cramped, consider using the <strong>Standard Overleaf</strong> template which is designed for high-density academic-style resumes.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
