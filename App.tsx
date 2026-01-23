
import React, { useState, useRef, useEffect } from 'react';
import { AppState, AnalysisResult, TemplateType, User } from './types';
import { optimizeResume } from './geminiService';
import { extractTextFromFile } from './fileParser';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

// --- Sub-components ---

const NavBar: React.FC<{ user: User | null; onLogout: () => void }> = ({ user, onLogout }) => (
  <nav className="fixed top-0 left-0 right-0 z-50 border-b border-slate-200/50 bg-white/80 backdrop-blur-xl">
    <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
      <div className="flex items-center gap-3 group cursor-pointer" onClick={() => window.location.reload()}>
        <div className="w-10 h-10 bg-indigo-600 text-white rounded-2xl flex items-center justify-center shadow-xl shadow-indigo-100 font-black italic group-hover:scale-105 transition-transform">AM</div>
        <div className="flex flex-col">
          <h1 className="text-sm font-black tracking-tighter text-slate-900 uppercase leading-none">ATS Master <span className="text-indigo-600">PRO</span></h1>
          <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest mt-0.5 leading-none">Intelligence Engine</span>
        </div>
      </div>
      {user && (
        <div className="flex items-center gap-4 animate-fadeIn">
          <div className="hidden sm:flex flex-col items-end">
            <span className="text-xs font-bold text-slate-900">{user.name}</span>
            <span className="text-[9px] text-indigo-500 font-black uppercase tracking-[0.2em]">Verified Professional</span>
          </div>
          <img src={user.picture} alt={user.name} className="w-10 h-10 rounded-2xl border-2 border-white shadow-md" />
          <button onClick={onLogout} className="p-2 text-slate-400 hover:text-rose-500 transition-all rounded-xl hover:bg-rose-50">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
          </button>
        </div>
      )}
    </div>
  </nav>
);

const SectionHeader: React.FC<{ title: string; step: string }> = ({ title, step }) => (
  <div className="flex items-center gap-3 mb-6">
    <span className="w-8 h-8 rounded-2xl bg-slate-900 text-white text-[10px] flex items-center justify-center font-black shadow-lg shadow-slate-200">{step}</span>
    <h3 className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em]">{title}</h3>
  </div>
);

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<User | null>(null);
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

  useEffect(() => {
    /* global google */
    if (typeof window !== 'undefined' && (window as any).google && !user) {
      try {
        (window as any).google.accounts.id.initialize({
          client_id: '921101234567-placeholder.apps.googleusercontent.com', 
          callback: handleGoogleResponse,
          auto_select: false
        });
        renderGoogleBtn();
      } catch (err) {
        console.warn("Auth initialization skipped.");
      }
    }
  }, [user]);

  const renderGoogleBtn = () => {
    const btnDiv = document.getElementById('google-signin-btn-centered');
    if (btnDiv && (window as any).google) {
      (window as any).google.accounts.id.renderButton(btnDiv, {
        theme: 'filled_black',
        size: 'large',
        shape: 'pill',
        width: 320
      });
    }
  };

  const handleGoogleResponse = (response: any) => {
    try {
      const base64Url = response.credential.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(atob(base64).split('').map(function(c) {
          return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
      }).join(''));

      const data = JSON.parse(jsonPayload);
      setUser({
        id: data.sub,
        name: data.name,
        email: data.email,
        picture: data.picture
      });
    } catch (e) {
      console.error("Auth Error:", e);
    }
  };

  const handleDemoMode = () => {
    setUser({
      id: 'demo-user',
      name: 'Professional Guest',
      email: 'pro@demo.ai',
      picture: 'https://ui-avatars.com/api/?name=Pro+Candidate&background=4f46e5&color=fff'
    });
  };

  const handleLogout = () => setUser(null);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsParsing(true);
    setError(null);
    try {
      const text = await extractTextFromFile(file);
      setResumeText(text);
    } catch (err: any) {
      setError(err.message || 'File read failed.');
    } finally {
      setIsParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleOptimize = async () => {
    if (!resumeText.trim() || !jdText.trim()) {
      setError('Both source resume and target JD are required.');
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

  const downloadPDF = async () => {
    if (!previewRef.current) return;
    setIsExporting(true);
    
    try {
      const element = previewRef.current;
      
      // CRITICAL: We need to render the A4 container exactly as it is.
      // We use a high scale for sharp text rendering.
      const canvas = await html2canvas(element, {
        scale: 2, 
        useCORS: true,
        backgroundColor: "#ffffff",
        logging: false,
        width: element.offsetWidth,
        height: element.offsetHeight,
        onclone: (documentClone) => {
          // Ensure the cloned element is visible and properly formatted for capture
          const clonedElement = documentClone.querySelector('.a4-container') as HTMLElement;
          if (clonedElement) {
            clonedElement.style.transform = 'none';
            clonedElement.style.margin = '0';
          }
        }
      });

      const imgData = canvas.toDataURL('image/jpeg', 0.95);
      const pdf = new jsPDF({
        orientation: 'p',
        unit: 'mm',
        format: 'a4',
      });
      
      const imgProps = pdf.getImageProperties(imgData);
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
      
      pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, 297); // Force 297mm height
      pdf.save(`ATS_Optimized_Resume_${user?.name.replace(' ','_')}.pdf`);
    } catch (err) {
      console.error(err);
      alert('PDF generation encountered an error.');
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
    <div className="min-h-screen flex flex-col font-sans">
      <NavBar user={user} onLogout={handleLogout} />

      <main className="flex-grow pt-16 flex flex-col bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-indigo-50/40 via-white to-white">
        {!user ? (
          <div className="flex-grow flex items-center justify-center p-6 animate-slide-up">
            <div className="max-w-2xl w-full text-center space-y-12">
              <div className="space-y-6">
                <div className="inline-flex items-center gap-3 px-5 py-2.5 bg-white border border-slate-200 text-indigo-600 rounded-3xl text-[11px] font-black uppercase tracking-[0.2em] shadow-2xl shadow-indigo-100/50">
                  <span className="flex h-2 w-2 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-600"></span>
                  </span>
                  AI Shortlisting Protocol Active
                </div>
                <h2 className="text-7xl sm:text-8xl font-black tracking-tighter text-slate-900 leading-[0.85] text-balance">
                  Landing Jobs <br/> <span className="text-gradient">By Design.</span>
                </h2>
                <p className="text-slate-500 text-xl font-medium leading-relaxed px-8">
                  The only resume builder that strictly enforces professional A4 standards while maximizing ATS compatibility.
                </p>
              </div>

              <div className="glass-card p-14 rounded-[4rem] shadow-2xl shadow-indigo-200/40 space-y-10 border border-white/80">
                <div className="flex flex-col items-center gap-8">
                  <div id="google-signin-btn-centered" className="min-h-[50px] transition-all hover:scale-[1.02]"></div>
                  
                  <div className="relative w-full flex items-center justify-center py-2">
                    <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-slate-200/50"></div></div>
                    <span className="relative bg-white/50 backdrop-blur-md px-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.3em]">Instant Professional Access</span>
                  </div>

                  <button 
                    onClick={handleDemoMode}
                    className="w-full max-w-[360px] py-6 bg-slate-900 text-white font-black rounded-[2rem] text-xs uppercase tracking-[0.2em] hover:bg-indigo-600 hover:scale-[1.05] active:scale-[0.98] transition-all shadow-2xl shadow-slate-300 flex items-center justify-center gap-4 group"
                  >
                    Enter with Demo Access
                    <svg className="w-5 h-5 group-hover:translate-x-2 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                  </button>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-7xl mx-auto w-full px-6 pt-12 pb-24 animate-slide-up space-y-12">
            {appState === AppState.IDLE && (
              <div className="grid lg:grid-cols-2 gap-12">
                <div className="space-y-4">
                  <SectionHeader title="Resume Source" step="01" />
                  <div className="relative group">
                    <textarea
                      className="w-full h-[660px] p-12 bg-white border border-slate-200 rounded-[3.5rem] shadow-sm focus:ring-8 focus:ring-indigo-50/50 focus:border-indigo-400 outline-none transition-all resize-none text-slate-600 font-mono text-xs leading-relaxed"
                      placeholder="Paste your existing resume text..."
                      value={resumeText}
                      onChange={(e) => setResumeText(e.target.value)}
                    />
                    <div className="absolute top-10 right-10">
                       <button onClick={() => fileInputRef.current?.click()} className="p-5 bg-slate-900 text-white rounded-[1.8rem] hover:bg-indigo-600 transition-all shadow-2xl shadow-slate-200 group active:scale-90">
                         <svg className={`w-6 h-6 ${isParsing ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                           <path d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                         </svg>
                       </button>
                    </div>
                    <input type="file" ref={fileInputRef} className="hidden" accept=".pdf,.docx,.doc" onChange={handleFileUpload} />
                  </div>
                </div>

                <div className="space-y-4">
                  <SectionHeader title="Market Context" step="02" />
                  <textarea
                    className="w-full h-[660px] p-12 bg-white border border-slate-200 rounded-[3.5rem] shadow-sm focus:ring-8 focus:ring-indigo-50/50 focus:border-indigo-400 outline-none transition-all resize-none text-slate-600 font-mono text-xs leading-relaxed"
                    placeholder="Paste the target Job Description..."
                    value={jdText}
                    onChange={(e) => setJdText(e.target.value)}
                  />
                </div>

                <div className="lg:col-span-2 flex flex-col items-center pt-10 gap-6">
                  <button
                    onClick={handleOptimize}
                    className="group bg-slate-900 hover:bg-indigo-600 text-white font-black py-8 px-32 rounded-full shadow-2xl hover:scale-105 active:scale-95 transition-all flex items-center gap-6"
                  >
                    <span className="uppercase tracking-[0.5em] text-xs">Run Optimization Protocol</span>
                    <svg className="w-7 h-7 group-hover:translate-x-3 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path d="M13 10V3L4 14h7v7l9-11h-7z" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </button>
                  {error && <div className="text-rose-500 text-[10px] font-black uppercase tracking-widest bg-rose-50 px-8 py-3 rounded-full border border-rose-100">{error}</div>}
                </div>
              </div>
            )}

            {appState === AppState.ANALYZING && (
              <div className="flex flex-col items-center justify-center py-64">
                <div className="relative w-36 h-36 mb-16">
                   <div className="absolute inset-0 border-[12px] border-slate-100 rounded-[3.5rem]"></div>
                   <div className="absolute inset-0 border-[12px] border-indigo-600 rounded-[3.5rem] border-t-transparent animate-spin"></div>
                   <div className="absolute inset-12 bg-indigo-600/10 rounded-3xl animate-pulse"></div>
                </div>
                <h3 className="text-sm font-black text-slate-900 uppercase tracking-[1em] mb-4">Neural Mapping</h3>
                <p className="text-slate-400 text-[10px] font-bold uppercase tracking-[0.3em]">Fitting content to A4 standards...</p>
              </div>
            )}

            {appState === AppState.COMPLETED && result && (
              <div className="space-y-20 animate-fadeIn">
                <div className="grid lg:grid-cols-4 gap-10">
                   <div className="lg:col-span-3 bg-white p-14 rounded-[4.5rem] shadow-sm border border-slate-200/50 flex flex-col sm:flex-row items-center justify-between gap-12">
                      <div className="flex items-center gap-20">
                         <div className="text-center">
                            <div className="text-7xl font-black text-slate-900 leading-none mb-3">{result.score}%</div>
                            <div className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em]">ATS Score</div>
                         </div>
                         <div className="w-[1px] h-20 bg-slate-200"></div>
                         <div className="text-center">
                            <div className="text-7xl font-black text-indigo-600 leading-none mb-3">{result.keywordMatch}%</div>
                            <div className="text-[11px] font-black text-slate-400 uppercase tracking-[0.4em]">Alignment</div>
                         </div>
                      </div>
                      <div className="flex gap-5 w-full sm:w-auto">
                         <button onClick={() => setAppState(AppState.IDLE)} className="flex-1 sm:flex-none px-14 py-6 bg-slate-50 text-slate-600 font-black rounded-[2.5rem] text-[10px] uppercase tracking-widest hover:bg-slate-100 transition-all active:scale-95">Re-edit</button>
                         <button 
                            onClick={downloadPDF} 
                            disabled={isExporting}
                            className="flex-1 sm:flex-none px-16 py-6 bg-indigo-600 text-white font-black rounded-[2.5rem] text-[10px] uppercase tracking-widest hover:bg-indigo-700 transition-all shadow-2xl shadow-indigo-100 flex items-center justify-center gap-4 active:scale-95"
                         >
                           {isExporting ? 'Mapping PDF...' : 'Download One-Page'}
                         </button>
                      </div>
                   </div>
                   <div className="bg-slate-900 text-white p-12 rounded-[4.5rem] shadow-2xl flex flex-col justify-center relative overflow-hidden">
                      <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-600/30 rounded-full -mr-16 -mt-16 blur-[60px]"></div>
                      <span className="text-[10px] font-black text-indigo-400 uppercase tracking-[0.4em] mb-5">AI Consultant Insights</span>
                      <p className="text-[13px] leading-relaxed opacity-90 font-medium italic">
                        "Your technical impact in <span className="text-indigo-300 font-bold">{result.jdExtraction.coreSkills[0]}</span> has been prioritized to trigger ATS flags."
                      </p>
                   </div>
                </div>

                <div className="grid lg:grid-cols-12 gap-20">
                   <div className="lg:col-span-3 space-y-10">
                      <div className="sticky top-24 bg-white p-12 rounded-[4rem] shadow-sm border border-slate-200/50">
                        <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.4em] mb-12">Architecture</h4>
                        <div className="space-y-6">
                          {[
                            { id: TemplateType.LATEX, name: 'Academic LaTeX' },
                            { id: TemplateType.MODERN, name: 'SaaS Precision' },
                            { id: TemplateType.CLASSIC, name: 'Fortune 500' },
                            { id: TemplateType.MINIMAL, name: 'Technical Mono' }
                          ].map((t) => (
                            <button 
                              key={t.id}
                              onClick={() => setSelectedTemplate(t.id)}
                              className={`w-full text-left p-8 rounded-[2.5rem] border-2 transition-all group ${selectedTemplate === t.id ? 'border-indigo-600 bg-indigo-50/60 shadow-inner' : 'border-transparent hover:bg-slate-50'}`}
                            >
                              <div className={`font-black text-[11px] uppercase tracking-widest ${selectedTemplate === t.id ? 'text-indigo-600' : 'text-slate-800'}`}>{t.name}</div>
                            </button>
                          ))}
                        </div>
                      </div>
                   </div>

                   <div className="lg:col-span-9 flex flex-col items-center">
                      <div className="mb-10 flex items-center gap-5">
                         <div className="w-3 h-3 rounded-full bg-indigo-600 animate-ping"></div>
                         <span className="text-[12px] font-black text-slate-400 uppercase tracking-[0.5em]">One-Page A4 Preview (WYSIWYG)</span>
                      </div>
                      
                      <div className="relative group">
                         <div className="absolute -inset-2 bg-gradient-to-br from-indigo-500/20 to-purple-600/20 rounded-md blur-2xl opacity-0 group-hover:opacity-100 transition-opacity duration-1000"></div>
                         <div ref={previewRef} className={`a4-container ${getTemplateStyles()} transform scale-[0.6] sm:scale-[0.8] lg:scale-100 origin-top`}>
                            {result.optimizedResume.split('\n').map((line, i) => {
                              const trimmed = line.trim();
                              if (!trimmed) return <div key={i} className="h-2"></div>;
                              
                              const isHeading = trimmed === trimmed.toUpperCase() && trimmed.length > 3 && !trimmed.includes('|') && !trimmed.includes('@');
                              const isName = i === 0 && !isHeading;

                              if (isName) {
                                return (
                                  <div key={i} className={`resume-name ${selectedTemplate === TemplateType.LATEX ? 'mb-1' : 'mb-3 font-black text-3xl'}`}>
                                    {trimmed}
                                  </div>
                                );
                              }

                              if (isHeading) {
                                return (
                                  <div key={i}>
                                    <h2 className={selectedTemplate === TemplateType.MODERN ? 'font-black' : ''}>
                                      {trimmed}
                                    </h2>
                                  </div>
                                );
                              }

                              const isContact = trimmed.includes('|') || trimmed.includes('@') || trimmed.includes('LinkedIn');
                              if (isContact) {
                                return <div key={i} className={`resume-contact ${selectedTemplate === TemplateType.MODERN ? 'font-bold text-slate-400' : ''}`}>{trimmed}</div>;
                              }

                              const isBullet = trimmed.startsWith('•') || trimmed.startsWith('-') || trimmed.startsWith('*');
                              return (
                                <div key={i} className={`mb-1.5 ${isBullet ? 'pl-6 -indent-6' : ''} ${selectedTemplate === TemplateType.LATEX ? 'font-serif text-[10pt]' : 'font-medium text-[9.5pt]'}`}>
                                  {trimmed}
                                </div>
                              );
                            })}
                         </div>
                      </div>
                   </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <footer className="py-20 border-t border-slate-200/50 bg-white">
         <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-12">
            <div className="flex flex-col items-center sm:items-start gap-3">
               <div className="text-[12px] font-black uppercase text-slate-900 tracking-[0.6em]">ATS Master &copy; 2025</div>
               <div className="text-[11px] font-bold text-slate-400 uppercase tracking-widest">A World-Class Resume Intelligence System</div>
            </div>
            <div className="flex gap-14 text-[11px] font-black text-slate-500 uppercase tracking-[0.3em]">
               <a href="#" className="hover:text-indigo-600 transition-colors">Privacy</a>
               <a href="#" className="hover:text-indigo-600 transition-colors">Safety</a>
               <a href="#" className="hover:text-indigo-600 transition-colors">Enterprise</a>
            </div>
         </div>
      </footer>
    </div>
  );
}
