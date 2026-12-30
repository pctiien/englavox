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

const RULES: Record<string, { match: RegExp; reply: string }[]> = {
  hotel_checkin: [
    { match: /breakfast/i, reply: "Yes, breakfast is included and it's served from 7 to 10 a.m. Would you like a wake-up call?" },
    { match: /reservation|booking|under the name|name is/i, reply: "Thank you. May I see your passport, please?" },
    { match: /late|check.?out/i, reply: "We can offer a late check-out until 2 p.m. for an extra fee. Would you like me to arrange that?" },
    { match: /wi-?fi|internet/i, reply: "The Wi-Fi is free throughout the hotel — the password is on your key card. Is there anything else I can help you with?" },
    { match: /check.?in|check.?out|what time/i, reply: "Check-out is at 11 a.m. Would you like us to keep your luggage after that?" },
    { match: /thank|great|perfect/i, reply: "You're very welcome! Is there anything else you need before I give you your room key?" },
  ],
  job_interview: [
    { match: /myself|experience|i am|i'm a|worked/i, reply: "That's a helpful introduction. What would you say is your greatest strength?" },
    { match: /strength|weakness/i, reply: "Good answer. Can you give me a specific example of when you used that strength at work?" },
    { match: /team|colleague|disagree|conflict/i, reply: "How do you usually handle disagreements within a team?" },
    { match: /why|company|role|interested/i, reply: "What interests you most about this role?" },
    { match: /salary|pay|money/i, reply: "We can discuss the salary range later in the process. What are your expectations for career growth?" },
    { match: /question|anything else/i, reply: "Yes, I have a question for you. How do you handle tight deadlines?" },
  ],
  restaurant: [
    { match: /menu|ready to order|order/i, reply: "Of course. Are you ready to order, or would you like a few more minutes?" },
    { match: /water|drink|wine|beer|juice|coffee/i, reply: "Sure — sparkling or still? And would you like to hear today's specials?" },
    { match: /vegetarian|veg|allergy|gluten/i, reply: "We can prepare a vegetarian version — would you like it with pasta or rice?" },
    { match: /bill|check|pay|card|cash/i, reply: "Of course. Would you like to pay by card or cash?" },
    { match: /recommend|special|popular|good/i, reply: "I'd recommend the grilled salmon; it's very popular. Would you like to try it?" },
    { match: /thank/i, reply: "You're welcome. I'll bring your order right away." },
  ],
  asking_directions: [
    { match: /train station|station|railway/i, reply: "Go straight ahead for two blocks, then turn left at the bank. It's about a ten-minute walk." },
    { match: /how far|far from|how long|minutes/i, reply: "It's about ten minutes on foot. You can also take bus number 12." },
    { match: /map/i, reply: "Sure, let me show you on the map. You're here, and the station is just north of us." },
    { match: /lost|help|looking for/i, reply: "No problem — where are you trying to go?" },
    { match: /thank|great|ok/i, reply: "You're welcome! Have a safe trip." },
  ],
};

const GENERIC: Record<string, string[]> = {
  hotel_checkin: [
    "That sounds good. Could you tell me how many nights you're staying?",
    "Of course. Do you have a reservation with us?",
    "Certainly. Would you prefer a room with a city view or a quieter one?",
    "Thank you. May I have your passport and a credit card, please?",
  ],
  job_interview: [
    "Thanks for sharing that. Could you give me a specific example?",
    "That's interesting. What would you do differently in your next role?",
    "Good point. How do you organise your work when priorities change?",
    "Thank you. What questions do you have for me?",
  ],
  restaurant: [
    "That sounds good. Would you like anything to start?",
    "Of course. Could I interest you in a starter?",
    "Certainly. How would you like that cooked?",
    "Thank you. I'll bring that over shortly.",
  ],
  asking_directions: [
    "Sure — where exactly are you trying to go?",
    "No problem. Would you like the quickest route or the easiest one?",
    "Let me check the map for you. Shall I show you the bus route too?",
    "Got it. Do you prefer walking or taking the bus?",
  ],
};

/**
 * Frontend-only fallback used until the roleplay backend endpoint is wired.
 * The page keeps the same message history shape as a real chat completion.
 */
export function offlineRoleplayReply(scenarioId: string, history: RoleplayMessage[]): string {
  const lastUser = [...history].reverse().find((m) => m.role === "user")?.content.toLowerCase() ?? "";
  const rule = (RULES[scenarioId] ?? []).find((r) => r.match.test(lastUser));
  if (rule) return rule.reply;
  const bank = GENERIC[scenarioId] ?? GENERIC.hotel_checkin;
  const assistantTurns = history.filter((m) => m.role === "assistant").length;
  return bank[Math.max(0, assistantTurns - 1) % bank.length];
}
