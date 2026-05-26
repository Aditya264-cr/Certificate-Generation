import React, { useState } from 'react';
import { Participant, ActivityLog, CertificateConfig } from '../types';
import { 
  UserCheck, 
  Trash2, 
  Plus, 
  Search, 
  History, 
  Sliders, 
  FileSpreadsheet,
  Ban,
  ShieldAlert,
  Calendar,
  CheckCircle,
  ToggleLeft,
  ToggleRight,
  UserX
} from 'lucide-react';

interface AdminPanelProps {
  participants: Participant[];
  setParticipants: React.Dispatch<React.SetStateAction<Participant[]>>;
  logs: ActivityLog[];
  setLogs: React.Dispatch<React.SetStateAction<ActivityLog[]>>;
  config: CertificateConfig;
  setConfig: React.Dispatch<React.SetStateAction<CertificateConfig>>;
  showToast: (message: string, type: 'success' | 'error' | 'info') => void;
}

export const AdminPanel: React.FC<AdminPanelProps> = ({
  participants,
  setParticipants,
  logs,
  setLogs,
  config,
  setConfig,
  showToast,
}) => {
  const [activeTab, setActiveTab] = useState<'approved' | 'logs' | 'settings'>('approved');
  
  // States for adding a new participant manually
  const [newParticipantName, setNewParticipantName] = useState('');
  const [newParticipantEmail, setNewParticipantEmail] = useState('');
  const [customGid, setCustomGid] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // CSV Import States
  const [importSummary, setImportSummary] = useState<{ total: number; success: number; duplicates: number; failed: number } | null>(null);
  const [isProcessingCSV, setIsProcessingCSV] = useState(false);
  const [isSavingManual, setIsSavingManual] = useState(false);

  // Search filter
  const [searchQuery, setSearchQuery] = useState('');

  // Action filter for logs
  const [logActionFilter, setLogActionFilter] = useState<string>('all');

  // Handle addition of a new participant
  const handleAddParticipant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newParticipantName || !newParticipantEmail) {
      setErrorMsg('Please enter both name and email.');
      return;
    }

    const emailLower = newParticipantEmail.trim().toLowerCase();
    
    // Standard RFC-compliant format regex check before running lookup
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(emailLower)) {
      setErrorMsg('Please enter a valid structured email address.');
      return;
    }

    const emailExists = participants.some(p => p.email.toLowerCase() === emailLower);
    if (emailExists) {
      setErrorMsg('A participant with this email is already registered.');
      return;
    }

    setIsSavingManual(true);
    await new Promise(r => setTimeout(r, 400));

    const randomSuffix = Math.floor(1000 + Math.random() * 9000);
    const newParticipant: Participant = {
      id: customGid.trim() || `GID-${randomSuffix}`,
      name: newParticipantName.trim(),
      email: emailLower,
      event: config.eventTitle,
      issuedDate: new Date().toISOString().split('T')[0],
      verificationId: `${config.gidPrefix}-${randomSuffix}`,
      status: 'approved',
      canRegenerate: true,
    };

    setParticipants(prev => [newParticipant, ...prev]);
    
    // Add activity log
    const newLog: ActivityLog = {
      id: `log-${Date.now()}-${Math.floor(Math.random() * 1000000)}`,
      timestamp: new Date().toISOString(),
      participantName: newParticipant.name,
      emailId: newParticipant.email,
      action: 'verify',
      status: 'success',
      details: `Admin added participant manually. GID: ${newParticipant.id}, Verification ID: ${newParticipant.verificationId}`
    };
    setLogs(prev => [newLog, ...prev]);

    setNewParticipantName('');
    setNewParticipantEmail('');
    setCustomGid('');
    setErrorMsg('');
    setIsSavingManual(false);
    showToast(`Approved registration for ${newParticipant.name}.`, "success");
  };

  // Toggles the comma-separated line for CSV parsing
  const parseCSVLine = (line: string): string[] => {
    const result = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === '"') {
        inQuotes = !inQuotes;
      } else if (char === ',' && !inQuotes) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
    result.push(current.trim());
    return result.map(cell => cell.replace(/^"(.*)"$/, '$1').trim());
  };

  // CSV Import Logic
  const handleCSVUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessingCSV(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      // simulate computational delay for a beautiful smooth visual flow
      await new Promise(r => setTimeout(r, 700));

      try {
        const text = event.target?.result as string;
        if (!text) {
          showToast("Selected CSV is empty.", "error");
          return;
        }

        const lines = text.split(/\r?\n/).map(line => line.trim()).filter(line => line.length > 0);
        if (lines.length <= 1) {
          showToast("Selected CSV contains no participant records index (only header or empty).", "error");
          return;
        }

        const headers = parseCSVLine(lines[0]);
        
        // Case-insensitive, trim-resilient header match functions
        const headerMatchFullName = (h: string) => {
          const s = h.trim().toLowerCase();
          return s === 'full name' || s === 'name' || s === 'participant name' || s === 'guest' || s === 'username' ||
                 /full\s*name|participant\s*name|^name$|^guest$|^username$/i.test(s);
        };

        const headerMatchEmailId = (h: string) => {
          const s = h.trim().toLowerCase();
          return s === 'email id' || s === 'email' || s === 'mail id' || s === 'email address' || s === 'email_id' ||
                 /email\s*id|mail\s*id|email\s*address|email_id|^email$/i.test(s);
        };

        const headerMatchRegistrationId = (h: string) => {
          const s = h.trim().toLowerCase();
          return s === 'registration id' || s === 'id' || s === 'gid' || s === 'reg id' || s.includes('registration id') || s.includes('reg id') || /reg(istration)?\s*id|guest\s*id|^id$|^gid$/i.test(s);
        };

        const headerMatchStatus = (h: string) => {
          const s = h.trim().toLowerCase();
          return s === 'status' || s === 'access status' || s === 'certificate access status' || s === 'approved' || s === 'active' || s.includes('status') || s.includes('access') || /status|access/i.test(s);
        };

        const nameIdx = headers.findIndex(headerMatchFullName);
        const emailIdx = headers.findIndex(headerMatchEmailId);
        const regIdIdx = headers.findIndex(headerMatchRegistrationId);
        const statusIdx = headers.findIndex(headerMatchStatus);

        // Resilient Fallbacks if headers were not explicitly identified
        let finalNameIdx = nameIdx;
        let finalEmailIdx = emailIdx;
        
        if (finalNameIdx === -1) {
          finalNameIdx = finalEmailIdx === 0 ? 1 : 0;
        }
        if (finalEmailIdx === -1) {
          finalEmailIdx = finalNameIdx === 1 ? 0 : 1;
        }

        let total = 0;
        let success = 0;
        let duplicates = 0;
        let failed = 0;

        const importedParticipants: Participant[] = [];
        const newLogs: ActivityLog[] = [];

        // Skip index 0 (header row)
        for (let i = 1; i < lines.length; i++) {
          try {
            total++;
            const row = parseCSVLine(lines[i]);
            
            if (!row || row.length === 0) {
              failed++;
              continue;
            }

            // Isolate ONLY the mapped Name and Email values, completely discarding other columns
            const fullNameVal = (finalNameIdx !== -1 && finalNameIdx < row.length) ? row[finalNameIdx]?.trim() : undefined;
            const emailVal = (finalEmailIdx !== -1 && finalEmailIdx < row.length) ? row[finalEmailIdx]?.trim() : undefined;

            if (!fullNameVal || !emailVal) {
              failed++;
              continue;
            }

            const emailLower = emailVal.toLowerCase();

            // Standard RFC-compliant format regex check before running lookup
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(emailLower)) {
              failed++;
              continue;
            }

            // Prevent exact email duplicates from both system state and imported collection
            const isDuplicateInState = participants.some(p => p.email.toLowerCase() === emailLower);
            const isDuplicateInImport = importedParticipants.some(p => p.email.toLowerCase() === emailLower);

            if (isDuplicateInState || isDuplicateInImport) {
              duplicates++;
              continue;
            }

            // Access status mapping, defaults to approved ("ACTIVE")
            let statusResult: 'approved' | 'revoked' = 'approved';
            let accessResult = true;

            if (statusIdx !== -1 && statusIdx < row.length) {
              const statusVal = row[statusIdx]?.trim();
              if (statusVal) {
                const val = statusVal.toLowerCase();
                if (val.includes('revok') || val.includes('block') || val.includes('deni') || val.includes('dis') || val === '0' || val === 'no' || val === 'false') {
                  statusResult = 'revoked';
                  accessResult = false;
                }
              }
            }

            // Auto-generate fresh verification strings and identifiers using our timestamp pattern if absent
            const timestampPatternId = Date.now().toString().slice(-4) + Math.floor(10 + Math.random() * 90);
            const gid = (regIdIdx !== -1 && regIdIdx < row.length && row[regIdIdx]?.trim()) || `GID-${timestampPatternId}`;
            const currentYear = new Date().getFullYear();
            const verificationId = `${config.gidPrefix}-${currentYear}-${Math.floor(1000 + Math.random() * 9000)}`;

            const newParticipant: Participant = {
              id: gid,
              name: fullNameVal,
              email: emailLower,
              event: config.eventTitle,
              issuedDate: new Date().toISOString().split('T')[0],
              verificationId: verificationId,
              status: statusResult,
              canRegenerate: accessResult,
            };

            importedParticipants.push(newParticipant);
            success++;

            // Log entry creation
            newLogs.push({
              id: `log-import-${Date.now()}-${i}-${Math.floor(Math.random() * 1000000)}`,
              timestamp: new Date().toISOString(),
              participantName: newParticipant.name,
              emailId: newParticipant.email,
              action: 'verify',
              status: 'success',
              details: `Imported participant via CSV. GID: ${newParticipant.id}, Access status: ${newParticipant.status.toUpperCase()}`,
            });

          } catch (rowErr) {
            console.error("Individual row parsing failure:", rowErr);
            failed++;
          }
        }

        if (success > 0) {
          setParticipants(prev => [...importedParticipants, ...prev]);
          setLogs(prev => [...newLogs, ...prev]);
          showToast(`Successfully registered ${success} participants via CSV.`, "success");
        } else {
          showToast("No new eligible records found in CSV.", "info");
        }

        if (failed > 0) {
          showToast(`${failed} malformed/invalid record(s) were automatically omitted.`, "error");
        }

        setImportSummary({ total, success, duplicates, failed });
        
        // Auto fade summary details
        setTimeout(() => {
          setImportSummary(null);
        }, 12000);

      } catch (err) {
        console.error(err);
        showToast("Fatal error discovered during CSV digestion loop.", "error");
      } finally {
        setIsProcessingCSV(false);
      }
    };
    reader.onerror = () => {
      showToast("Selected file could not be read cleanly.", "error");
      setIsProcessingCSV(false);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Toggle participant registration status (Approved/Revoked)
  const toggleParticipantStatus = (participantEmail: string) => {
    let newStatus: 'approved' | 'revoked' = 'approved';
    let participantName = '';

    setParticipants(prev => {
      const pIndex = prev.findIndex(p => p.email === participantEmail);
      if (pIndex === -1) return prev;
      newStatus = prev[pIndex].status === 'approved' ? 'revoked' : 'approved';
      participantName = prev[pIndex].name;

      return prev.map(p => {
        if (p.email === participantEmail) {
          return { ...p, status: newStatus };
        }
        return p;
      });
    });

    if (participantName) {
      const newLog: ActivityLog = {
        id: `log-${Date.now()}-${Math.floor(Math.random() * 1000000)}`,
        timestamp: new Date().toISOString(),
        participantName: participantName,
        emailId: participantEmail,
        action: 'revocation_change',
        status: newStatus === 'approved' ? 'success' : 'revoked',
        details: `Admin updated participant status to ${newStatus.toUpperCase()}`
      };
      setLogs(logPrev => [newLog, ...logPrev]);
    }
  };

  // Toggle participant regeneration
  const toggleParticipantRegenerate = (participantEmail: string) => {
    let nextVal = true;
    let participantName = '';

    setParticipants(prev => {
      const pIndex = prev.findIndex(p => p.email === participantEmail);
      if (pIndex === -1) return prev;
      nextVal = !prev[pIndex].canRegenerate;
      participantName = prev[pIndex].name;

      return prev.map(p => {
        if (p.email === participantEmail) {
          return { ...p, canRegenerate: nextVal };
        }
        return p;
      });
    });

    if (participantName) {
      const newLog: ActivityLog = {
        id: `log-${Date.now()}-${Math.floor(Math.random() * 1000000)}`,
        timestamp: new Date().toISOString(),
        participantName: participantName,
        emailId: participantEmail,
        action: 'revocation_change',
        status: nextVal ? 'success' : 'failed',
        details: `Admin toggled individual regeneration: ${nextVal ? 'ENABLED' : 'DISABLED'}`
      };
      setLogs(logPrev => [newLog, ...logPrev]);
    }
  };

  // Delete participant
  const handleDeleteParticipant = (participant: Participant) => {
    if (confirm(`Are you sure you want to remove ${participant.name} from registrations?`)) {
      setParticipants(prev => prev.filter(p => p.email !== participant.email));
      const newLog: ActivityLog = {
        id: `log-${Date.now()}-${Math.floor(Math.random() * 1000000)}`,
        timestamp: new Date().toISOString(),
        participantName: participant.name,
        emailId: participant.email,
        action: 'failed_attempt',
        status: 'failed',
        details: `Admin removed participant from approved database.`
      };
      setLogs(prev => [newLog, ...prev]);
    }
  };

  // Clear all logs
  const handleClearLogs = () => {
    if (confirm('Are you sure you want to clear the logs history?')) {
      setLogs([]);
    }
  };

  // Export audit logs as CSV
  const handleExportLogsCSV = () => {
    if (logs.length === 0) {
      showToast("No log records available to export.", "error");
      return;
    }
    const headers = ['Timestamp', 'Participant Name', 'Email Address', 'Action', 'Status', 'Details', 'Download Type', 'Device Info'];
    const rows = logs.map(l => [
      new Date(l.timestamp).toLocaleString(),
      l.participantName,
      l.emailId,
      l.action,
      l.status,
      l.details.replace(/"/g, '""'),
      l.downloadType || 'N/A',
      l.deviceInfo || 'N/A'
    ]);
    
    const csvContent = [headers, ...rows]
      .map(e => e.map(val => `"${val}"`).join(","))
      .join("\n");
      
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `System_Audit_Logs_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Operational logs downloaded as CSV spreadsheet.", "success");
  };

  // Export approved participants register as CSV
  const handleExportParticipantsCSV = () => {
    if (participants.length === 0) {
      showToast("No participant records available to export.", "error");
      return;
    }
    const headers = ['Registration ID', 'Full Name', 'Email ID', 'Event', 'Issued Date', 'Verification ID', 'Certificate Access Status'];
    const rows = participants.map(p => [
      p.id,
      p.name,
      p.email,
      p.event,
      p.issuedDate,
      p.verificationId,
      p.status === 'approved' ? 'approved' : 'revoked'
    ]);

    const csvContent = [headers, ...rows]
      .map(e => e.map(val => `"${val}"`).join(","))
      .join("\n");

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `Approved_Participants_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Registrant index ledger downloaded as CSV spreadsheet.", "success");
  };

  // Filter participants
  const filteredParticipants = participants.filter(p => {
    const query = searchQuery.toLowerCase();
    return (
      p.name.toLowerCase().includes(query) ||
      p.email.toLowerCase().includes(query) ||
      p.id.toLowerCase().includes(query) ||
      p.verificationId.toLowerCase().includes(query)
    );
  });

  return (
    <div className="bg-white border border-[#E5E5E1] rounded-none shadow-sm overflow-hidden animate-fadeIn" id="admin-dashboard">
      {/* Panel Header */}
      <div className="bg-[#1A1A1A] text-white p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-5 border-b border-[#E5E5E1]">
        <div>
          <h2 className="text-xl font-serif italic tracking-tight flex items-center gap-2 text-white">
            <UserCheck className="w-5 h-5 text-white/80" />
            Certificate Administration System
          </h2>
          <p className="text-[10px] uppercase tracking-widest text-[#F9F9F7]/70 mt-1 font-sans">
            Registrar Ledger &bull; Database Nodes &bull; Access Audit
          </p>
        </div>

        {/* Navigation Tabs - Editorial Square Style */}
        <div className="flex bg-[#2D2D2A] p-1 rounded-none border border-[#444] self-start md:self-center">
          <button
            onClick={() => setActiveTab('approved')}
            className={`px-3 py-1.5 rounded-none text-[9px] font-bold uppercase tracking-wider cursor-pointer transition-colors duration-150 flex items-center gap-1.5 ${
              activeTab === 'approved' 
                ? 'bg-[#F9F9F7] text-[#1A1A1A] shadow' 
                : 'text-neutral-350 hover:text-white hover:bg-neutral-800'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Approved Registrar ({participants.length})
          </button>
          
          <button
            onClick={() => setActiveTab('logs')}
            className={`px-3 py-1.5 rounded-none text-[9px] font-bold uppercase tracking-wider cursor-pointer transition-colors duration-150 flex items-center gap-1.5 ${
              activeTab === 'logs' 
                ? 'bg-[#F9F9F7] text-[#1A1A1A] shadow' 
                : 'text-neutral-350 hover:text-white hover:bg-neutral-800'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Audit Logs ({logs.length})
          </button>

          <button
            onClick={() => setActiveTab('settings')}
            className={`px-3 py-1.5 rounded-none text-[9px] font-bold uppercase tracking-wider cursor-pointer transition-colors duration-150 flex items-center gap-1.5 ${
              activeTab === 'settings' 
                ? 'bg-[#F9F9F7] text-[#1A1A1A] shadow' 
                : 'text-neutral-350 hover:text-white hover:bg-neutral-800'
            }`}
          >
            <Sliders className="w-3.5 h-3.5" />
            System Controls
          </button>
        </div>
      </div>

      <div className="p-6 md:p-8">
        {/* ================= TAB 1: APPROVED REGISTRAR ================= */}
        {activeTab === 'approved' && (
          <div className="space-y-6">
            
            {/* CSV Import Alert Feedback Banner */}
            {importSummary && (
              <div className="bg-emerald-50 border border-emerald-200 p-5 rounded-none text-emerald-900 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 animate-fadeIn">
                <div className="space-y-1">
                  <div className="font-serif italic font-bold text-sm tracking-tight">CSV Batch Import Summary Complete</div>
                  <p className="text-xs text-emerald-850">
                    A total of <strong className="text-emerald-900 font-sans">{importSummary.total}</strong> records were scanned from the file.
                  </p>
                  <div className="flex flex-wrap gap-4 text-[10px] uppercase font-bold tracking-wider mt-2 pt-2 border-t border-emerald-200">
                    <span className="text-emerald-700">✓ Successful: {importSummary.success}</span>
                    <span className="text-amber-700">⚠ Duplicate Emails Skipped: {importSummary.duplicates}</span>
                    <span className="text-rose-700">✗ Failed/Corrupted Rows: {importSummary.failed}</span>
                  </div>
                </div>
                <button 
                  onClick={() => setImportSummary(null)}
                  className="px-3 py-1.5 text-[9px] font-bold tracking-widest uppercase bg-emerald-800 hover:bg-emerald-900 border border-transparent text-white rounded-none cursor-pointer transition-colors"
                >
                  Dismiss Summary
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              
              {/* Form columns block */}
              <div className="lg:col-span-1 space-y-6">
                
                {/* Manual Registrar Form */}
                <div className="bg-[#F5F5F3] p-6 border border-[#E5E5E1] rounded-none">
                  <h3 className="text-xs font-bold text-[#1A1A1A] mb-4 flex items-center gap-1.5 uppercase tracking-wider">
                    <Plus className="w-4 h-4 text-[#1A1A1A]" />
                    Pre-approve Registrant
                  </h3>
                  
                  <form onSubmit={handleAddParticipant} className="space-y-4">
                    <div>
                      <label className="block text-[10px] uppercase tracking-wider font-bold text-[#1A1A1A]/70 mb-1">Participant Full Name *</label>
                      <input
                        type="text"
                        placeholder="e.g. Aditya Vishwas Patil"
                        value={newParticipantName}
                        onChange={e => setNewParticipantName(e.target.value)}
                        className="w-full text-xs px-3 py-2.5 border border-[#E5E5E1] rounded-none focus:outline-none focus:border-[#1A1A1A] bg-white font-serif italic"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-[10px] uppercase tracking-wider font-bold text-[#1A1A1A]/70 mb-1">Email Address *</label>
                      <input
                        type="email"
                        placeholder="e.g. patiladiv236@gmail.com"
                        value={newParticipantEmail}
                        onChange={e => setNewParticipantEmail(e.target.value)}
                        className="w-full text-xs px-3 py-2.5 border border-[#E5E5E1] rounded-none focus:outline-none focus:border-[#1A1A1A] bg-white font-serif italic"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider font-bold text-[#1A1A1A]/70 mb-1">Custom GID (Optional)</label>
                        <input
                          type="text"
                          placeholder="e.g. 899"
                          value={customGid}
                          onChange={e => setCustomGid(e.target.value)}
                          className="w-full text-xs px-3 py-2.5 border border-[#E5E5E1] rounded-none focus:outline-none focus:border-[#1A1A1A] bg-white font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] uppercase tracking-wider font-bold text-[#1A1A1A]/40 mb-1">Event Type</label>
                        <div className="text-[10px] font-bold text-[#1A1A1A]/70 px-2 py-2.5 border border-[#E5E5E1] rounded-none bg-white truncate">
                          {config.eventTitle}
                        </div>
                      </div>
                    </div>

                    {errorMsg && <p className="text-[11px] text-red-700 font-serif italic font-medium">{errorMsg}</p>}
                    {successMsg && <p className="text-[11px] text-green-700 font-serif italic font-medium">{successMsg}</p>}

                    <button
                      type="submit"
                      disabled={isSavingManual}
                      className="w-full bg-[#1A1A1A] hover:bg-neutral-800 disabled:opacity-50 text-white font-bold text-[10px] tracking-widest uppercase py-3 px-4 rounded-none flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {isSavingManual ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                          Processing...
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          Approve Registration
                        </>
                      )}
                    </button>
                  </form>
                </div>

                {/* CSV Import Module (Admin Control) */}
                <div className="bg-[#F5F5F3] p-6 border border-[#E5E5E1] rounded-none space-y-4">
                  <div>
                    <h3 className="text-xs font-bold text-[#1A1A1A] uppercase tracking-wider flex items-center gap-1.5">
                      <FileSpreadsheet className="w-4 h-4 text-[#1A1A1A]" />
                      Import Participants via CSV
                    </h3>
                    <p className="text-[10px] text-gray-500 font-serif italic mt-1 leading-normal">
                      Upload a spreadsheet roster of authorized participants to immediately batch update approvals.
                    </p>
                  </div>

                  {/* Drag drop layout zone */}
                  <div className={`border border-dashed border-gray-300 ${isProcessingCSV ? 'bg-neutral-50 border-neutral-400' : 'bg-white hover:border-[#1A1A1A]'} p-4 text-center cursor-pointer transition-colors relative flex flex-col items-center justify-center min-h-[90px]`}>
                    <input 
                      type="file" 
                      accept=".csv" 
                      disabled={isProcessingCSV}
                      onChange={handleCSVUpload}
                      className="absolute inset-0 opacity-0 cursor-pointer w-full h-full z-10 disabled:cursor-not-allowed"
                      title="Select a CSV file to upload"
                    />
                    {isProcessingCSV ? (
                      <>
                        <div className="w-5 h-5 border-2 border-[#1A1A1A] border-t-transparent rounded-full animate-spin mb-2"></div>
                        <span className="block text-[9px] uppercase font-bold tracking-widest text-[#1A1A1A]">
                          Processing Batch Records...
                        </span>
                      </>
                    ) : (
                      <>
                        <FileSpreadsheet className="w-6 h-6 text-[#1A1A1A]/55 mb-2 pointer-events-none" />
                        <span className="block text-[9px] uppercase font-bold tracking-wider text-[#1A1A1A]/70 pointer-events-none">
                          Drag & Drop or Click to Upload CSV
                        </span>
                        <span className="block text-[8px] text-neutral-400 mt-1 pointer-events-none">
                          Requires columns: Full Name, Email ID, Registration ID, Certificate Access Status
                        </span>
                      </>
                    )}
                  </div>

                  {/* Schema Info Sheet */}
                  <div className="bg-white px-3 py-2.5 border border-[#E5E5E1] font-mono text-[8px] text-gray-500 leading-normal">
                    <div className="text-[9px] uppercase font-bold tracking-wider text-black mb-1">Standard Spreadsheet Fields Layout:</div>
                    <div className="border-b border-gray-100 pb-1 flex justify-between">
                      <strong className="text-black">Column A:</strong> Full Name
                    </div>
                    <div className="border-b border-gray-100 py-1 flex justify-between">
                      <strong className="text-black">Column B:</strong> Email ID
                    </div>
                    <div className="border-b border-gray-100 py-1 flex justify-between">
                      <strong className="text-black">Column C:</strong> Registration ID
                    </div>
                    <div className="pt-1 flex justify-between">
                      <strong className="text-black">Column D:</strong> Certificate Access Status
                    </div>
                  </div>
                </div>

              </div>

              {/* Verified List and Search */}
              <div className="lg:col-span-2 space-y-4">
                
                {/* Search / Filter Section */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  {/* Search bar */}
                  <div className="relative flex-1">
                    <span className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-neutral-450">
                      <Search className="w-4 h-4" />
                    </span>
                    <input
                      type="text"
                      className="w-full text-xs pl-9 pr-4 py-2.5 border border-[#E5E5E1] rounded-none focus:outline-none focus:border-[#1A1A1A] bg-white font-serif italic"
                      placeholder="Search by registered name, email, verification prefix..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                    />
                  </div>

                  {/* Action buttons mapping */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleExportParticipantsCSV}
                      className="px-3 py-2 border border-[#E5E5E1] text-[#1A1A1A] hover:bg-neutral-50 font-bold text-[9px] uppercase tracking-wider rounded-none flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      title="Export Approved Registry as CSV"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5" />
                      Export Registrar
                    </button>
                    
                    <div className="text-[10px] uppercase tracking-widest text-[#1A1A1A]/60 font-bold whitespace-nowrap hidden sm:inline-block">
                      Showing <span className="font-sans text-xs text-[#1A1A1A]">{filteredParticipants.length}</span> of {participants.length} records
                    </div>
                  </div>
                </div>

                {/* Table structure - Crisp Editorial Borders */}
                <div className="border border-[#E5E5E1] rounded-none overflow-x-auto bg-white">
                  <table className="w-full text-left text-xs text-[#1A1A1A]/80">
                    <thead className="text-[9px] uppercase tracking-wider font-bold text-[#1A1A1A] bg-[#F5F5F3] border-b border-[#E5E5E1]">
                      <tr>
                        <th className="px-4 py-3.5">MASTER GID / Participant</th>
                        <th className="px-4 py-3.5">Event & Date</th>
                        <th className="px-4 py-3.5">Verification ID</th>
                        <th className="px-4 py-3.5 text-center">Ledger Status</th>
                        <th className="px-4 py-3.5 text-center">Allow Regen</th>
                        <th className="px-4 py-3.5 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E1] font-sans">
                      {filteredParticipants.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="text-center py-10 text-neutral-400 font-serif italic">
                            No matching participants found.
                          </td>
                        </tr>
                      ) : (
                        filteredParticipants.map(p => (
                          <tr key={p.email} className="hover:bg-[#F9F9F7] transition-colors">
                            <td className="px-4 py-3 max-w-[200px]">
                              <div className="font-semibold text-[#1A1A1A] truncate">
                                {p.name}
                              </div>
                              <div className="text-[10px] text-neutral-500 truncate mt-0.5">
                                {p.email}
                              </div>
                              <div className="inline-block px-1.5 py-0.5 bg-[#F5F5F3] border border-[#E5E5E1] text-[9px] text-[#1A1A1A]/80 font-mono mt-1 w-auto">
                                GID: {p.id}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-[11px]">
                              <div className="text-[#1A1A1A] font-medium truncate max-w-[130px]" title={p.event}>
                                {p.event}
                              </div>
                              <div className="text-neutral-400 text-[10px] mt-0.5 flex items-center gap-1">
                                <Calendar className="w-3 h-3 text-neutral-400" />
                                {p.issuedDate}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-mono text-[10px] text-[#1A1A1A]/80">
                              {p.verificationId}
                            </td>
                            
                            {/* APPROVED vs REVOKED */}
                            <td className="px-4 py-3 text-center">
                              <button
                                onClick={() => toggleParticipantStatus(p.email)}
                                title="Click to Toggle Status"
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-none text-[9px] font-bold uppercase tracking-wider cursor-pointer border ${
                                  p.status === 'approved'
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                                    : 'bg-rose-50 text-rose-800 border-rose-250 hover:bg-rose-100'
                                }`}
                              >
                                {p.status === 'approved' ? (
                                  <>
                                    <CheckCircle className="w-3 h-3 text-emerald-700" />
                                    Active
                                  </>
                                ) : (
                                  <>
                                    <UserX className="w-3 h-3 text-rose-700" />
                                    Revoked
                                  </>
                                )}
                              </button>
                            </td>

                            {/* REGENERATION PERMISSION */}
                            <td className="px-4 py-3 text-center">
                              <button
                                onClick={() => toggleParticipantRegenerate(p.email)}
                                title={p.canRegenerate ? "Disable certificate downloads for this user" : "Enable certificate downloads"}
                                className="text-neutral-500 hover:text-[#1A1A1A] font-medium cursor-pointer"
                              >
                                {p.canRegenerate ? (
                                  <span className="text-emerald-700 flex items-center justify-center gap-1">
                                    <ToggleRight className="w-6 h-6" />
                                  </span>
                                ) : (
                                  <span className="text-neutral-400 flex items-center justify-center gap-1">
                                    <ToggleLeft className="w-6 h-6" />
                                  </span>
                                )}
                              </button>
                            </td>

                            {/* ACTIONS */}
                            <td className="px-4 py-3 text-right">
                              <button
                                onClick={() => handleDeleteParticipant(p)}
                                className="p-1 px-2 text-neutral-400 hover:text-rose-700 rounded-none hover:bg-rose-50 border border-transparent hover:border-[#E5E5E1] cursor-pointer transition-all inline-flex items-center justify-center gap-1"
                                title="Delete Registration from Ledger"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* ================= TAB 2: AUDIT LOGS ================= */}
        {activeTab === 'logs' && (() => {
          const filteredLogs = logActionFilter === 'all' 
            ? logs 
            : logs.filter(log => log.action === logActionFilter);

          // Get dynamic action types list starting with 'all'
          const availableActionTypes = ['all', 'failed_attempt', 'generate_pdf', 'generate_png', 'generate_jpeg', 'verify', 'revocation_change'];
          logs.forEach(l => {
            if (l.action && !availableActionTypes.includes(l.action)) {
              availableActionTypes.push(l.action);
            }
          });

          return (
            <div className="space-y-4 animate-fadeIn">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[#1A1A1A]">Operational Log Records</h3>
                  <p className="text-xs text-[#1A1A1A]/60 font-serif italic mt-0.5">Chronological system audit trail mapping security verifications & user image generation sessions.</p>
                </div>
                
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    onClick={handleExportLogsCSV}
                    disabled={logs.length === 0}
                    className="px-3 py-1.5 border border-[#E5E5E1] bg-white text-[#1A1A1A] hover:bg-neutral-50 font-bold text-[9px] uppercase tracking-wider rounded-none flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer text-xs"
                    title="Export complete session audit trail as CSV"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-[#1A1A1A]" />
                    Export CSV Logs
                  </button>
                  
                  <button
                    onClick={handleClearLogs}
                    disabled={logs.length === 0}
                    className="px-3 py-1.5 border border-[#E5E5E1] bg-white text-[#1A1A1A] hover:bg-rose-50 hover:text-rose-900 font-bold text-[9px] uppercase tracking-wider rounded-none flex items-center gap-1.5 transition-colors disabled:opacity-40 cursor-pointer text-xs"
                  >
                    <Trash2 className="w-3.5 h-3.5 animate-bounce" />
                    Clear Logs
                  </button>
                </div>
              </div>

              {/* Action type filter badges */}
              <div className="border border-[#E5E5E1] bg-[#F5F5F3] p-3 rounded-none">
                <div className="text-[9px] uppercase font-bold tracking-widest text-[#1A1A1A]/70 mb-2 font-mono">
                  Toggle Audit Logs Filter Channel:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {availableActionTypes.map(actionType => {
                    const countOfAction = logs.filter(l => actionType === 'all' || l.action === actionType).length;
                    const isSelected = logActionFilter === actionType;
                    
                    // skip showing action type if its count is 0 and it isn't 'all' and it's not selected
                    if (actionType !== 'all' && countOfAction === 0 && !isSelected) {
                      return null;
                    }

                    return (
                      <button
                        key={actionType}
                        onClick={() => setLogActionFilter(actionType)}
                        className={`px-2.5 py-1 text-[9px] font-sans tracking-wide uppercase font-bold transition-all duration-150 cursor-pointer border ${
                          isSelected 
                            ? 'bg-[#1A1A1A] border-[#1A1A1A] text-white' 
                            : 'bg-white border-[#E5E5E1] text-[#1A1A1A] hover:bg-neutral-50 hover:border-neutral-300'
                        }`}
                      >
                        {actionType.replace('_', ' ')} <span className={`inline-block ml-1 opacity-60 font-mono text-[8px]`}>[{countOfAction}]</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="border border-[#E5E5E1] rounded-none overflow-x-auto bg-white">
                <table className="w-full text-left text-xs text-[#1A1A1A]/80">
                  <thead className="text-[9px] uppercase tracking-wider font-bold text-[#1A1A1A] bg-[#F5F5F3] border-b border-[#E5E5E1]">
                    <tr>
                      <th className="px-4 py-3.5">Timestamp</th>
                      <th className="px-4 py-3.5">Account Email</th>
                      <th className="px-4 py-3.5">Action Type</th>
                      <th className="px-4 py-3.5">Log Details</th>
                      <th className="px-4 py-3.5 text-center">Activity Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E1] font-sans">
                    {filteredLogs.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-center py-10 text-neutral-400 font-serif italic bg-neutral-50/50">
                          {logs.length === 0 
                            ? "No operational log entries stored." 
                            : `No operational log entries found matching filter "${logActionFilter.replace('_', ' ')}".`}
                        </td>
                      </tr>
                    ) : (
                      filteredLogs.map((log, index) => {
                        let actionColor = "bg-[#F5F5F3] text-[#1A1A1A]/75 border border-[#E5E5E1]";
                        if (log.action === "generate_pdf") actionColor = "bg-amber-50 text-amber-900 border border-amber-200";
                        if (log.action === "generate_png") actionColor = "bg-blue-50 text-blue-900 border border-blue-200";
                        if (log.action === "generate_jpeg") actionColor = "bg-purple-50 text-purple-900 border border-purple-200";
                        if (log.action === "verify") actionColor = "bg-emerald-50 text-emerald-900 border border-emerald-200";
                        if (log.action === "failed_attempt") actionColor = "bg-rose-50 text-rose-900 border border-rose-200";
                        if (log.action === "revocation_change") actionColor = "bg-pink-50 text-pink-900 border border-pink-200";

                        return (
                          <tr key={`${log.id}-${index}`} className="hover:bg-[#F9F9F7] transition-colors">
                            <td className="px-4 py-3.5 whitespace-nowrap text-[#1A1A1A]/60 font-mono text-[11px]">
                              {new Date(log.timestamp).toLocaleString()}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="font-semibold text-neutral-800 text-[11px]">{log.participantName}</div>
                              <div className="text-[10px] text-neutral-500 mt-0.5">{log.emailId}</div>
                              {log.deviceInfo && (
                                <div className="text-[8px] text-neutral-400 mt-1 font-mono">
                                  Device: {log.deviceInfo}
                                </div>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <span className={`inline-block px-2 py-0.5 rounded-none text-[9px] uppercase tracking-wider font-bold ${actionColor}`}>
                                {log.action.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-neutral-600 break-all max-w-xs md:max-w-md lg:max-w-lg" title={log.details}>
                              {log.details}
                            </td>
                            <td className="px-4 py-3.5 text-center">
                              <span className={`inline-flex items-center gap-1 font-bold text-[9px] tracking-wide ${
                                log.status === 'success' 
                                  ? 'text-emerald-700' 
                                  : log.status === 'revoked'
                                  ? 'text-purple-700'
                                  : 'text-rose-700'
                              }`}>
                                {log.status === 'success' ? '● SUCCESS' : log.status === 'revoked' ? '● REVOKED' : '● DENIED'}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}

        {/* ================= TAB 3: SYSTEM CONTROLS / SETTINGS ================= */}
        {activeTab === 'settings' && (
          <div className="space-y-6 max-w-2xl">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#1A1A1A]">Event and Security Configuration</h3>
              <p className="text-xs text-[#1A1A1A]/60 font-serif italic mt-0.5">Tune properties of the generated certificate, default signatures, and global download freezes.</p>
            </div>

            <div className="space-y-4 bg-[#F5F5F3] p-6 border border-[#E5E5E1] rounded-none">
              
              {/* Event Title */}
              <div>
                <label className="block text-[10px] uppercase tracking-wider font-bold text-[#1A1A1A]/70 mb-1">Event Name</label>
                <input
                  type="text"
                  value={config.eventTitle}
                  onChange={e => setConfig(prev => ({ ...prev, eventTitle: e.target.value }))}
                  className="w-full text-xs px-3 py-2.5 border border-[#E5E5E1] focus:outline-none focus:border-[#1A1A1A] bg-white font-medium"
                />
                <p className="text-[10px] text-neutral-500 mt-1 font-serif italic">This replaces the sub-heading in certificates. Changing this will immediately reflect on newly drawn certificates!</p>
              </div>

              {/* GIDPrefix */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-[#1A1A1A]/70 mb-1">ID Generation Prefix</label>
                  <input
                    type="text"
                    value={config.gidPrefix}
                    onChange={e => setConfig(prev => ({ ...prev, gidPrefix: e.target.value }))}
                    className="w-full text-xs px-3 py-2.5 border border-[#E5E5E1] focus:outline-none focus:border-[#1A1A1A] bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase tracking-wider font-bold text-[#1A1A1A]/70 mb-1">Event Organiser</label>
                  <input
                    type="text"
                    value={config.organizer}
                    onChange={e => setConfig(prev => ({ ...prev, organizer: e.target.value }))}
                    className="w-full text-xs px-3 py-2.5 border border-[#E5E5E1] focus:outline-none focus:border-[#1A1A1A] bg-white font-serif italic"
                  />
                </div>
              </div>

              {/* Global Regeneration Lock Toggle */}
              <div className="pt-4 border-t border-[#E5E5E1] flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-[#1A1A1A] uppercase tracking-wider flex items-center gap-1.5 animate-fadeIn">
                    <ShieldAlert className="w-4 h-4 text-[#1A1A1A]/70 animate-pulse" />
                    Global Certificate Download Lockout
                  </h4>
                  <p className="text-[10px] text-gray-500 mt-0.5 max-w-md font-serif italic font-medium">Freeze certificate output system-wide. When enabled, registered users can view their eligibility but are explicitly blocked from exporting PNG/JPG or PDF formats.</p>
                </div>
                
                <button
                  type="button"
                  onClick={() => setConfig(prev => ({ ...prev, disableAllRegeneration: !prev.disableAllRegeneration }))}
                  className="focus:outline-none rounded-none cursor-pointer transition-all"
                >
                  {config.disableAllRegeneration ? (
                    <span className="text-rose-700 hover:text-rose-800 flex items-center gap-1 select-none">
                      <ToggleRight className="w-8 h-8" />
                      <span className="text-[9px] font-bold uppercase tracking-wider">Locked</span>
                    </span>
                  ) : (
                    <span className="text-gray-400 hover:text-gray-500 flex items-center gap-1 select-none">
                      <ToggleLeft className="w-8 h-8" />
                      <span className="text-[9px] font-bold uppercase tracking-wider text-gray-405">Active</span>
                    </span>
                  )}
                </button>
              </div>

            </div>

            {/* Quick Stats Widget */}
            <div className="grid grid-cols-3 gap-4 font-sans">
              <div className="bg-[#F5F5F3] border border-[#E5E5E1] p-4 rounded-none text-center">
                <div className="text-[9px] text-[#1A1A1A]/60 font-bold uppercase tracking-wider">Approved Users</div>
                <div className="text-2xl font-bold font-serif italic text-emerald-850 mt-1">
                  {participants.filter(p => p.status === 'approved').length}
                </div>
              </div>

              <div className="bg-[#F5F5F3] border border-[#E5E5E1] p-4 rounded-none text-center">
                <div className="text-[9px] text-rose-800 font-bold uppercase tracking-wider">Revoked Accesses</div>
                <div className="text-2xl font-bold font-serif italic text-rose-900 mt-1">
                  {participants.filter(p => p.status === 'revoked').length}
                </div>
              </div>

              <div className="bg-[#F5F5F3] border border-[#E5E5E1] p-4 rounded-none text-center">
                <div className="text-[9px] text-neutral-500/65 font-bold uppercase tracking-wider">Logs Generated</div>
                <div className="text-2xl font-bold font-serif italic text-neutral-800 mt-1">
                  {logs.length}
                </div>
              </div>
            </div>

          </div>
        )}

      </div>
    </div>
  );
};
