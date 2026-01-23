
export interface User {
  id: string;
  name: string;
  email: string;
  picture: string;
}

export interface AnalysisResult {
  score: number;
  keywordMatch: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  suggestedKeywords: string[];
  jdExtraction: {
    coreSkills: string[];
    softSkills: string[];
    techStack: string[];
    responsibilities: string[];
  };
  optimizedResume: string;
}

export enum AppState {
  IDLE = 'IDLE',
  ANALYZING = 'ANALYZING',
  COMPLETED = 'COMPLETED',
  ERROR = 'ERROR'
}

export enum TemplateType {
  MODERN = 'MODERN',
  CLASSIC = 'CLASSIC',
  MINIMAL = 'MINIMAL',
  LATEX = 'LATEX'
}
