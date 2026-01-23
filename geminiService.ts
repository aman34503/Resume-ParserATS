
import { GoogleGenAI, Type } from "@google/genai";
import { AnalysisResult } from "./types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const SYSTEM_PROMPT = `You are a World-Class AI Resume Optimization Engine.
GOAL: Maximize interview shortlisting by aligning resume with Job Descriptions (JD).

STRICT ARCHITECTURAL CONSTRAINTS:
1. ONE PAGE ONLY: The optimized resume MUST fit on exactly ONE A4 PAGE. No exceptions.
2. WORD COUNT: Maintain between 350 and 450 words. This ensures readability and visual balance.
3. CONTENT SELECTION: If the original content is too long, strictly include only the most relevant achievements that match the JD keywords.
4. FORMATTING: Use high-impact bullet points. Each bullet should follow the [Action Verb] + [Task] + [Result/Metric] formula.

STRUCTURE:
- Header: Name and Contact on 2 lines max.
- Summary: 3 punchy sentences.
- Skills: Grouped by category (e.g., "Languages & Frameworks", "Tools & Platforms").
- Experience: Max 3 roles. 3-4 bullets per role. Quantify everything.
- Education: Single line per degree.

OUTPUT: Return valid JSON matching the schema.`;

export const optimizeResume = async (resumeText: string, jdText: string): Promise<AnalysisResult> => {
  const model = ai.models.generateContent({
    model: 'gemini-3-pro-preview',
    contents: `
      JOB DESCRIPTION:
      ${jdText}

      USER RESUME:
      ${resumeText}

      INSTRUCTIONS: Optimize this resume for the JD. STICK TO ONE PAGE. Prioritize technical keywords found in the JD. Quantify achievements with percentages and numbers.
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
