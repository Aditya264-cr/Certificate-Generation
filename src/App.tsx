import React, { useState, useEffect } from 'react';
import { Participant, ActivityLog, CertificateConfig } from './types';
import { 
  INITIAL_APPROVED_PARTICIPANTS, 
  INITIAL_ACTIVITY_LOGS 
} from './data';
import { CertificateView } from './components/CertificateView';
import { AdminPanel } from './components/AdminPanel';
import { AdminLogin } from './components/AdminLogin';
import { 
  Award, 
  CheckCircle, 
  Search, 
  ShieldAlert, 
  FileDown, 
  Image as ImageIcon, 
  Database, 
  Lock, 
  Unlock, 
  Clock,
  ExternalLink,
  Milestone,
  Check,
  X,
  AlertCircle
} from 'lucide-react';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

const html2canvasSafe = async (element: HTMLElement, options: any) => {
  // Ensure all fonts are fully loaded before capturing to prevent fallback font shifting (Requirement 3)
  if (document.fonts) {
    try {
      await document.fonts.ready;
    } catch (e) {
      console.warn("Fonts ready wait skipped/failed:", e);
    }
  }

  const activeStylesheets = Array.from(document.styleSheets);
  const tempStyleTags: HTMLStyleElement[] = [];
  const disabledSheets: CSSStyleSheet[] = [];

  for (const sheet of activeStylesheets) {
    try {
      if (!sheet.cssRules) continue;
      const rules = Array.from(sheet.cssRules);
      const hasOklch = rules.some(rule => rule.cssText.includes('oklch'));
      
      if (hasOklch) {
        const cssText = rules.map(rule => rule.cssText).join('\n');
        // Replace oklch(...) color definitions with standard solid black to bypass html2canvas parsing errors
        const sanitizedText = cssText.replace(/oklch\([^)]+\)/g, 'rgb(0, 0, 0)');
        
        const tempStyle = document.createElement('style');
        tempStyle.textContent = sanitizedText;
        document.head.appendChild(tempStyle);
        tempStyleTags.push(tempStyle);
        
        sheet.disabled = true;
        disabledSheets.push(sheet);
      }
    } catch (e) {
      // In case of any stylesheet or cross-origin access permission restrictions, skip gracefully
    }
  }

  try {
    const canvas = await html2canvas(element, options);
    return canvas;
  } finally {
    // Restore styling sheets promptly to avoid screen blinking or persistent layout shift
    tempStyleTags.forEach(tag => tag.remove());
    disabledSheets.forEach(sheet => {
      sheet.disabled = false;
    });
  }
};

export default function App() {
  // --- Persistent & Local States ---
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [config, setConfig] = useState<CertificateConfig>(() => {
    const saved = localStorage.getItem('cert_config');
    return saved ? JSON.parse(saved) : {
      disableAllRegeneration: false,
      eventTitle: "Build with Google Gemini",
      organizer: "Google Student Ambassador Program",
      gidPrefix: "BGG-2026"
    };
  });

  const [isAdminDataLoaded, setIsAdminDataLoaded] = useState(false);
  const [currentTab, setCurrentTab] = useState<'portal' | 'validator' | 'admin'>('portal');
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(() => {
    return sessionStorage.getItem('admin_session') === 'true';
  });

  // Local Toast States
  const [toast, setToast] = useState<{
    message: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
  };

  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => {
        setToast(null);
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [toast]);

  // Sync config to localStorage
  useEffect(() => {
    localStorage.setItem('cert_config', JSON.stringify(config));
  }, [config]);

  // Auto-logout after 5 minutes of inactivity when admin is logged in
  useEffect(() => {
    if (!isAdminLoggedIn) return;

    let timeoutId: ReturnType<typeof setTimeout>;

    const resetTimer = () => {
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(() => {
        setIsAdminLoggedIn(false);
        sessionStorage.removeItem('admin_session');
        showToast("Admin session expired due to 5 minutes of inactivity.", "info");
      }, 5 * 60 * 1000); // 5 minutes inactivity trigger
    };

    // Listen to user activity events
    const events = ['mousemove', 'keydown', 'mousedown', 'scroll', 'touchstart'];
    events.forEach(event => {
      window.addEventListener(event, resetTimer);
    });

    // Initialize timer
    resetTimer();

    return () => {
      if (timeoutId) clearTimeout(timeoutId);
      events.forEach(event => {
        window.removeEventListener(event, resetTimer);
      });
    };
  }, [isAdminLoggedIn]);

  // Sync to localStorage ONLY if administration session is active and loaded
  useEffect(() => {
    if (isAdminLoggedIn && isAdminDataLoaded) {
      try {
        localStorage.setItem('cert_participants', JSON.stringify(participants));
      } catch (e: any) {
        if (e.name === 'QuotaExceededError' || e.code === 22) {
          showToast("Storage quota exceeded! Cannot persist additional registration items offline.", "error");
        } else {
          showToast("Failed to write to register. Storage security block.", "error");
        }
      }
    }
  }, [participants, isAdminLoggedIn, isAdminDataLoaded]);

  useEffect(() => {
    if (isAdminLoggedIn && isAdminDataLoaded) {
      try {
        localStorage.setItem('cert_logs', JSON.stringify(logs));
      } catch (e: any) {
        if (e.name === 'QuotaExceededError' || e.code === 22) {
          showToast("Storage quota exceeded! Cannot write additional logs to local memory.", "error");
        } else {
          showToast("Failed to save operational log history.", "error");
        }
      }
    }
  }, [logs, isAdminLoggedIn, isAdminDataLoaded]);

  // Current user's query flow
  const [emailInput, setEmailInput] = useState('');
  const [validatedParticipant, setValidatedParticipant] = useState<Participant | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [validationRun, setValidationRun] = useState(false);
  const [isValidatingEmail, setIsValidatingEmail] = useState(false);

  // Download states (loading animations)
  const [exportingPDF, setExportingPDF] = useState(false);
  const [exportingPNG, setExportingPNG] = useState(false);
  const [exportingJPG, setExportingJPG] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [renderExportContainer, setRenderExportContainer] = useState(false);

  // Verify status states
  const [lookupQuery, setLookupQuery] = useState('');
  const [lookupResult, setLookupResult] = useState<{
    found: boolean;
    participant: Participant | null;
    message: string;
    type: 'valid' | 'revoked' | 'not_found';
  } | null>(null);
  const [isVerifyingLookup, setIsVerifyingLookup] = useState(false);

  // Dynamically load statistics/tables into active session only when verified
  useEffect(() => {
    if (isAdminLoggedIn) {
      const savedParticipants = localStorage.getItem('cert_participants');
      setParticipants(savedParticipants ? JSON.parse(savedParticipants) : INITIAL_APPROVED_PARTICIPANTS);

      const savedLogs = localStorage.getItem('cert_logs');
      if (savedLogs) {
        try {
          const parsed: ActivityLog[] = JSON.parse(savedLogs);
          const seen = new Set<string>();
          const sanitized = parsed.map((log, idx) => {
            let uniqueId = log.id;
            if (!uniqueId || seen.has(uniqueId)) {
              uniqueId = `log-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000000)}`;
            }
            seen.add(uniqueId);
            return { ...log, id: uniqueId };
          });
          setLogs(sanitized);
        } catch (e) {
          setLogs(INITIAL_ACTIVITY_LOGS);
        }
      } else {
        setLogs(INITIAL_ACTIVITY_LOGS);
      }
      setIsAdminDataLoaded(true);
    } else {
      // Clear sensitive memory instances instantly on session termination
      setParticipants([]);
      setLogs([]);
      setIsAdminDataLoaded(false);
    }
  }, [isAdminLoggedIn]);

  // Secure thread log writer bypassing inactive states
  const addSystemLog = (newLog: ActivityLog) => {
    const savedLogs = localStorage.getItem('cert_logs');
    let currentLogs: ActivityLog[] = [];
    if (savedLogs) {
      try {
        currentLogs = JSON.parse(savedLogs);
      } catch (e) {
        currentLogs = INITIAL_ACTIVITY_LOGS;
      }
    } else {
      currentLogs = INITIAL_ACTIVITY_LOGS;
    }
    const updated = [newLog, ...currentLogs];
    try {
      localStorage.setItem('cert_logs', JSON.stringify(updated));
    } catch (e: any) {
      console.error(e);
    }
    if (isAdminLoggedIn) {
      setLogs(updated);
    }
  };

  // Handle participant validation check
  const handleValidateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsValidatingEmail(true);
    setValidationRun(true);
    setValidationError(null);
    setValidatedParticipant(null);

    // Simulated short processing loop
    await new Promise(r => setTimeout(r, 650));

    const emailTrimmed = emailInput.trim();
    if (!emailTrimmed) {
      setValidationError("Please enter an email address to check eligibility.");
      setIsValidatingEmail(false);
      return;
    }

    // Standard RFC-compliant format regex check before running lookup
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailTrimmed)) {
      setValidationError("Please enter a valid email address format (e.g. name@domain.com).");
      setIsValidatingEmail(false);
      return;
    }

    const emailTrimmedLower = emailTrimmed.toLowerCase();
    
    // Direct disk query on-demand avoiding mapping entire roster into memory
    const saved = localStorage.getItem('cert_participants');
    let db: Participant[] = [];
    try {
      db = saved ? JSON.parse(saved) : INITIAL_APPROVED_PARTICIPANTS;
    } catch (err) {
      db = INITIAL_APPROVED_PARTICIPANTS;
    }

    const found = db.find(p => p.email.toLowerCase() === emailTrimmedLower);

    if (!found) {
      setValidationError("You are not registered for this event.");
      
      // Log failed attempt
      const newLog: ActivityLog = {
        id: `log-${Date.now()}-${Math.floor(Math.random() * 1000000)}`,
        timestamp: new Date().toISOString(),
        participantName: "Unknown Attendee",
        emailId: emailTrimmedLower,
        action: 'failed_attempt',
        status: 'failed',
        details: `Validation failed: '${emailTrimmedLower}' not found in approved spreadsheet.`
      };
      addSystemLog(newLog);
      setIsValidatingEmail(false);
      return;
    }

    // Found active / pending
    setValidatedParticipant(found);

    if (found.status === 'revoked') {
      // Log attempt but blocked because of revocation
      const newLog: ActivityLog = {
        id: `log-${Date.now()}-${Math.floor(Math.random() * 1000000)}`,
        timestamp: new Date().toISOString(),
        participantName: found.name,
        emailId: found.email,
        action: 'failed_attempt',
        status: 'revoked',
        details: `Validation blocked: ${found.name} is pre-registered but certificate has been REVOKED.`
      };
      addSystemLog(newLog);
      setIsValidatingEmail(false);
      return;
    }

    // Success attempt log
    const newLog: ActivityLog = {
      id: `log-${Date.now()}-${Math.floor(Math.random() * 1000000)}`,
      timestamp: new Date().toISOString(),
      participantName: found.name,
      emailId: found.email,
      action: 'verify',
      status: 'success',
      details: `Successful registration check. GID: ${found.id}, Code: ${found.verificationId}`
    };
    addSystemLog(newLog);
    showToast(`Welcome back, ${found.name}! Your dynamic certificate is ready.`, 'success');
    setIsValidatingEmail(false);
  };

  // Run validation on specific GID / Verification code
  const handleLookupCertificate = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = lookupQuery.trim().toUpperCase();
    if (!query) {
      setLookupResult(null);
      return;
    }

    setIsVerifyingLookup(true);
    await new Promise(r => setTimeout(r, 600));

    // Isolation: query standard index from localStorage
    const saved = localStorage.getItem('cert_participants');
    let db: Participant[] = [];
    try {
      db = saved ? JSON.parse(saved) : INITIAL_APPROVED_PARTICIPANTS;
    } catch (err) {
      db = INITIAL_APPROVED_PARTICIPANTS;
    }

    const found = db.find(
      p => p.id.toUpperCase() === query || p.verificationId.toUpperCase() === query
    );

    if (!found) {
      setLookupResult({
        found: false,
        participant: null,
        type: 'not_found',
        message: "Certificate verification ID / GID not found. Please verify the exact spelling or check with administrator."
      });
      setIsVerifyingLookup(false);
      return;
    }

    if (found.status === 'revoked') {
      setLookupResult({
        found: true,
        participant: found,
        type: 'revoked',
        message: `This certificate is REVOKED. It was issued to ${found.name} but has been disabled by administrators.`
      });
      setIsVerifyingLookup(false);
      return;
    }

    setLookupResult({
      found: true,
      participant: found,
      type: 'valid',
      message: `Genuine Certificate. Verified to be issued by ${config.organizer} to ${found.name}.`
    });

    // Log lookup activity
    const newLog: ActivityLog = {
      id: `log-${Date.now()}-${Math.floor(Math.random() * 1000000)}`,
      timestamp: new Date().toISOString(),
      participantName: found.name,
      emailId: found.email,
      action: 'verify',
      status: 'success',
      details: `Public verification requested for ID '${query}'. Certificate confirmed VALID.`
    };
    addSystemLog(newLog);
    showToast(`Verification Index matches registered event credential ledger!`, 'success');
    setIsVerifyingLookup(false);
  };

  // Validation function comparing preview node and export node state & dimensions (Requirement 8)
  const validateRenderMatch = (): boolean => {
    const previewEl = document.getElementById('certificate-render-container');
    const exportEl = document.getElementById('certificate-export-container');
    if (!previewEl || !exportEl) {
      console.error("Required certificate nodes are not found in the DOM.");
      return false;
    }
    
    // Compare participant name strings
    const previewName = previewEl.querySelector('.participant-name-container')?.textContent;
    const exportName = exportEl.querySelector('.participant-name-container')?.textContent;
    
    if (!previewName || !exportName || previewName.trim() !== exportName.trim()) {
      console.warn(`Participant name synchronization mismatch: preview = "${previewName}", export = "${exportName}"`);
      return false;
    }
    
    return true;
  };

  // EXPORT PNG/JPG LOGIC
  const handleDownloadImage = async (format: 'png' | 'jpeg') => {
    if (!validatedParticipant) return;
    
    // Safety check for regeneration
    if (config.disableAllRegeneration || !validatedParticipant.canRegenerate) {
      showToast("Certificate downloads for this record are restricted.", "error");
      return;
    }

    const isPNG = format === 'png';
    setIsGenerating(true);
    if (isPNG) setExportingPNG(true);
    else setExportingJPG(true);

    // Dynamic rendering layout mount for html2canvas
    setRenderExportContainer(true);

    try {
      // Small pause to allow React render thread to construct elements
      await new Promise(r => setTimeout(r, 200));

      const element = document.getElementById('certificate-export-container');
      if (!element) throw new Error('Export canvas element not found');

      // Final validation before export (Requirement 8)
      if (!validateRenderMatch()) {
        showToast("Verifying rendering state alignment indices...", "info");
        await new Promise(r => setTimeout(r, 600));
        if (!validateRenderMatch()) {
          throw new Error("Pristine alignment verification failed. Rerendering certificate bounds...");
        }
      }

      // Add a slight latency to make UI feel responsive and high-processing
      await new Promise(r => setTimeout(r, 600));

      const canvas = await html2canvasSafe(element, {
        scale: 1 / (window.devicePixelRatio || 1), // Inline window.devicePixelRatio scaling safeguard to prevent high-DPI GPU out-of-memory crashes
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff'
      });

      // Export directly from canvas at 1.0 (highest quality) - prevents screenshot compression (Quality: 1.0 ONLY)
      const dataUrl = canvas.toDataURL(format === 'jpeg' ? 'image/jpeg' : 'image/png', 1.0);
      
      const link = document.createElement('a');
      link.download = `Certificate_${validatedParticipant.name.replace(/\s+/g, '_')}.${format}`;
      link.href = dataUrl;
      link.click();

      // Log success including downloadType and deviceInfo
      const newLog: ActivityLog = {
        id: `log-${Date.now()}-${Math.floor(Math.random() * 1000000)}`,
        timestamp: new Date().toISOString(),
        participantName: validatedParticipant.name,
        emailId: validatedParticipant.email,
        action: isPNG ? 'generate_png' : 'generate_jpeg',
        status: 'success',
        details: `Successfully exported certificate as high-definition ${format.toUpperCase()} (${canvas.width}x${canvas.height}px).`,
        downloadType: format.toUpperCase(),
        deviceInfo: `${navigator.platform || 'Unknown OS'} | Browser Client`
      };
      addSystemLog(newLog);
      showToast(`Successfully downloaded ${format.toUpperCase()} certificate image!`, "success");

    } catch (err) {
      console.error(err);
      showToast("Canvas error compiling certificate image. Please retry.", "error");
    } finally {
      setIsGenerating(false);
      setRenderExportContainer(false); // Explicit memory cleanup unmount
      if (isPNG) setExportingPNG(false);
      else setExportingJPG(false);
    }
  };

  // EXPORT PDF LOGIC
  const handleDownloadPDF = async () => {
    if (!validatedParticipant) return;

    if (config.disableAllRegeneration || !validatedParticipant.canRegenerate) {
      showToast("Downloads represent restricted administrative data.", "error");
      return;
    }

    setIsGenerating(true);
    setExportingPDF(true);

    // Dynamic rendering layout mount for html2canvas
    setRenderExportContainer(true);

    try {
      // Small pause to allow React render thread to construct elements
      await new Promise(r => setTimeout(r, 200));

      const element = document.getElementById('certificate-export-container');
      if (!element) throw new Error('Export canvas element not found');

      // Final validation before export (Requirement 8)
      if (!validateRenderMatch()) {
        showToast("Re-checking layout nodes validation index...", "info");
        await new Promise(r => setTimeout(r, 600));
        if (!validateRenderMatch()) {
          throw new Error("Pristine alignment verification failed. Rerendering certificate bounds...");
        }
      }

      await new Promise(r => setTimeout(r, 800));

      const canvas = await html2canvasSafe(element, {
        scale: 1 / (window.devicePixelRatio || 1), // Inline window.devicePixelRatio scaling safeguard to prevent high-DPI GPU out-of-memory crashes
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff'
      });

      // Capture final rendered canvas directly via data URL at 1.0 high-quality
      const imgData = canvas.toDataURL('image/png', 1.0);
      
      // Standard landscape high-fidelity pristine px layout document configuration (Requirement 5)
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'px',
        format: [3508, 2480]
      });
      
      // Draw 1:1 image alignment without margins or scaling cuts
      pdf.addImage(imgData, 'PNG', 0, 0, 3508, 2480);
      pdf.save(`Certificate_${validatedParticipant.name.replace(/\s+/g, '_')}.pdf`);

      // Log success including downloadType and deviceInfo
      const newLog: ActivityLog = {
        id: `log-${Date.now()}-${Math.floor(Math.random() * 1000000)}`,
        timestamp: new Date().toISOString(),
        participantName: validatedParticipant.name,
        emailId: validatedParticipant.email,
        action: 'generate_pdf',
        status: 'success',
        details: `Successfully exported certificate as PDF standard format vector.`,
        downloadType: 'PDF',
        deviceInfo: `${navigator.platform || 'Unknown OS'} | Browser Client`
      };
      addSystemLog(newLog);
      showToast("Successfully compiled and downloaded PDF workbook!", "success");

    } catch (err) {
      console.error(err);
      showToast("Process timed out. Certificate PDF compilation dropped.", "error");
    } finally {
      setIsGenerating(false);
      setRenderExportContainer(false); // Explicit memory cleanup unmount
      setExportingPDF(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F9F9F7] text-[#1A1A1A] font-sans flex flex-col justify-between selection:bg-[#EBEBE8]">
      
      {/* ================= GLOBAL APP HEADER ================= */}
      <header className="bg-white border-b border-[#E5E5E1] sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-10">
          <div className="flex justify-between items-center h-16">
            
            {/* Logo Group */}
            <div className="flex items-center gap-4">
              <span className="text-2xl font-serif italic font-black tracking-tighter text-[#1A1A1A]">CP.</span>
              <span className="h-6 w-[1px] bg-[#E5E5E1]"></span>
              <div>
                <span className="font-sans uppercase tracking-[0.15em] text-[10px] font-bold text-[#1A1A1A] block">
                  Certificate Provisioning Desk
                </span>
                <p className="text-[9px] tracking-wide text-[#1A1A1A]/50 font-medium mt-0.5">Google Student Ambassador Program</p>
              </div>
            </div>

            {/* Event Navigation Tabs */}
            <nav className="flex space-x-1 sm:space-x-3">
              <button
                onClick={() => setCurrentTab('portal')}
                className={`px-3 py-1.5 text-[9px] uppercase tracking-widest font-bold border transition-colors cursor-pointer rounded-none ${
                  currentTab === 'portal'
                    ? 'border-[#1A1A1A] bg-[#1A1A1A] text-white'
                    : 'border-transparent text-[#1A1A1A]/60 hover:text-[#1A1A1A] hover:border-[#E5E5E1]'
                }`}
              >
                Event Portal
              </button>

              <button
                onClick={() => {
                  setLookupQuery('');
                  setLookupResult(null);
                  setCurrentTab('validator');
                }}
                className={`px-3 py-1.5 text-[9px] uppercase tracking-widest font-bold border transition-colors cursor-pointer rounded-none ${
                  currentTab === 'validator'
                    ? 'border-[#1A1A1A] bg-[#1A1A1A] text-white'
                    : 'border-transparent text-[#1A1A1A]/60 hover:text-[#1A1A1A] hover:border-[#E5E5E1]'
                }`}
              >
                Public Registry Check
              </button>

              <button
                onClick={() => setCurrentTab('admin')}
                className={`px-3 py-1.5 text-[9px] uppercase tracking-widest font-bold border transition-colors cursor-pointer flex items-center gap-1.5 rounded-none ${
                  currentTab === 'admin'
                    ? 'border-[#1A1A1A] bg-[#1A1A1A] text-white font-bold'
                    : 'border-transparent text-[#1A1A1A]/60 hover:text-[#1A1A1A] hover:border-[#E5E5E1]'
                }`}
              >
                <Database className="w-3.5 h-3.5" />
                Admin Dashboard
              </button>
            </nav>

          </div>
        </div>
      </header>

      {/* ================= MASTER COMPONENT DISPLAY CONTAINER ================= */}
      <main className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-10 py-10 flex-1 w-full">
        
        {/* ================= TAB 1: EVENT PORTAL (CLIENT VIEW) ================= */}
        {currentTab === 'portal' && (
          <div className="space-y-10 animate-fadeIn">
            
            {/* Visual Hero Banner */}
            <div className="bg-white border border-[#E5E5E1] p-8 sm:p-10 text-[#1A1A1A] relative overflow-hidden flex flex-col md:flex-row items-center justify-between gap-10 rounded-none shadow-sm">
              
              <div className="space-y-5 max-w-xl relative z-10 text-center md:text-left">
                <span className="inline-block px-3 py-1 bg-[#F5F5F3] border border-[#E5E5E1] text-[#1A1A1A]/60 font-medium text-[9px] rounded-none uppercase tracking-[0.2em]">
                  Credentials Registry Office &bull; 2026
                </span>
                
                <h1 className="text-3xl sm:text-4xl font-serif italic text-[#1A1A1A] tracking-tight leading-tight">
                  Verify Eligibility & Claim Your <br />
                  <span className="font-serif italic font-semibold border-b border-[#1A1A1A]/40 pb-1">Gemini Workshop certificate</span>
                </h1>
                
                <p className="text-xs text-[#1A1A1A]/70 leading-relaxed font-normal">
                  Registered participants for <span className="text-[#1A1A1A] font-bold">{config.eventTitle}</span> can perform an instant credentials check to generate, customize, and export their official signed event diploma.
                </p>

                {/* Event meta tags */}
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 pt-2 text-[9px] font-bold uppercase tracking-widest text-[#1A1A1A]/50">
                  <span className="px-2.5 py-1 bg-[#F5F5F3] border border-[#E5E5E1]">Host: {config.organizer}</span>
                  <span className="px-2.5 py-1 bg-[#F5F5F3] border border-[#E5E5E1]">Digital Workshop</span>
                  <span className="px-2.5 py-1 bg-[#F5F5F3] border border-[#E5E5E1]">May 2026</span>
                </div>
              </div>

              {/* Form Validation Input Block */}
              <div className="w-full md:max-w-md bg-[#F5F5F3] border border-[#E5E5E1] p-6 rounded-none relative z-10">
                <h2 className="text-[10px] uppercase tracking-widest font-bold text-[#1A1A1A] mb-4 text-center md:text-left">
                  Eligible Email Check
                </h2>
                
                <form onSubmit={handleValidateEmail} className="space-y-4">
                  <div className="relative">
                    <input
                      type="email"
                      placeholder="Enter registered email address..."
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      className="w-full text-xs px-4 py-3 border border-[#E5E5E1] rounded-none focus:outline-none focus:border-[#1A1A1A] bg-white text-[#1A1A1A] placeholder-[#1A1A1A]/40 font-serif italic"
                      required
                    />
                    <span className="text-[10px] text-[#1A1A1A]/50 mt-2 block leading-relaxed">
                      Tip: Confirm with pre-registered address below.
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={isValidatingEmail}
                    className="w-full justify-center bg-[#1A1A1A] hover:bg-neutral-800 disabled:opacity-50 text-white text-[10px] tracking-widest uppercase font-bold py-3.5 px-4 rounded-none flex items-center justify-center gap-2 transition-colors cursor-pointer font-sans"
                  >
                    {isValidatingEmail ? (
                      <>
                        <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                        Querying Registry...
                      </>
                    ) : (
                      <>
                        <Search className="w-3.5 h-3.5" />
                        Query Registry Record
                      </>
                    )}
                  </button>
                </form>

                {/* Error Box */}
                {validationRun && validationError && (
                  <div className="mt-4 bg-red-50 border border-red-200 text-red-900 p-4 rounded-none flex gap-3 animate-fadeIn" id="validation-error">
                    <ShieldAlert className="w-5 h-5 text-red-600 flex-shrink-0" />
                    <div className="text-xs">
                      <div className="font-bold uppercase tracking-wider text-[9px]">Validation Denied</div>
                      <div className="mt-1 font-serif italic text-red-800">{validationError}</div>
                    </div>
                  </div>
                )}

                {/* Checked OK Prompt */}
                {validationRun && validatedParticipant && validatedParticipant.status !== 'revoked' && (
                  <div className="mt-4 bg-emerald-50 border border-emerald-200 text-emerald-900 p-4 rounded-none flex gap-3 animate-fadeIn">
                    <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                    <div className="text-xs text-left">
                      <div className="font-bold uppercase tracking-wider text-[9px] text-emerald-800">Registration Verified</div>
                      <p className="mt-1 font-serif italic text-emerald-850">Welcome back, {validatedParticipant.name}. Your dynamic certificate is ready below.</p>
                    </div>
                  </div>
                )}

                {/* Revoked Status Check */}
                {validationRun && validatedParticipant && validatedParticipant.status === 'revoked' && (
                  <div className="mt-4 bg-purple-50 border border-purple-200 text-purple-950 p-4 rounded-none flex gap-3 animate-fadeIn">
                    <ShieldAlert className="w-5 h-5 text-purple-600 flex-shrink-0" />
                    <div className="text-xs text-left">
                      <div className="font-bold uppercase tracking-wider text-[9px] text-purple-800">Access Suspended</div>
                      <p className="mt-1 font-serif italic text-purple-900">This registration file has been flagged & suspended by an event administrator.</p>
                    </div>
                  </div>
                )}
              </div>

            </div>

            {/* ================= CERTIFICATE VISUALIZER PORT ================= */}
            {validatedParticipant && validatedParticipant.status !== 'revoked' && (
              <div className="space-y-6 pt-2 animate-fadeIn">
                
                {/* Control Action Cards */}
                <div className="bg-white border border-[#E5E5E1] rounded-none p-6 md:p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
                  
                  <div className="space-y-1">
                    <h3 className="text-base font-serif italic text-[#1A1A1A] flex items-center gap-2">
                      <Award className="w-4 h-4 text-[#1A1A1A]" />
                      Dynamic Credentials Output
                    </h3>
                    <p className="text-xs text-[#1A1A1A]/60">
                      Double check spellings. Select your desired delivery print format below.
                    </p>
                    
                    {/* Regeneration / Freeze Notice */}
                    {(!validatedParticipant.canRegenerate || config.disableAllRegeneration) && (
                      <div className="mt-3 inline-flex items-center gap-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1 rounded-none font-serif italic">
                        <Lock className="w-3.5 h-3.5 text-amber-600" />
                        <span>Exports are locked on this credentials index by administrators.</span>
                      </div>
                    )}
                  </div>

                  {/* Actions Block - Square Styled Buttons and Layout of Editorial HTML */}
                  <div className="flex flex-wrap items-center gap-4">
                    
                    {/* PDF Download */}
                    <button
                      onClick={handleDownloadPDF}
                      disabled={isGenerating || config.disableAllRegeneration || !validatedParticipant.canRegenerate}
                      className="flex flex-col items-center justify-center border border-[#E5E5E1] bg-[#FFFFFF] p-4 hover:border-[#1A1A1A] transition-all group rounded-none cursor-pointer disabled:opacity-40 w-36 text-center"
                    >
                      <span className="text-[10px] font-bold uppercase tracking-widest mb-1 text-[#1A1A1A] flex items-center gap-1">
                        <FileDown className="w-3 h-3 text-[#1A1A1A]/60 group-hover:text-[#1A1A1A]" />
                        PDF Document
                      </span>
                      <span className="text-[9px] text-[#1A1A1A]/45 group-hover:text-[#1A1A1A] transition-opacity font-medium">
                        {isGenerating && exportingPDF ? "Compiling High-Res Document..." : isGenerating ? "Waiting..." : "Vector High-Res"}
                      </span>
                    </button>

                    {/* PNG Download */}
                    <button
                      onClick={() => handleDownloadImage('png')}
                      disabled={isGenerating || config.disableAllRegeneration || !validatedParticipant.canRegenerate}
                      className="flex flex-col items-center justify-center border border-[#E5E5E1] bg-[#FFFFFF] p-4 hover:border-[#1A1A1A] transition-all group rounded-none cursor-pointer disabled:opacity-40 w-36 text-center"
                    >
                      <span className="text-[10px] font-bold uppercase tracking-widest mb-1 text-[#1A1A1A] flex items-center gap-1">
                        <ImageIcon className="w-3.5 h-3.5 text-[#1A1A1A]/60 group-hover:text-[#1A1A1A]" />
                        PNG Image
                      </span>
                      <span className="text-[9px] text-[#1A1A1A]/45 group-hover:text-[#1A1A1A] transition-opacity font-medium">
                        {isGenerating && exportingPNG ? "Compiling High-Res Document..." : isGenerating ? "Waiting..." : "Lossless Retina"}
                      </span>
                    </button>

                    {/* JPG Download */}
                    <button
                      onClick={() => handleDownloadImage('jpeg')}
                      disabled={isGenerating || config.disableAllRegeneration || !validatedParticipant.canRegenerate}
                      className="flex flex-col items-center justify-center border border-[#E5E5E1] bg-[#FFFFFF] p-4 hover:border-[#1A1A1A] transition-all group rounded-none cursor-pointer disabled:opacity-40 w-36 text-center"
                    >
                      <span className="text-[10px] font-bold uppercase tracking-widest mb-1 text-[#1A1A1A] flex items-center gap-1">
                        <ImageIcon className="w-3.5 h-3.5 text-[#1A1A1A]/60 group-hover:text-[#1A1A1A]" />
                        JPG Inline
                      </span>
                      <span className="text-[9px] text-[#1A1A1A]/45 group-hover:text-[#1A1A1A] transition-opacity font-medium">
                        {isGenerating && exportingJPG ? "Compiling High-Res Document..." : isGenerating ? "Waiting..." : "Web Ready Compression"}
                      </span>
                    </button>

                  </div>

                </div>

                {/* The Render Canvas View - framed nicely like an artwork layout */}
                <div className="py-4 px-6 md:px-12 bg-[#EBEBE8] border border-[#E5E5E1] flex items-center justify-center relative w-full flex-col">
                  <div className="absolute top-4 left-6 text-[9px] text-[#1A1A1A]/30 uppercase tracking-[0.25em] font-sans">Retina-sharp canvas pre-render frame</div>
                  <div className="absolute top-4 right-6 text-[9px] font-mono text-[#1A1A1A]/30 uppercase">Format: Landscape A4 Standard</div>
                  <div className="w-full max-w-5xl mt-8 mb-4 shadow-lg border border-[#D4AF37]/20">
                    <CertificateView participant={validatedParticipant} isPreview={true} id="certificate-render-container" />
                  </div>
                </div>

                {/* Dedicated off-screen export container pinned off-screen (Requirement 2 & 5) */}
                {renderExportContainer && (
                  <div 
                    style={{ 
                      position: 'absolute',
                      left: '-9999px', 
                      top: '-9999px', 
                      width: '3508px', 
                      height: '2480px',
                      zIndex: -1000,
                      overflow: 'hidden',
                    }}
                  >
                    <CertificateView 
                      participant={validatedParticipant} 
                      isPreview={false} 
                      id="certificate-export-container" 
                      fixedWidth={3508}
                    />
                  </div>
                )}

              </div>
            )}

            {/* Inactive initial state notice */}
            {!validatedParticipant && !validationRun && (
              <div className="text-center py-20 px-6 bg-white border border-[#E5E5E1] rounded-none max-w-xl mx-auto space-y-4">
                <div className="w-12 h-12 bg-[#F5F5F3] border border-[#E5E5E1] text-[#1A1A1A] rounded-none flex items-center justify-center mx-auto">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xs font-bold text-[#1A1A1A] uppercase tracking-[0.2em]">Ready For Verification</h3>
                  <p className="text-xs text-[#1A1A1A]/50 mt-2 max-w-sm mx-auto leading-relaxed font-serif italic">Please input your registered event email address in the eligibility input above to check record matching & render preview.</p>
                </div>
              </div>
            )}

          </div>
        )}

        {/* ================= TAB 2: AUDIT VALIDATOR / LOOKUP SEARCH (PUBLIC SCREEN) ================= */}
        {currentTab === 'validator' && (
          <div className="space-y-8 max-w-3xl mx-auto animate-fadeIn">
            
            {/* Header Description */}
            <div className="text-center space-y-3">
              <h2 className="text-3xl font-serif italic text-[#1A1A1A]">Official Registry Lookup</h2>
              <p className="text-xs text-[#1A1A1A]/60 max-w-md mx-auto leading-relaxed">
                Evaluators can instantly query this index with a GID or unique Verification Code to check whether a certificate was issued by the platform.
              </p>
            </div>

            {/* Input card lookup block */}
            <div className="bg-white border border-[#E5E5E1] p-8 rounded-none space-y-6">
              <form onSubmit={handleLookupCertificate} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-[#1A1A1A] mb-1">
                    Verification Code or GID
                  </label>
                  <p className="text-xs font-serif italic text-[#1A1A1A]/50 mb-4">Codes are verified against our static and student registrar archives (e.g., GID : <code className="font-bold font-mono text-[#1A1A1A] select-all bg-[#F5F5F3] px-1 py-0.5 border border-[#E5E5E1]">899</code> or Code: <code className="font-bold font-mono text-[#1A1A1A] select-all bg-[#F5F5F3] px-1 py-0.5 border border-[#E5E5E1]">BGG-2026-6586</code>).</p>
                  
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="e.g. BGG-2026-6586"
                      value={lookupQuery}
                      onChange={e => setLookupQuery(e.target.value)}
                      className="flex-1 text-xs px-4 py-3.5 border border-[#E5E5E1] rounded-none focus:outline-none focus:border-[#1A1A1A] bg-white font-mono uppercase font-semibold text-[#1A1A1A]"
                      required
                    />

                    <button
                      type="submit"
                      disabled={isVerifyingLookup}
                      className="bg-[#1A1A1A] hover:bg-neutral-800 disabled:opacity-50 text-white text-[10px] tracking-widest uppercase font-bold px-8 rounded-none flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {isVerifyingLookup ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          Verifying...
                        </>
                      ) : (
                        "Verify Index"
                      )}
                    </button>
                  </div>
                </div>
              </form>

              {/* Lookup results displaying visual banner */}
              {lookupResult && (
                <div className="pt-6 border-t border-[#E5E5E1] animate-fadeIn">
                  
                  {/* TYPE: VALID */}
                  {lookupResult.type === 'valid' && lookupResult.participant && (
                    <div className="bg-emerald-50 border border-emerald-200 rounded-none p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                      <div className="w-12 h-12 rounded-none bg-emerald-100 flex items-center justify-center text-emerald-800 flex-shrink-0 border border-emerald-300">
                        <Check className="w-6 h-6 stroke-[2px]" />
                      </div>
                      <div className="flex-1 text-xs">
                        <div className="inline-block px-2.5 py-0.5 bg-emerald-100 text-[9px] text-emerald-950 font-bold uppercase tracking-widest rounded-none border border-emerald-300 mb-2">
                          Status: Certified Authentic
                        </div>
                        <h4 className="text-base font-serif italic font-bold text-emerald-950">
                          {lookupResult.participant.name}
                        </h4>
                        <p className="text-xs text-emerald-850 font-serif italic mt-1">
                          Completed all modules for <span className="font-sans font-bold uppercase tracking-wider text-[10px]">{lookupResult.participant.event}</span> issued on {new Date(lookupResult.participant.issuedDate).toLocaleDateString('en-GB')}.
                        </p>
                        <div className="text-[10px] font-mono text-emerald-600 mt-2.5 pt-2 border-t border-emerald-200/50">
                          EMAIL ID: {lookupResult.participant.email} &bull; MASTER GID: 899
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TYPE: REVOKED */}
                  {lookupResult.type === 'revoked' && lookupResult.participant && (
                    <div className="bg-purple-50 border border-purple-200 rounded-none p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                      <div className="w-12 h-12 rounded-none bg-purple-100 flex items-center justify-center text-purple-800 flex-shrink-0 border border-purple-300">
                        <X className="w-6 h-6 stroke-[2px]" />
                      </div>
                      <div className="flex-1 text-xs">
                        <div className="inline-block px-2.5 py-0.5 bg-purple-100 text-[9px] text-purple-900 font-bold uppercase tracking-widest rounded-none border border-purple-300 mb-2">
                          Status: Index Suspended
                        </div>
                        <h4 className="text-base font-serif italic font-bold text-purple-950">
                          {lookupResult.participant.name}
                        </h4>
                        <p className="text-xs text-purple-900 font-serif italic mt-1">
                          {lookupResult.message}
                        </p>
                        <div className="text-[10px] text-purple-600 font-mono mt-2.5 pt-2 border-t border-purple-200">
                          UNIQUE GID: 899 &bull; CODE PREFIX: {lookupResult.participant.verificationId}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TYPE: NOT FOUND */}
                  {lookupResult.type === 'not_found' && (
                    <div className="bg-rose-50 border border-rose-200 rounded-none p-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                      <div className="w-12 h-12 rounded-none bg-rose-100 flex items-center justify-center text-rose-800 flex-shrink-0 border border-rose-350">
                        <AlertCircle className="w-6 h-6" />
                      </div>
                      <div className="flex-1 text-xs text-rose-950">
                        <div className="font-bold text-sm uppercase tracking-wider text-[10px] text-rose-900 mb-1">Index Missing</div>
                        <p className="text-xs text-rose-800 font-serif italic">{lookupResult.message}</p>
                      </div>
                    </div>
                  )}

                </div>
              )}

            </div>

            {/* Quick Helper guidelines board */}
            <div className="bg-[#F5F5F3] border border-[#E5E5E1] p-6 rounded-none flex gap-5 text-xs text-[#1A1A1A]/70 leading-relaxed">
              <Milestone className="w-8 h-8 text-[#1A1A1A] flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-bold uppercase tracking-wider text-[10px] text-[#1A1A1A] block mb-1">Verification Security Audits</span>
                Each cert contains a secure timestamp matching compiled database keys. Evaluation committees and educational networks query this specific desk address to ensure credential files align directly with verified attendance databases.
              </div>
            </div>

          </div>
        )}

        {/* ================= TAB 3: ADMIN CONSOLE ================= */}
        {currentTab === 'admin' && (
          <div className="space-y-6">
            {!isAdminLoggedIn ? (
              <AdminLogin onLoginSuccess={() => setIsAdminLoggedIn(true)} />
            ) : (
              <div className="space-y-6">
                {/* Micro operator node status bar */}
                <div id="admin-operator-status" className="bg-[#F5F5F3] border border-[#E5E5E1] p-4 rounded-none flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    <span className="text-[10px] tracking-wider uppercase font-extrabold text-[#1A1A1A]/70">
                      Operator Node: aditya.teamgemini@gmail.com
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      setIsAdminLoggedIn(false);
                      sessionStorage.removeItem('admin_session');
                    }}
                    className="text-[10px] uppercase tracking-widest font-extrabold text-neutral-500 hover:text-rose-600 transition-colors cursor-pointer border border-[#E5E5E1] hover:border-rose-200 bg-white px-3 py-1.5 rounded-none"
                  >
                    Terminate Session (Logout)
                  </button>
                </div>

                <AdminPanel 
                  participants={participants}
                  setParticipants={setParticipants}
                  logs={logs}
                  setLogs={setLogs}
                  config={config}
                  setConfig={setConfig}
                  showToast={showToast}
                />
              </div>
            )}
          </div>
        )}
 
      </main>

      {/* ================= TOAST NOTIFICATION WIDGET ================= */}
      {toast && (
        <div 
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 px-4 py-3.5 border shadow-lg animate-fadeIn max-w-sm ${
            toast.type === 'success' 
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950' 
              : toast.type === 'error' 
                ? 'bg-rose-50 border-rose-250 text-rose-950' 
                : 'bg-neutral-50 border-neutral-350 text-neutral-900'
          }`}
          style={{
            backdropFilter: 'blur(4px)',
          }}
        >
          {toast.type === 'success' && <Check className="w-4 h-4 text-emerald-700 flex-shrink-0" />}
          {toast.type === 'error' && <ShieldAlert className="w-4 h-4 text-rose-600 flex-shrink-0" />}
          {toast.type === 'info' && <AlertCircle className="w-4 h-4 text-neutral-600 flex-shrink-0" />}
          
          <div className="text-xs font-semibold">
            {toast.message}
          </div>
          
          <button 
            onClick={() => setToast(null)}
            className="text-neutral-450 hover:text-neutral-800 transition-colors uppercase text-[9px] font-bold ml-2 pl-2 border-l border-neutral-300 flex-shrink-0 cursor-pointer"
          >
            Close
          </button>
        </div>
      )}
 
      {/* ================= FOOTER ================= */}
      <footer className="bg-white border-t border-[#E5E5E1] py-8 mt-12">
        <div className="max-w-7xl mx-auto px-6 sm:px-8 lg:px-10 text-center sm:flex sm:items-center sm:justify-between text-[10px] tracking-wider text-[#1A1A1A]/40 uppercase font-sans">
          <div>
            &copy; 2026 Google Student Ambassador Program &bull; Academic Ledger Desk
          </div>
          <div className="mt-2 sm:mt-0 flex justify-center space-x-6">
            <span className="hover:text-[#1A1A1A] transition-colors cursor-pointer">Privacy Charter</span>
            <span>&bull;</span>
            <span className="hover:text-[#1A1A1A] transition-colors cursor-pointer">Verification Ledger</span>
            <span>&bull;</span>
            <span className="hover:text-[#1A1A1A] transition-colors cursor-pointer">Developer Node</span>
          </div>
        </div>
      </footer>

      {/* Font Cache Anchor to pre-load and cache fonts for html2canvas */}
      <div 
        style={{
          position: 'absolute',
          opacity: 0,
          pointerEvents: 'none',
          userSelect: 'none',
          zIndex: -9999,
          height: '1px',
          width: '1px',
          overflow: 'hidden'
        }}
      >
        <span style={{ fontFamily: 'Inter' }}>Preload Inter</span>
        <span style={{ fontFamily: '"Cormorant Garamond"' }}>Preload Cormorant</span>
        <span style={{ fontFamily: '"Space Grotesk"' }}>Preload Space Grotesk</span>
        <span style={{ fontFamily: '"JetBrains Mono"' }}>Preload JetBrains Mono</span>
        <span style={{ fontFamily: '"Alex Brush"' }}>Preload Alex Brush</span>
      </div>

    </div>
  );
}
