/**
 * Academic tag extraction and follow-up question generation for VAIBHAV
 */

import { ExamType } from "../types";

export interface AcademicTag {
  id: string;
  name: string;
  category?: string;
}

export interface FollowUpQuestion {
  label: string;
  query: string;
  type: 'concept' | 'shortcut' | 'practice';
}

/**
 * Parses VAIBHAV's response to extract high-value, specific academic tags.
 */
export function extractAcademicTags(text: string): AcademicTag[] {
  if (!text) return [];

  const tagsFound = new Map<string, AcademicTag>();

  // 1. Parse Subject/Topic header from the prompt structure: ### [Subject] - [Specific Topic]
  const headerMatch = text.match(/###\s*([^-#\n]+)\s*-\s*([^\n#]+)/);
  if (headerMatch) {
    const subject = headerMatch[1].trim();
    const topic = headerMatch[2].trim();
    
    if (topic && topic.length > 2 && topic.length < 40) {
      const topicClean = cleanTagName(topic);
      if (isValidTag(topicClean)) {
        tagsFound.set(topicClean.toLowerCase(), {
          id: `header-topic-${topicClean.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
          name: topicClean,
          category: subject
        });
      }
    }
  }

  // Also match tactical analysis headings: ### Tactical Analysis: [Core Issue]
  const tacticalMatch = text.match(/###\s*Tactical\s*Analysis:\s*([^\n]+)/i);
  if (tacticalMatch) {
    const issue = tacticalMatch[1].trim();
    if (issue && issue.length > 2 && issue.length < 40) {
      const issueClean = cleanTagName(issue);
      if (isValidTag(issueClean)) {
        tagsFound.set(issueClean.toLowerCase(), {
          id: `tactical-issue-${issueClean.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
          name: issueClean,
          category: 'Strategy'
        });
      }
    }
  }

  // 2. Parse bold terms in bullet points from "First Principles Breakdown" or "Concept Overview"
  // Usually formatted as "- **Concept Name** is..." or "- **Concept Name**:"
  const boldBulletRegex = /-\s*\*\*([^*:\n]+)\*\*/g;
  let match;
  while ((match = boldBulletRegex.exec(text)) !== null) {
    const boldTerm = match[1].trim();
    if (boldTerm.length > 2 && boldTerm.length < 35) {
      const termClean = cleanTagName(boldTerm);
      if (isValidTag(termClean) && !tagsFound.has(termClean.toLowerCase())) {
        tagsFound.set(termClean.toLowerCase(), {
          id: `bold-term-${termClean.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
          name: termClean
        });
      }
    }
  }

  // 3. Fallback/Complement scan of any bold text in the whole response
  const generalBoldRegex = /\*\*([^*]+)\*\*/g;
  let count = 0;
  while ((match = generalBoldRegex.exec(text)) !== null && count < 15) {
    count++;
    const boldTerm = match[1].trim();
    if (boldTerm.length > 2 && boldTerm.length < 30) {
      const termClean = cleanTagName(boldTerm);
      if (isValidTag(termClean) && !tagsFound.has(termClean.toLowerCase())) {
        tagsFound.set(termClean.toLowerCase(), {
          id: `general-bold-${termClean.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
          name: termClean
        });
      }
    }
  }

  // Standard safe fallbacks of syllabus terms if empty or too small
  const syllabusTerms = [
    { word: "calculus", name: "Calculus" },
    { word: "integration", name: "Definite Integration" },
    { word: "differentiation", name: "Differentiation" },
    { word: "newton", name: "Newton's Laws" },
    { word: "momentum", name: "Momentum Conservation" },
    { word: "optics", name: "Wave Optics" },
    { word: "thermodynamics", name: "Thermodynamics" },
    { word: "organic", name: "Organic Chemistry Synthesis" },
    { word: "bonding", name: "Chemical Bonding" },
    { word: "quantum", name: "Quantum Mechanics" },
    { word: "equilibrium", name: "Chemical Equilibrium" },
    { word: "electrostatics", name: "Electrostatics" },
    { word: "kinematics", name: "Kinematics" },
    { word: "genetics", name: "Genetics & Inheritance" },
    { word: "burnout", name: "Burnout Management" },
    { word: "mock", name: "Mock Test Strategy" },
    { word: "stress", name: "Stress Relief Methods" }
  ];

  if (tagsFound.size < 2) {
    const lowerText = text.toLowerCase();
    for (const term of syllabusTerms) {
      if (lowerText.includes(term.word) && !tagsFound.has(term.name.toLowerCase())) {
        tagsFound.set(term.name.toLowerCase(), {
          id: `fallback-${term.name.toLowerCase()}`,
          name: term.name
        });
      }
    }
  }

  return Array.from(tagsFound.values()).slice(0, 5);
}

/**
 * Clears trailing symbols, punctuation, colons, or markdown artifacts from tags.
 */
function cleanTagName(name: string): string {
  return name
    .replace(/^[-*+\s]+/, '') // leading dashes or bullet stars
    .replace(/[:.,;!?]+$/, '') // trailing punctuation
    .replace(/[\$`]+/g, '')    // latex/code ticks
    .trim();
}

/**
 * Filter list of system phrases or general layout headers to prevent noisy tags.
 */
function isValidTag(name: string): boolean {
  if (!name) return false;
  
  // Terms that are too long or contain common phrases we don't want as chips
  if (name.length < 3 || name.length > 40) return false;

  const forbiddenSubstrings = [
    "first principles",
    "step-by-step",
    "step by step",
    "competitive edge",
    "risk vs reward",
    "recommended action",
    "tactical analysis",
    "mental check",
    "key takeaway",
    "shortcut",
    "trick",
    "formula",
    "important note",
    "explanation",
    "overview",
    "solved example",
    "analytical solution",
    "concept",
    "question",
    "problem",
    "answer",
    "subject",
    "topic",
    "derivation",
    "definition",
    "summary",
    "syllabi",
    "curriculum",
    "exam prep",
    "edge",
    "jee edge",
    "neet edge",
    "upsc edge",
    "nda edge",
    "ca edge",
    "academic edge",
    "exam edge"
  ];

  const lower = name.toLowerCase();
  
  // If it's a structural list title inside LaTeX
  if (lower.startsWith("part ") || lower.startsWith("step ")) return false;
  
  // Check if any forbidden substring is an exact match or part of it
  for (const forbidden of forbiddenSubstrings) {
    if (lower === forbidden || lower === forbidden + 's' || lower.includes("breakdown") || lower.includes("logic")) {
      return false;
    }
  }

  return true;
}

/**
 * Generates custom, academic/strategic exam-relevant follow-up questions for a given tag.
 */
export function generateFollowUpQuestions(tag: string, exam: ExamType): FollowUpQuestion[] {
  const isStrategy = tag.toLowerCase().match(/strategy|burnout|mock|stress|time|career|mindset|psych/);
  
  if (isStrategy) {
    return [
      {
        label: "Strategic Deep-Dive",
        query: `What is the exact scientific approach to overcome and analyze "${tag}" for my current ${exam} preparation?`,
        type: 'concept'
      },
      {
        label: "Weekly Action Plan",
        query: `Give me a highly practical, day-by-day 7-day action protocol to micro-manage and improve my results in "${tag}" on the ${exam} syllabus.`,
        type: 'shortcut'
      },
      {
        label: "Psychological Grounding",
        query: `I'm struggling with performance anxiety regarding "${tag}". Provide a cognitive-behavioral grounding technique to reset my focus state.`,
        type: 'practice'
      }
    ];
  }

  // Academic problem support tags
  return [
    {
      label: "Theoretical derivation",
      query: `Explain the deep theoretical principles, physical/mathematical axioms, and derivations underlying "${tag}" in comprehensive textbook-style CBSE/NCERT detail.`,
      type: 'concept'
    },
    {
      label: "Syllabus tricks & formulas",
      query: `What are the typical pitfalls, mathematical shortcuts, and time-saving formulas for solving "${tag}" questions in the competitive ${exam} exam?`,
      type: 'shortcut'
    },
    {
      label: "Practice mock problem",
      query: `Create an advanced, high-yield practice question based on "${tag}" tailored precisely to the level of the ${exam} syllabus, with a first-principles solution.`,
      type: 'practice'
    }
  ];
}
