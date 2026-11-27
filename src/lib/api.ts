import { auth } from './firebase';

async function getBearerHeaders(): Promise<Record<string, string>> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('You must be signed in to perform this action.');
  }
  const token = await currentUser.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
  };
}

export async function uploadPrivateFile(file: File): Promise<{
  fileId: string;
  fileRef: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}> {
  const headers = await getBearerHeaders();
  const formData = new FormData();
  formData.append('file', file);

  const res = await fetch('/api/files/upload', {
    method: 'POST',
    headers,
    body: formData,
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Private file upload failed');
  }
  return data;
}

export async function fetchPrivateFileBlobUrl(
  fileRef: string,
  applicationId?: string
): Promise<string> {
  const headers = await getBearerHeaders();
  const url = applicationId
    ? `${fileRef}?applicationId=${encodeURIComponent(applicationId)}`
    : fileRef;
  const res = await fetch(url, { headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Access denied' }));
    throw new Error(err.error || 'Failed to retrieve private document');
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}

export async function deletePrivateFile(fileRef: string): Promise<void> {
  const headers = await getBearerHeaders();
  const res = await fetch(fileRef, {
    method: 'DELETE',
    headers,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Delete failed' }));
    throw new Error(err.error || 'Failed to delete private file');
  }
}

export interface CvAnalysisResponse {
  analysis: {
    professionalSummary: string;
    technicalSkills: string[];
    softSkills: string[];
    languages: string[];
    education: Array<{
      institution: string;
      degree: string;
      fieldOfStudy: string;
      country: string;
      startYear: string;
      endYear: string;
    }>;
    workExperience: Array<{
      title: string;
      company: string;
      location: string;
      startDate: string;
      endDate: string;
      description: string;
    }>;
    certifications: Array<{
      title: string;
      issuer: string;
      yearObtained: string;
    }>;
    transferableSkills: string[];
    recommendedCareers: string[];
    skillsGaps: string[];
    recommendedTraining: string[];
    formattingImprovements: string[];
    interviewQuestions: Array<{
      question: string;
      focusArea: string;
      sampleGuidance: string;
    }>;
  };
  provenance: 'ai_extracted';
  disclaimer: string;
}

export async function analyzeCvRequest(params: {
  file?: File;
  cvText?: string;
  targetRole?: string;
}): Promise<CvAnalysisResponse> {
  const headers = await getBearerHeaders();
  const formData = new FormData();
  if (params.file) formData.append('file', params.file);
  if (params.cvText) formData.append('cvText', params.cvText);
  if (params.targetRole) formData.append('targetRole', params.targetRole);

  const res = await fetch('/api/ai/analyze-cv', {
    method: 'POST',
    headers,
    body: formData,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'AI CV analysis failed');
  }
  return data;
}

export async function matchJobsRequest(payload: {
  candidate: {
    headline: string;
    skills: string[];
    qualifications: string[];
    experienceSummary: string;
    languages: string[];
    location: string;
    workModePreference: string;
  };
  jobs: Array<{
    id: string;
    title: string;
    companyName: string;
    requiredSkills: string[];
    qualifications: string;
    experienceLevel: string;
    location: string;
    workMode: string;
    employmentType: string;
  }>;
}): Promise<{
  matches: Array<{
    jobId: string;
    matchPercentage: number;
    explanation: string;
    matchingSkills: string[];
    missingSkills: string[];
  }>;
}> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/ai/match-jobs', {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'AI job matching failed');
  }
  return data;
}

export async function generateInterviewPrepRequest(payload: {
  jobTitle: string;
  jobDescription: string;
  candidateSummary: string;
  skills: string[];
}): Promise<{
  prep: {
    questions: Array<{
      question: string;
      category: string;
      coachingTip: string;
    }>;
    keyStrengthsToHighlight: string[];
    questionsToAskEmployer: string[];
  };
}> {
  const headers = await getBearerHeaders();
  const res = await fetch('/api/ai/interview-prep', {
    method: 'POST',
    headers: {
      ...headers,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || 'Interview preparation request failed');
  }
  return data;
}
