import { GoogleGenAI, Type } from '@google/genai';

function createAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export interface CvAnalysisResult {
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
}

export async function analyzeCvWithGemini(params: {
  cvText?: string;
  fileBuffer?: Buffer;
  mimeType?: string;
  targetRole?: string;
}): Promise<CvAnalysisResult> {
  const ai = createAiClient();

  const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];

  if (params.fileBuffer && params.mimeType === 'application/pdf') {
    parts.push({
      inlineData: {
        mimeType: 'application/pdf',
        data: params.fileBuffer.toString('base64'),
      },
    });
  }

  const promptText = [
    'Analyze the provided CV/resume accurately for Refugee Talent Connect.',
    params.targetRole ? `Candidate target role or field: ${params.targetRole}` : '',
    params.cvText ? `CV TEXT CONTENT:\n${params.cvText.slice(0, 45000)}` : '',
    'Extract ONLY factual information present in the document. Never invent qualifications, degrees, certificates, employers, or dates.',
    'Generate practical career recommendations, transferable skills, skills gaps, training suggestions, formatting tips, and tailored interview preparation questions.',
  ]
    .filter(Boolean)
    .join('\n\n');

  parts.push({ text: promptText });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: { parts },
    config: {
      systemInstruction:
        'You are an ethical, accurate international career advisor and CV parser. CRITICAL RULE: Never fabricate, exaggerate, or invent qualifications, degrees, certifications, employers, or work experience not explicitly supported by the source document. If a section has no data, return an empty array.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          professionalSummary: { type: Type.STRING },
          technicalSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          softSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          languages: { type: Type.ARRAY, items: { type: Type.STRING } },
          education: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                institution: { type: Type.STRING },
                degree: { type: Type.STRING },
                fieldOfStudy: { type: Type.STRING },
                country: { type: Type.STRING },
                startYear: { type: Type.STRING },
                endYear: { type: Type.STRING },
              },
            },
          },
          workExperience: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                company: { type: Type.STRING },
                location: { type: Type.STRING },
                startDate: { type: Type.STRING },
                endDate: { type: Type.STRING },
                description: { type: Type.STRING },
              },
            },
          },
          certifications: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                issuer: { type: Type.STRING },
                yearObtained: { type: Type.STRING },
              },
            },
          },
          transferableSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendedCareers: { type: Type.ARRAY, items: { type: Type.STRING } },
          skillsGaps: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendedTraining: { type: Type.ARRAY, items: { type: Type.STRING } },
          formattingImprovements: { type: Type.ARRAY, items: { type: Type.STRING } },
          interviewQuestions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                focusArea: { type: Type.STRING },
                sampleGuidance: { type: Type.STRING },
              },
            },
          },
        },
      },
    },
  });

  const text = (response.text ?? '{}').trim();
  return JSON.parse(text) as CvAnalysisResult;
}

export interface JobMatchCandidateProfile {
  headline: string;
  skills: string[];
  qualifications: string[];
  experienceSummary: string;
  languages: string[];
  location: string;
  workModePreference: string;
}

export interface JobMatchTarget {
  id: string;
  title: string;
  companyName: string;
  requiredSkills: string[];
  qualifications: string;
  experienceLevel: string;
  location: string;
  workMode: string;
  employmentType: string;
}

export interface JobMatchResult {
  jobId: string;
  matchPercentage: number;
  explanation: string;
  matchingSkills: string[];
  missingSkills: string[];
}

export async function matchJobsWithGemini(
  candidate: JobMatchCandidateProfile,
  jobs: JobMatchTarget[]
): Promise<JobMatchResult[]> {
  if (jobs.length === 0) {
    return [];
  }
  const ai = createAiClient();

  const prompt = JSON.stringify({
    candidate,
    jobs: jobs.slice(0, 25),
  });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Evaluate job matches between this candidate profile and the listed jobs:\n${prompt}`,
    config: {
      systemInstruction:
        'You are an objective, fair talent-matching engine. Match strictly on skills, qualifications, work experience, language abilities, location compatibility, and work mode preferences. NEVER discriminate or penalize based on refugee status, nationality, ethnicity, religion, gender, or protected characteristics. Provide clear matchPercentage (0-100) and concise factual explanations.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            jobId: { type: Type.STRING },
            matchPercentage: { type: Type.INTEGER },
            explanation: { type: Type.STRING },
            matchingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
            missingSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
        },
      },
    },
  });

  const text = (response.text ?? '[]').trim();
  return JSON.parse(text) as JobMatchResult[];
}

export interface InterviewPrepResult {
  questions: Array<{
    question: string;
    category: string;
    coachingTip: string;
  }>;
  keyStrengthsToHighlight: string[];
  questionsToAskEmployer: string[];
}

export async function generateInterviewPrepWithGemini(params: {
  jobTitle: string;
  jobDescription: string;
  candidateSummary: string;
  skills: string[];
}): Promise<InterviewPrepResult> {
  const ai = createAiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: JSON.stringify(params),
    config: {
      systemInstruction:
        'You are an executive interview coach helping a skilled professional prepare for a specific job interview. Provide realistic questions, STAR method coaching tips grounded in their actual skills, and insightful questions they can ask the employer.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          questions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                category: { type: Type.STRING },
                coachingTip: { type: Type.STRING },
              },
            },
          },
          keyStrengthsToHighlight: { type: Type.ARRAY, items: { type: Type.STRING } },
          questionsToAskEmployer: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
      },
    },
  });

  const text = (response.text ?? '{}').trim();
  return JSON.parse(text) as InterviewPrepResult;
}
