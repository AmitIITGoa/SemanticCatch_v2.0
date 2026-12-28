export interface SamplePrompt {
  label: string;
  text: string;
}

export const SAMPLE_PROMPTS: SamplePrompt[] = [
  { label: "What is Python?", text: "What is Python?" },
  { label: "Explain Python to me", text: "Explain Python to me" },
  { label: "How does binary search work?", text: "How does binary search work?" },
  {
    label: "Binary search time complexity?",
    text: "What is the time complexity of binary search?",
  },
];
