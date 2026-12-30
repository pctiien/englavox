export interface GrammarQuestion {
  id: string;
  prompt: string;
  sentence: string;
  options: string[];
  answer: number;
  explanation: string;
}

/** Small curated IELTS-style grammar bank used by the flashcard review page. */
export const GRAMMAR_QUESTIONS: GrammarQuestion[] = [
  {
    id: "g1",
    prompt: "Chọn dạng đúng của động từ:",
    sentence: "If I ___ more free time, I would practise speaking every day.",
    options: ["had", "have", "will have", "has"],
    answer: 0,
    explanation: "Câu điều kiện loại 2 dùng quá khứ đơn trong mệnh đề “if”.",
  },
  {
    id: "g2",
    prompt: "Chọn giới từ đúng:",
    sentence: "She has been working here ___ 2019.",
    options: ["for", "since", "from", "during"],
    answer: 1,
    explanation: "“Since” đứng trước mốc thời gian bắt đầu của thì hiện tại hoàn thành tiếp diễn.",
  },
  {
    id: "g3",
    prompt: "Chọn dạng đúng của câu bị động:",
    sentence: "The report ___ by the team last week.",
    options: ["wrote", "was written", "is written", "has written"],
    answer: 1,
    explanation: "“Last week” là quá khứ; câu bị động dùng was/were + past participle.",
  },
  {
    id: "g4",
    prompt: "Chọn dạng đúng sau “look forward to”:",
    sentence: "I’m looking forward to ___ from you.",
    options: ["hear", "hearing", "be heard", "heard"],
    answer: 1,
    explanation: "“Look forward to” theo sau bởi danh động từ (V-ing).",
  },
  {
    id: "g5",
    prompt: "Chọn đại từ quan hệ đúng:",
    sentence: "This is the restaurant ___ we celebrated our anniversary.",
    options: ["which", "where", "that", "who"],
    answer: 1,
    explanation: "“Where” thay cho cụm chỉ nơi chốn; “which/that” cần thêm giới từ.",
  },
  {
    id: "g6",
    prompt: "Chọn thì đúng cho hành động xảy ra trước một mốc quá khứ:",
    sentence: "By the time we arrived, the film ___.",
    options: ["started", "had started", "has started", "was starting"],
    answer: 1,
    explanation: "Hành động xảy ra trước một sự kiện khác trong quá khứ dùng thì quá khứ hoàn thành.",
  },
  {
    id: "g7",
    prompt: "Chọn form động từ đúng:",
    sentence: "Neither the teacher nor the students ___ satisfied with the result.",
    options: ["was", "were", "is", "be"],
    answer: 1,
    explanation: "Với “neither … nor …”, động từ chia theo chủ ngữ gần nhất: “students” (số nhiều).",
  },
  {
    id: "g8",
    prompt: "Chọn dạng đúng sau “suggested”:",
    sentence: "She suggested ___ a taxi to the airport.",
    options: ["take", "taking", "to take", "taken"],
    answer: 1,
    explanation: "“Suggest” theo sau bởi danh động từ (V-ing).",
  },
];
