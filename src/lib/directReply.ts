import type { PublicUser } from "./auth";

export function getDirectAccountOrSmallTalkReply(
  rawQuestion: string,
  user: PublicUser
): string | null {
  const q = rawQuestion
    .toLowerCase()
    .replace(/[?.!,;:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

  // Questions about the logged-in user's account
  if (
    /\b(my name|who am i|tell me my name|what is my name|what's my name|whats my name|do you know my name)\b/.test(
      q
    )
  ) {
    return `Your name is ${user.name}.`;
  }

  if (/\b(my email|what is my email|what's my email|whats my email|tell me my email)\b/.test(q)) {
    return `Your account email is ${user.email}.`;
  }

  if (/\b(my account|my profile|about me)\b/.test(q) && q.split(" ").length <= 6) {
    return `You are signed in as ${user.name} (${user.email}).`;
  }

  // Greetings & small talk (only when short/conversational so real questions still go to research)
  if (/^(hi|hello|hey|yo|hii+|heyy+|namaste|hola)(\s+(there|assistant|bot|ai))?$/.test(q)) {
    const first = user.name.trim().split(/\s+/)[0] || user.name;
    return `Hi ${first}! How can I help you today?`;
  }

  if (/^good\s+(morning|afternoon|evening|night)(\s+\w+)?$/.test(q)) {
    const first = user.name.trim().split(/\s+/)[0] || user.name;
    return `Good ${q.split(" ")[1]}, ${first}! What would you like to explore?`;
  }

  if (/^(how are you|how r u|how's it going|hows it going|whats up|what's up|sup)$/.test(q)) {
    return "I'm doing great and ready to help! Ask me anything you'd like to research or discuss.";
  }

  if (/^(thanks|thank you|thx|ty|thanks a lot|thank you so much)$/.test(q)) {
    return "You're welcome! Let me know if you need anything else.";
  }

  if (/^(bye|goodbye|see you|see ya|take care)$/.test(q)) {
    const first = user.name.trim().split(/\s+/)[0] || user.name;
    return `Goodbye, ${first}! Come back anytime.`;
  }

  if (/^(who are you|what are you|what can you do|help)$/.test(q)) {
    return "I'm Universal Research, your assistant for quick answers and deep research with real sources. Ask a question anytime, or switch to Deep Research for a detailed report.";
  }

  if (/^(ok|okay|cool|nice|great|awesome|got it|sure)$/.test(q)) {
    return "Sounds good! Ask me anything whenever you're ready.";
  }

  return null;
}
