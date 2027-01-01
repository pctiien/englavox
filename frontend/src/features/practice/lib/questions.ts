export interface PracticeQuestion {
  id: string;
  part: "Part 1" | "Part 2" | "Part 3";
  topic: string;
  question: string;
  cueCard?: boolean;
  /** "You should say" bullets for Part 2 cue cards. */
  cueCardBullets?: string[];
  /** Follow-up Part 3 discussion questions for a Part 2 cue card. */
  part3FollowUps?: string[];
}

/**
 * Forecast-style practice question bank, grouped by IELTS Speaking part.
 * Part 1 is grouped by topic (many questions per topic), Part 2 follows the
 * cue-card format used in the real test ("You should say..." + Part 3
 * follow-ups), Part 3 is a topic-based list.
 */

export interface Part1Topic {
  topic: string;
  questions: PracticeQuestion[];
}

const p1 = (topic: string, idx: number, question: string): PracticeQuestion => ({
  id: `p1-${topic.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${idx}`,
  part: "Part 1",
  topic,
  question,
});

export const PART1_TOPICS: Part1Topic[] = [
  {
    topic: "Work & studies",
    questions: [
      p1("Work & Studies", 1, "What do you enjoy most about study or work?"),
      p1("Work & Studies", 2, "What do you dislike most about study or work?"),
      p1("Work & Studies", 3, "Do you work or are you a student?"),
      p1("Work & Studies", 4, "What kind of job would you like to have in the future?"),
    ],
  },
  {
    topic: "Hometown",
    questions: [
      p1("Hometown", 1, "Where are you from?"),
      p1("Hometown", 2, "What do you like most about your hometown?"),
      p1("Hometown", 3, "Is your hometown a good place for young people?"),
      p1("Hometown", 4, "Has your hometown changed in recent years?"),
    ],
  },
  {
    topic: "Home & accommodation",
    questions: [
      p1("Home & Accommodation", 1, "Do you live in a house or an apartment?"),
      p1("Home & Accommodation", 2, "What is your favourite room in your home?"),
      p1("Home & Accommodation", 3, "What would you like to change about your home?"),
      p1("Home & Accommodation", 4, "Do you prefer living in a city or in the countryside?"),
    ],
  },
  {
    topic: "Daily routine",
    questions: [
      p1("Daily Routine", 1, "What is your daily routine like?"),
      p1("Daily Routine", 2, "What do you usually do on weekends?"),
      p1("Daily Routine", 3, "Are you a morning person or a night owl?"),
      p1("Daily Routine", 4, "What is the best part of your day?"),
    ],
  },
  {
    topic: "Music",
    questions: [
      p1("Music", 1, "Do you like music?"),
      p1("Music", 2, "What kind of music do you listen to?"),
      p1("Music", 3, "When do you usually listen to music?"),
      p1("Music", 4, "Have you ever learned to play a musical instrument?"),
    ],
  },
  {
    topic: "Reading",
    questions: [
      p1("Reading", 1, "Do you like reading?"),
      p1("Reading", 2, "What kind of books do you read?"),
      p1("Reading", 3, "When did you last read a book?"),
      p1("Reading", 4, "Do you prefer paper books or e-books?"),
    ],
  },
  {
    topic: "Weather & seasons",
    questions: [
      p1("Weather & Seasons", 1, "What is your favourite season?"),
      p1("Weather & Seasons", 2, "What kind of weather do you like?"),
      p1("Weather & Seasons", 3, "Does the weather affect your mood?"),
      p1("Weather & Seasons", 4, "What do you usually do on rainy days?"),
    ],
  },
  {
    topic: "Food & cooking",
    questions: [
      p1("Food & Cooking", 1, "Do you prefer tea or coffee?"),
      p1("Food & Cooking", 2, "What is your favourite food?"),
      p1("Food & Cooking", 3, "Do you enjoy cooking?"),
      p1("Food & Cooking", 4, "Do you often eat out?"),
    ],
  },
  {
    topic: "Sport & exercise",
    questions: [
      p1("Sport & Exercise", 1, "Do you often play sports?"),
      p1("Sport & Exercise", 2, "What sport is popular in your country?"),
      p1("Sport & Exercise", 3, "Do you prefer watching or playing sports?"),
      p1("Sport & Exercise", 4, "Do you think children should do more sport?"),
    ],
  },
  {
    topic: "Technology",
    questions: [
      p1("Technology", 1, "How often do you use your phone?"),
      p1("Technology", 2, "What apps do you use most?"),
      p1("Technology", 3, "Do you think technology makes life easier?"),
      p1("Technology", 4, "What was the first piece of technology you owned?"),
    ],
  },
  {
    topic: "Friends",
    questions: [
      p1("Friends", 1, "Do you have many friends?"),
      p1("Friends", 2, "How often do you meet your friends?"),
      p1("Friends", 3, "What makes a good friend?"),
      p1("Friends", 4, "Have your friendships changed as you got older?"),
    ],
  },
  {
    topic: "Travel & holidays",
    questions: [
      p1("Travel & Holidays", 1, "Do you like travelling?"),
      p1("Travel & Holidays", 2, "Where did you last go on holiday?"),
      p1("Travel & Holidays", 3, "Do you prefer travelling alone or with others?"),
      p1("Travel & Holidays", 4, "Do you think a vacation is a good time for you to relax?"),
    ],
  },
  {
    topic: "Shopping",
    questions: [
      p1("Shopping", 1, "Do you enjoy shopping?"),
      p1("Shopping", 2, "How often do you go shopping?"),
      p1("Shopping", 3, "Do you prefer shopping online or in shops?"),
      p1("Shopping", 4, "What was the last thing you bought?"),
    ],
  },
  {
    topic: "Sleep",
    questions: [
      p1("Sleep", 1, "How many hours do you usually sleep?"),
      p1("Sleep", 2, "Do you prefer to sleep early or stay up late?"),
      p1("Sleep", 3, "What do you do before going to bed?"),
      p1("Sleep", 4, "Do you think people today sleep enough?"),
    ],
  },
  {
    topic: "Vacation",
    questions: [
      p1("Vacation", 1, "What do you usually do on vacation?"),
      p1("Vacation", 2, "Do you like to plan your vacation in advance?"),
      p1("Vacation", 3, "Where would you like to go for your next vacation?"),
      p1("Vacation", 4, "Do you think short breaks are better than long holidays?"),
    ],
  },
  {
    topic: "Public transport",
    questions: [
      p1("Public Transport", 1, "Do you often use public transport?"),
      p1("Public Transport", 2, "What is public transport like in your city?"),
      p1("Public Transport", 3, "Would you like to take the bus more often?"),
      p1("Public Transport", 4, "What is the best way to travel around your city?"),
    ],
  },
];

export const PART1_QUESTIONS: PracticeQuestion[] = PART1_TOPICS.flatMap((t) => t.questions);

/** Part 2 cue cards with "You should say" bullets and Part 3 follow-ups. */
export const PART2_CARDS: PracticeQuestion[] = [
  {
    id: "p2-place",
    part: "Part 2",
    topic: "Places",
    question: "Describe a place you would like to visit.",
    cueCard: true,
    cueCardBullets: [
      "Where it is",
      "How you would get there",
      "What you would do there",
      "And explain why you would like to visit it",
    ],
    part3FollowUps: [
      "Why do people like travelling?",
      "What are the advantages of travelling abroad?",
      "Do you think tourism has any disadvantages?",
    ],
  },
  {
    id: "p2-person-help",
    part: "Part 2",
    topic: "People",
    question: "Describe a person who has helped you a lot.",
    cueCard: true,
    cueCardBullets: [
      "Who this person is",
      "How you know this person",
      "How they helped you",
      "And explain how you felt about it",
    ],
    part3FollowUps: [
      "What kind of people are most helpful to others?",
      "Should children learn to help others from a young age?",
      "Do you think people today are more or less helpful than in the past?",
    ],
  },
  {
    id: "p2-achievement",
    part: "Part 2",
    topic: "Achievement",
    question:
      "Describe a person you know who successfully achieved something difficult.",
    cueCard: true,
    cueCardBullets: [
      "Who it is",
      "What he/she had achieved",
      "How difficult it was",
      "And explain how you felt about it",
    ],
    part3FollowUps: [
      "Why do some people find it difficult to achieve their goals?",
      "What kind of goals should young people set?",
      "Is success more about luck or hard work?",
    ],
  },
  {
    id: "p2-book",
    part: "Part 2",
    topic: "Books",
    question: "Describe a book you enjoyed reading.",
    cueCard: true,
    cueCardBullets: [
      "What the book is about",
      "When you read it",
      "Why you decided to read it",
      "And explain why you enjoyed it",
    ],
    part3FollowUps: [
      "Do you think reading books is important?",
      "Are people reading less than before? How can we encourage them?",
      "Do you prefer paper books or e-books?",
    ],
  },
  {
    id: "p2-skill",
    part: "Part 2",
    topic: "Skills",
    question: "Describe a skill that took you a long time to learn.",
    cueCard: true,
    cueCardBullets: [
      "What the skill is",
      "How you learned it",
      "How long it took you",
      "And explain how you felt about it",
    ],
    part3FollowUps: [
      "What skills are most useful today?",
      "Should children learn practical skills at school?",
      "Is it easier to learn new skills when you are young?",
    ],
  },
  {
    id: "p2-trip",
    part: "Part 2",
    topic: "Travel",
    question: "Describe a trip that you remember well.",
    cueCard: true,
    cueCardBullets: [
      "Where and when you went",
      "Who you went with",
      "What you did there",
      "And explain why you remember it well",
    ],
    part3FollowUps: [
      "Why do people like travelling?",
      "Do people travel more today than in the past?",
      "What problems can tourism cause?",
    ],
  },
  {
    id: "p2-app",
    part: "Part 2",
    topic: "Technology",
    question: "Describe a website or app you find useful.",
    cueCard: true,
    cueCardBullets: [
      "What the website or app is",
      "How often you use it",
      "What you use it for",
      "And explain why you find it useful",
    ],
    part3FollowUps: [
      "How has technology changed communication?",
      "Do you think people spend too much time on their phones?",
      "Are there any disadvantages of using apps too much?",
    ],
  },
  {
    id: "p2-goal",
    part: "Part 2",
    topic: "Goals",
    question: "Describe a goal you would like to achieve in the future.",
    cueCard: true,
    cueCardBullets: [
      "What the goal is",
      "Why you want to achieve it",
      "What you will do to reach it",
      "And explain how it would make you feel",
    ],
    part3FollowUps: [
      "Why is it important to set goals?",
      "What goals do young people usually have?",
      "Do people change their goals as they get older?",
    ],
  },
];

export interface Part3Set {
  topic: string;
  questions: PracticeQuestion[];
}

const p3 = (topic: string, idx: number, question: string): PracticeQuestion => ({
  id: `p3-${topic.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${idx}`,
  part: "Part 3",
  topic,
  question,
});

/** Part 3 discussion questions grouped into topic sets (3-4 questions per topic). */
export const PART3_TOPICS: Part3Set[] = [
  {
    topic: "Travel",
    questions: [
      p3("Travel", 1, "Why do people like travelling?"),
      p3("Travel", 2, "What are the advantages of travelling abroad?"),
      p3("Travel", 3, "Do people travel more today than in the past?"),
      p3("Travel", 4, "What problems can tourism cause?"),
    ],
  },
  {
    topic: "Work",
    questions: [
      p3("Work", 1, "What makes a good colleague?"),
      p3("Work", 2, "Is it better to work in a team or alone?"),
      p3("Work", 3, "Why do young people change jobs more often today?"),
      p3("Work", 4, "What skills will be important in the future job market?"),
    ],
  },
  {
    topic: "Technology",
    questions: [
      p3("Technology", 1, "How has technology changed communication?"),
      p3("Technology", 2, "Do you think people spend too much time on their phones?"),
      p3("Technology", 3, "What are the advantages and disadvantages of social media?"),
      p3("Technology", 4, "Should children be allowed to use smartphones?"),
    ],
  },
  {
    topic: "Education",
    questions: [
      p3("Education", 1, "Should students learn a foreign language from an early age?"),
      p3("Education", 2, "What is the most important subject for children to learn?"),
      p3("Education", 3, "Are exams a good way to measure students' ability?"),
      p3("Education", 4, "How has online learning changed education?"),
    ],
  },
  {
    topic: "Cities",
    questions: [
      p3("Cities", 1, "What are the advantages of living in a city?"),
      p3("Cities", 2, "What are the disadvantages of living in a big city?"),
      p3("Cities", 3, "Why do many young people move to cities?"),
      p3("Cities", 4, "How can cities be made better for people to live in?"),
    ],
  },
  {
    topic: "Environment",
    questions: [
      p3("Environment", 1, "Are people today more aware of environmental problems?"),
      p3("Environment", 2, "What can individuals do to protect the environment?"),
      p3("Environment", 3, "Should governments do more to reduce pollution?"),
      p3("Environment", 4, "Do you think people will change their habits to save the planet?"),
    ],
  },
  {
    topic: "Health",
    questions: [
      p3("Health", 1, "How can people stay healthy in modern life?"),
      p3("Health", 2, "Why do some people find it hard to exercise regularly?"),
      p3("Health", 3, "Is mental health as important as physical health?"),
      p3("Health", 4, "Should governments encourage healthy eating?"),
    ],
  },
  {
    topic: "Sport",
    questions: [
      p3("Sport", 1, "Are sports important for young people?"),
      p3("Sport", 2, "Why do some people prefer watching sports to playing them?"),
      p3("Sport", 3, "Do you think schools should provide more sports facilities?"),
      p3("Sport", 4, "Should governments spend more money on sports or on other public services?"),
    ],
  },
  {
    topic: "Reading",
    questions: [
      p3("Reading", 1, "Do you think reading books is important?"),
      p3("Reading", 2, "Why are some young people reading less than before?"),
      p3("Reading", 3, "Do you prefer paper books or e-books? Why?"),
      p3("Reading", 4, "How can parents encourage children to read more?"),
    ],
  },
  {
    topic: "Music",
    questions: [
      p3("Music", 1, "Do you think music is important in people's lives?"),
      p3("Music", 2, "Why do people listen to music in different situations?"),
      p3("Music", 3, "Has technology changed the way people listen to music?"),
      p3("Music", 4, "Should music be taught in schools?"),
    ],
  },
];

export const PART3_QUESTIONS: PracticeQuestion[] = PART3_TOPICS.flatMap((s) => s.questions);

export function questionsByPart(part: "Part 1" | "Part 2" | "Part 3"): PracticeQuestion[] {
  if (part === "Part 1") return PART1_QUESTIONS;
  if (part === "Part 2") return PART2_CARDS;
  return PART3_QUESTIONS;
}

export function getQuestionById(id: string | null): PracticeQuestion | undefined {
  if (!id) return undefined;
  return (
    PART1_QUESTIONS.find((q) => q.id === id) ??
    PART2_CARDS.find((q) => q.id === id) ??
    PART3_QUESTIONS.find((q) => q.id === id)
  );
}
