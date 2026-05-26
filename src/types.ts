export interface Participant {
  id: string; // Unique voter/participant ID (e.g., GID)
  name: string;
  email: string;
  event: string;
  issuedDate: string;
  verificationId: string;
  status: 'approved' | 'revoked' | 'pending';
  canRegenerate: boolean;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  participantName: string;
  emailId: string;
  action: 'generate_pdf' | 'generate_png' | 'generate_jpeg' | 'verify' | 'failed_attempt' | 'revocation_change';
  status: 'success' | 'failed' | 'revoked';
  details: string;
  downloadType?: string;
  deviceInfo?: string;
}

export interface CertificateConfig {
  disableAllRegeneration: boolean;
  eventTitle: string;
  organizer: string;
  gidPrefix: string;
}
