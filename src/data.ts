import { Participant, ActivityLog } from './types';

export const INITIAL_APPROVED_PARTICIPANTS: Participant[] = [
  {
    id: "899",
    name: "Aditya Vishwas Patil",
    email: "patiladiv236@gmail.com",
    event: "Build with Google Gemini",
    issuedDate: "2026-06-26",
    verificationId: "BGG-2026-6586",
    status: "approved",
    canRegenerate: true
  },
  {
    id: "899",
    name: "Alex Wong",
    email: "alex.wong@university.edu",
    event: "Build with Google Gemini",
    issuedDate: "2026-06-26",
    verificationId: "BGG-2026-6587",
    status: "approved",
    canRegenerate: true
  },
  {
    id: "899",
    name: "Sarah Jenkins",
    email: "sarah.j@googlemail.com",
    event: "Build with Google Gemini",
    issuedDate: "2026-06-26",
    verificationId: "BGG-2026-6588",
    status: "approved",
    canRegenerate: true
  },
  {
    id: "899",
    name: "Pranav Rao",
    email: "pranav.rao@iiit.ac.in",
    event: "Build with Google Gemini",
    issuedDate: "2026-06-26",
    verificationId: "BGG-2026-6589",
    status: "revoked", // Revoked as a demo
    canRegenerate: false
  },
  {
    id: "899",
    name: "Emily Taylor",
    email: "emily.taylor@gmail.com",
    event: "Build with Google Gemini",
    issuedDate: "2026-06-26",
    verificationId: "BGG-2026-6590",
    status: "approved",
    canRegenerate: false // Regeneration disabled as a demo
  }
];

export const INITIAL_ACTIVITY_LOGS: ActivityLog[] = [
  {
    id: "log-1",
    timestamp: "2026-05-25T14:32:01Z",
    participantName: "Aditya Vishwas Patil",
    emailId: "patiladiv236@gmail.com",
    action: "verify",
    status: "success",
    details: "Checked eligibility for Build with Google Gemini."
  },
  {
    id: "log-2",
    timestamp: "2026-05-25T14:33:15Z",
    participantName: "Aditya Vishwas Patil",
    emailId: "patiladiv236@gmail.com",
    action: "generate_png",
    status: "success",
    details: "Successfully generated PNG format certificate."
  },
  {
    id: "log-3",
    timestamp: "2026-05-25T15:10:44Z",
    participantName: "Emily Taylor",
    emailId: "emily.taylor@gmail.com",
    action: "generate_pdf",
    status: "success",
    details: "Successfully generated PDF format certificate."
  },
  {
    id: "log-4",
    timestamp: "2026-05-26T02:12:00Z",
    participantName: "Unknown User",
    emailId: "hacker123@yahoo.com",
    action: "failed_attempt",
    status: "failed",
    details: "Failed validation: email 'hacker123@yahoo.com' not in registrant database."
  },
  {
    id: "log-5",
    timestamp: "2026-05-26T04:15:22Z",
    participantName: "Pranav Rao",
    emailId: "pranav.rao@iiit.ac.in",
    action: "failed_attempt",
    status: "revoked",
    details: "Attempted to generate/download but certificate access was previously REVOKED."
  }
];

export function generateRandomVerificationId(): string {
  const randNum = Math.floor(1000 + Math.random() * 9000);
  return `BGG-2026-${randNum}`;
}
