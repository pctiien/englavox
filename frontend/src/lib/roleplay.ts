export type RoleplayRole = "assistant" | "user";

export interface RoleplayMessage {
  role: RoleplayRole;
  content: string;
}

export interface RoleplayScenario {
  id: string;
  title: string;
  subtitle: string;
  level: string;
  opening: string;
  placeholder: string;
  hints: string[];
}

/** Scenario catalogue shown on the Live AI Roleplay page. */
export const ROLEPLAY_SCENARIOS: RoleplayScenario[] = [
  {
    id: "hotel_checkin",
    title: "AI Receptionist",
    subtitle: "Nhận phòng khách sạn · nói tiếng Anh tự nhiên",
    level: "B1",
    opening: "Good evening! Welcome to the Grand Hotel. How can I help you?",
    placeholder: "Hi, I have a reservation for two nights under the name…",
    hints: ["Is breakfast included?", "Could I have a late check-out?", "What time is check-out?"],
  },
  {
    id: "job_interview",
    title: "AI Interviewer",
    subtitle: "Phỏng vấn xin việc · trả lời tự tin, rõ ý",
    level: "B1–B2",
    opening: "Good morning! Thanks for coming in today. Could you tell me a little about yourself?",
    placeholder: "I'm a … and I have experience in …",
    hints: ["Tell me about your experience.", "What is your greatest strength?", "Why do you want this role?"],
  },
  {
    id: "restaurant",
    title: "AI Waiter",
    subtitle: "Gọi món ở nhà hàng · hỏi món, gọi đồ uống",
    level: "A2–B1",
    opening: "Good evening! Here's the menu. Can I get you something to drink?",
    placeholder: "Could I have a glass of water, please?",
    hints: ["What do you recommend?", "Could I see the menu?", "Could we have the bill, please?"],
  },
  {
    id: "asking_directions",
    title: "Helpful Local",
    subtitle: "Hỏi đường đến ga tàu · hỏi lại cho rõ",
    level: "A2–B1",
    opening: "Hi there! You look a little lost. Can I help you find something?",
    placeholder: "Yes, I'm looking for the train station…",
    hints: ["How do I get to the train station?", "Is it far from here?", "Could you show me on the map?"],
  },
];

/** Number of recent conversation messages sent to the roleplay backend per request. */
export const ROLEPLAY_HISTORY_LIMIT = 24;
