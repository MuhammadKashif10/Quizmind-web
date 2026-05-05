export type QuizQuestion = {
  id: number;
  type: "mcq" | "true_false" | "fill_blank";
  question: string;
  options: string[];
  correct_answer: string;
  explanation: string;
  difficulty: string;
};

export type AuthUser = {
  _id: string;
  name: string;
  email: string;
  role: "user" | "admin" | "superadmin";
  isVerified: boolean;
  avatar: string;
};
