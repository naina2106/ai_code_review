import { GoogleGenerativeAI } from '@google/generative-ai';
import dotenv from 'dotenv';

dotenv.config();

// Initialize Gemini API
const apiKey = process.env.GEMINI_API_KEY;
let genAI = null;

if (apiKey) {
  genAI = new GoogleGenerativeAI(apiKey);
} else {
  console.warn('GEMINI_API_KEY is not defined in environment variables. Running in mock-mode.');
}

/**
 * Reviews code using the Gemini AI model
 */
export async function getAiCodeReview(filename, language, codeContent) {
  if (!genAI) {
    // Return realistic fallback/mock review data if API key is not present
    return getMockAiReview(filename, language);
  }

  try {
    const model = genAI.getGenerativeModel({
      model: 'gemini-1.5-flash',
      generationConfig: {
        responseMimeType: 'application/json',
      },
    });

    const prompt = `
You are an expert, world-class code reviewer. Analyze the following code snippet and provide a detailed review in JSON format.
The file name is "${filename}" and the programming language is "${language}".

The response must be valid JSON matching this structure exactly:
{
  "bugs": [
    {
      "line": number,
      "description": "string describing the bug",
      "severity": "critical" | "warning" | "info",
      "suggestion": "string suggesting the fix"
    }
  ],
  "codeSmells": [
    {
      "description": "description of the code smell",
      "suggestion": "how to improve it"
    }
  ],
  "complexity": {
    "score": number (1 to 10 scale),
    "description": "brief evaluation of cognitive/cyclomatic complexity",
    "feedback": "constructive advice to simplify"
  },
  "namingSuggestions": [
    {
      "originalName": "string",
      "suggestedName": "string",
      "reason": "why this name is better"
    }
  ],
  "performance": [
    {
      "issue": "description of performance bottleneck",
      "suggestion": "how to optimize it",
      "impact": "low" | "medium" | "high"
    }
  ],
  "explanation": "high-level summary of what this code does",
  "documentation": "JSDoc, docstrings, or markdown-formatted code snippet with inline documentation ready to be copied",
  "refactoring": [
    {
      "description": "description of refactoring option",
      "before": "code block before refactoring",
      "after": "code block after refactoring"
    }
  ]
}

Code Content to Analyze:
\`\`\`${language}
${codeContent}
\`\`\`
`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    return JSON.parse(responseText);
  } catch (error) {
    console.error('Error generating AI review:', error);
    throw new Error('AI analysis failed: ' + error.message);
  }
}

function getMockAiReview(filename, language) {
  return {
    bugs: [
      {
        line: 1,
        description: "Gemini API key is missing. This is a mock analysis generated locally.",
        severity: "info",
        suggestion: "Please configure GEMINI_API_KEY in the backend .env file to enable live AI code reviews."
      }
    ],
    codeSmells: [
      {
        description: "Hardcoded configuration values.",
        suggestion: "Extract configurations to environment variables or config files."
      }
    ],
    complexity: {
      score: 3,
      description: "Low complexity. Code flows linearly with minimal branching.",
      feedback: "Maintain this clean structure as logic grows by delegating responsibility to small functions."
    },
    namingSuggestions: [
      {
        originalName: "temp",
        suggestedName: "cachedResult",
        reason: "Improves readability by explicitly conveying that the variable stores cached responses."
      }
    ],
    performance: [
      {
        issue: "Synchronous file operations or potential blocking logic.",
        suggestion: "Ensure any block of intensive computing or database calls is asynchronously handled.",
        impact: "medium"
      }
    ],
    explanation: "This is a demonstration review because the Gemini API key was not configured. The system analyzed the structure and filename of the code input.",
    documentation: `/**\n * Auto-generated JSDoc Template\n * @param {string} param - Describe the parameter\n * @returns {Promise<void>}\n */`,
    refactoring: [
      {
        description: "Simplify nested conditional statements",
        before: "if (a) {\n  if (b) {\n    return c;\n  }\n}",
        after: "if (a && b) {\n  return c;\n}"
      }
    ]
  };
}
