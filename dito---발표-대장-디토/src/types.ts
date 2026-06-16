export interface StudentInfo {
  name: string;
  grade: number;      // Fixed to 5 for curriculum alignment
  stuClass: string;   // Class number (e.g. "3")
  num: string;        // Room number (e.g. "14")
  email: string;      // Backing email to receive deliverables
}

export interface ChatMessage {
  role: "user" | "model";
  parts: { text: string }[];
}

export type DittoTheme = "violet" | "mint" | "orange";
