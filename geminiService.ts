
import { GoogleGenAI, Type } from "@google/genai";
import { AnalysisResult } from "./types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const SYSTEM_PROMPT = `You are a World-Class AI Resume Optimization Engine.
GOAL: Maximize interview shortlisting by aligning resume with Job Descriptions (JD).

STRICT CONSTRAINT:
- The optimized resume MUST fit on exactly ONE A4 PAGE.
- Word count MUST be between 400 and 550 words.
- If the original resume is too long, prioritize the most relevant experience for the JD and summarize the rest.

STRUCTURE RULES:
1. Header: Name, Contact Info (Email | Phone | LinkedIn | Portfolio).
2. Professional Summary: 3-4 high-impact sentences.
3. Skills: Categorized (e.g., Languages, Tools, Frameworks).
4. Experience: Maximum 3-4 roles. Focus on quantified results (%, $, counts).
5. Education: Degree, Institution, Graduation Year.

FORMAT: Return plain text with standard headers (SUMMARY, SKILLS, EXPERIENCE, EDUCATION).
No tables, icons, or complex characters.

OUTPUT SCHEMA: You MUST return valid JSON.`;

export const optimizeResume = async (resumeText: string, jdText: string): Promise<AnalysisResult> => {
  const model = ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: `
      JOB DESCRIPTION:
      ${jdText}

      USER RESUME:
      ${resumeText}

      INSTRUCTIONS: Optimize this resume for the JD. Ensure it is strictly one page. Focus on achievements over tasks.
    `,
    config: {
      systemInstruction: SYSTEM_PROMPT,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          score: { type: Type.NUMBER },
          keywordMatch: { type: Type.NUMBER },
          matchedKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          missingKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          suggestedKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
          jdExtraction: {
            type: Type.OBJECT,
            properties: {
              coreSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              softSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
              techStack: { type: Type.ARRAY, items: { type: Type.STRING } },
              responsibilities: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ["coreSkills", "softSkills", "techStack", "responsibilities"]
          },
          optimizedResume: { type: Type.STRING }
        },
        required: ["score", "keywordMatch", "matchedKeywords", "missingKeywords", "suggestedKeywords", "jdExtraction", "optimizedResume"],
      },
    },
  });

  const response = await model;
  const resultText = response.text;
  
  if (!resultText) {
    throw new Error("No response from AI engine.");
  }

  return JSON.parse(resultText) as AnalysisResult;
};
