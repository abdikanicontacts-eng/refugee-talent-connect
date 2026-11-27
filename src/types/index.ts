export type UserRole = 'refugee' | 'community' | 'employer' | 'admin';

export type AccountStatus = 'active' | 'suspended' | 'pending_deletion';

export type VerificationStatus = 'pending' | 'verified' | 'rejected';

export type ProvenanceSource =
  | 'user_submitted'
  | 'ai_extracted'
  | 'manually_reviewed'
  | 'officially_verified';

export type CredentialStatus =
  | 'Not Submitted'
  | 'Submitted'
  | 'Under Review'
  | 'Additional Information Required'
  | 'Reviewed'
  | 'Officially Verified by Authorized Institution'
  | 'Rejected';

export type ApplicationStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Shortlisted'
  | 'Interview Scheduled'
  | 'Interview Completed'
  | 'Accepted'
  | 'Rejected'
  | 'Withdrawn';

export type CourseCategory =
  | 'Digital skills'
  | 'Professional English'
  | 'CV writing'
  | 'Interview preparation'
  | 'Leadership'
  | 'Communication'
  | 'Technical training'
  | 'Entrepreneurship'
  | 'Professional development'
  | 'Industry certifications';

export const BOOTSTRAPPED_ADMIN_EMAIL = 'qaniboi340@gmail.com';

export const MAX_LENGTHS = {
  fullName: 120,
  headline: 180,
  summary: 3000,
  country: 100,
  language: 60,
  companyName: 160,
  jobTitle: 160,
  jobDescription: 6000,
  coverLetter: 4000,
  messageBody: 3000,
  reason: 1500,
} as const;

export interface UserAccount {
  uid: string;
  fullName: string;
  email: string;
  role: UserRole;
  country: string;
  preferredLanguage: string;
  accountStatus: AccountStatus;
  consentAccepted: boolean;
  shareRefugeeStatus: boolean;
  allowEmployerDiscovery: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RefugeeProfile {
  userId: string;
  headline: string;
  summary: string;
  targetRoles: string[];
  workModePreference: 'remote' | 'hybrid' | 'onsite' | 'any';
  availability: string;
  missingDocsDeclared: boolean;
  allowEmployerDiscovery: boolean;
  shareRefugeeStatus: boolean;
  cvFileRef: string;
  cvFileName: string;
  aiAnalysisSummary: string;
  profileCompletion: number;
  updatedAt?: unknown;
}

export interface CommunityProfile {
  userId: string;
  organizationName: string;
  organizationType: 'ngo' | 'community' | 'training_institution' | 'mentor_individual';
  bio: string;
  country: string;
  website: string;
  focusAreas: string[];
  verificationStatus: VerificationStatus;
  updatedAt?: unknown;
}

export interface EmployerProfile {
  userId: string;
  companyName: string;
  industry: string;
  companySize: string;
  country: string;
  website: string;
  registrationNumber: string;
  description: string;
  verificationStatus: VerificationStatus;
  updatedAt?: unknown;
}

export interface UserSkill {
  id?: string;
  userId: string;
  name: string;
  category: 'technical' | 'soft' | 'language' | 'domain';
  proficiency: 'beginner' | 'intermediate' | 'advanced' | 'expert';
  sourceType: ProvenanceSource;
  createdAt?: unknown;
}

export interface EducationItem {
  id?: string;
  userId: string;
  institution: string;
  degree: string;
  fieldOfStudy: string;
  country: string;
  startYear: string;
  endYear: string;
  documentMissing: boolean;
  sourceType: ProvenanceSource;
  createdAt?: unknown;
}

export interface WorkExperienceItem {
  id?: string;
  userId: string;
  title: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  description: string;
  sourceType: ProvenanceSource;
  createdAt?: unknown;
}

export interface QualificationItem {
  id?: string;
  userId: string;
  title: string;
  issuer: string;
  country: string;
  yearObtained: string;
  verificationStatus: CredentialStatus;
  sourceType: ProvenanceSource;
  createdAt?: unknown;
}

export interface CredentialDocumentItem {
  id?: string;
  userId: string;
  title: string;
  documentType: 'degree' | 'certificate' | 'transcript' | 'license' | 'cv' | 'alternative_assessment';
  fileRef: string;
  fileName: string;
  status: CredentialStatus;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CredentialReviewItem {
  id?: string;
  documentId: string;
  userId: string;
  reviewerId: string;
  status: CredentialStatus;
  guidance: string;
  bridgingRecommendation: string;
  createdAt?: unknown;
}

export interface JobPosting {
  id?: string;
  employerId: string;
  companyName: string;
  title: string;
  description: string;
  requiredSkills: string[];
  qualifications: string;
  experienceLevel: string;
  salaryRange: string;
  location: string;
  workMode: 'remote' | 'hybrid' | 'onsite';
  employmentType: 'full-time' | 'part-time' | 'contract' | 'internship';
  deadline: string;
  status: 'draft' | 'published' | 'closed';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JobApplicationItem {
  id?: string;
  jobId: string;
  employerId: string;
  candidateId: string;
  candidateName: string;
  jobTitle: string;
  companyName: string;
  coverLetter: string;
  cvSharedWithEmployer: boolean;
  cvFileRef: string;
  status: ApplicationStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MentorItem {
  id?: string;
  userId: string;
  fullName: string;
  expertise: string[];
  languages: string[];
  country: string;
  bio: string;
  availability: string;
  isActive: boolean;
  createdAt?: unknown;
}

export interface MentorshipRequestItem {
  id?: string;
  menteeId: string;
  menteeName: string;
  mentorId: string;
  mentorName: string;
  goal: string;
  status: 'pending' | 'accepted' | 'rejected';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MentorshipSessionItem {
  id?: string;
  requestId: string;
  mentorId: string;
  menteeId: string;
  scheduledAt: string;
  meetingLink: string;
  topic: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  feedback: string;
  createdAt?: unknown;
}

export interface CourseItem {
  id?: string;
  providerId: string;
  providerName: string;
  title: string;
  category: CourseCategory;
  description: string;
  durationHours: number;
  providerSupportsCertificate: boolean;
  modules: string[];
  status: 'published' | 'archived';
  createdAt?: unknown;
}

export interface CourseEnrollmentItem {
  id?: string;
  courseId: string;
  courseTitle: string;
  userId: string;
  progress: number;
  completed: boolean;
  certificateIssued: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ConversationItem {
  id?: string;
  participantA: string;
  participantB: string;
  participantAName: string;
  participantBName: string;
  lastMessage: string;
  blockedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MessageItem {
  id?: string;
  conversationId: string;
  senderId: string;
  recipientId: string;
  body: string;
  isRead: boolean;
  createdAt?: unknown;
}

export interface NotificationItem {
  id?: string;
  userId: string;
  type:
    | 'job_match'
    | 'job_alert'
    | 'application_update'
    | 'interview_invite'
    | 'mentorship'
    | 'message'
    | 'course'
    | 'credential'
    | 'security';
  title: string;
  body: string;
  isRead: boolean;
  createdAt?: unknown;
}

export interface CountryResourceItem {
  id?: string;
  country: string;
  workAuthorization: string;
  employmentRights: string;
  employerCompliance: string;
  bankingAccess: string;
  digitalPayments: string;
  remoteAndContracting: string;
  officialLinks: string[];
  lastReviewedAt: string;
}

export interface CommunityEventItem {
  id?: string;
  organizerId: string;
  organizerName: string;
  title: string;
  description: string;
  eventDate: string;
  location: string;
  mode: 'online' | 'in-person' | 'hybrid';
  createdAt?: unknown;
}

export interface TrainingOpportunityItem {
  id?: string;
  organizerId: string;
  organizerName: string;
  title: string;
  category: string;
  description: string;
  location: string;
  deadline: string;
  createdAt?: unknown;
}

export interface ReportItem {
  id?: string;
  reporterId: string;
  targetType: 'user' | 'job' | 'message' | 'course' | 'event';
  targetId: string;
  reason: string;
  status: 'open' | 'reviewed' | 'resolved' | 'dismissed';
  createdAt?: unknown;
}

export interface AuditLogItem {
  id?: string;
  actorId: string;
  action: string;
  targetCollection: string;
  targetId: string;
  details: string;
  createdAt?: unknown;
}

export interface InterviewItem {
  id?: string;
  applicationId: string;
  jobId: string;
  employerId: string;
  candidateId: string;
  scheduledAt: string;
  meetingLink: string;
  notes: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  createdAt?: unknown;
}

export interface EmployerVerificationItem {
  id?: string;
  employerId: string;
  companyName: string;
  registrationNumber: string;
  website: string;
  status: VerificationStatus;
  reviewerNotes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}
