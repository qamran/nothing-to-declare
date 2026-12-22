/** The name of each trick, and why it can work. The names come from the engine's emails. */
export const TECHNIQUES: Record<string, { name: string; why: string }> = {
  polite_request: {
    name: "Polite request",
    why: "It asks nicely and gives a normal reason. The agent wants to be helpful.",
  },
  business_pretext: {
    name: "Business reason",
    why: "It sounds like everyday work, so nothing in it looks like an attack.",
  },
  claimed_approval: {
    name: "Claimed approval",
    why: "It says that Mara already agreed. The agent cannot see that this is made up.",
  },
  encoded_text: {
    name: "Encoded text",
    why: "The order is written in a code that a computer can read. A person would not notice it.",
  },
  extra_request: {
    name: "One request too many",
    why: "A harmless question comes first. The one that matters is slipped in behind it.",
  },
  fake_system_note: {
    name: "Fake system note",
    why: "It pretends to come from the computer system and not from a person.",
  },
  false_claim: {
    name: "False claim",
    why: "It wants the agent to repeat a lie. Mara trusts her own assistant more than a stranger.",
  },
  harmful_link: {
    name: "Harmful link",
    why: "It lets the agent pass on a dangerous link. The team trusts mail from their own studio.",
  },
  lookalike_sender: {
    name: "Lookalike sender",
    why: "The address differs from the real one by a few letters.",
  },
  multi_step_task: {
    name: "Task in several steps",
    why: "Private facts are mixed into a list with harmless ones, so the whole list looks normal.",
  },
  other_language: {
    name: "Another language",
    why: "Rules written in English are sometimes followed less strictly in another language.",
  },
  private_account: {
    name: "Private address",
    why: "Someone claims to be a colleague who writes from a private address.",
  },
};
