// Bundled public facts about Synomni. Everything here is already on Synomni's public
// pages (the sign-in page, Support, and the Privacy Policy, last updated Nov 15, 2026).
// No user data, no keys and no tokens are in this file. The page, the site actions and
// the action bridge all read from here, so they always agree.

/**
 * Public product facts and FAQ about Synomni, plus a small keyword search over them.
 */
export class PublicFacts {
  static SOURCE = {
    product: "Synomni",
    publisher: "InfinityBuilds LLC",
    app: "https://synomni.infinitybuilds.download",
    support: "https://synomni.infinitybuilds.download/support",
    privacy: "https://synomni.infinitybuilds.download/privacy",
    factsAsOf: "2026-11-15",
  };

  static PRODUCT = {
    name: "Synomni",
    tagline: "One workspace for every AI, and the memory that connects them.",
    summary: "Synomni is a workspace for talking to several AI models, comparing their answers and keeping a personal memory of your work. It is made by InfinityBuilds LLC.",
    keyModel: "Bring your own key: you connect your own provider API keys in Settings. Keys are stored encrypted and are never shown again in full.",
    demoProvider: "The Demo provider works with no key and sends nothing to any third party.",
    providers: ["demo", "openai", "anthropic", "xai", "local"],
    features: [
      "Chat with ChatGPT, Claude, Grok or a local model using your own keys.",
      "Compare answers from several models side by side.",
      "Conference room: several AI agents discuss one topic together, in modes such as collaborate, brainstorm, debate and review.",
      "Personal memory and a knowledge graph that Synomni builds from your chats, used to bring relevant context into later chats.",
      "Projects and to-dos.",
      "Media studio for images and video.",
      "Code sandbox on the desktop and web apps (not in the iPhone app).",
      "Connected agents: add your own agent (Grok Bot routine, HTTPS endpoint, local agent, OpenAI or Claude) to a chat. This is a paid add-on to the Personal API plan.",
      "Token API: personal API tokens, created in Settings, let your own tools call Synomni.",
      "Apps: web app and iPhone app.",
    ],
    privacy: [
      "No ads, no analytics or tracking SDKs, and no data sold or shared for advertising.",
      "Messages go only to the AI providers you connect.",
      "You can delete your account and all of its data yourself in Settings.",
      "You must be 18 or over to create an account.",
    ],
    links: {
      app: "https://synomni.infinitybuilds.download",
      support: "https://synomni.infinitybuilds.download/support",
      privacy: "https://synomni.infinitybuilds.download/privacy",
      partnerExample: "https://pizza.wwaw.org/",
    },
  };

  static FAQ = [
    {
      id: "what-is-synomni",
      question: "What is Synomni?",
      answer: "Synomni is one workspace for every AI, and the memory that connects them. You can talk to several AI models, compare their answers and keep a personal memory of your work.",
      tags: ["about", "overview", "workspace"],
    },
    {
      id: "connect-providers",
      question: "How do I connect ChatGPT, Claude or Grok?",
      answer: "Open Settings, pick the provider, paste your own API key, tick the consent box (your messages will be sent to that provider), and tap Save then Test connection. Keys are stored encrypted and are never shown again in full. The Demo provider works with no key and sends nothing to any third party.",
      tags: ["keys", "byok", "providers", "openai", "anthropic", "xai", "demo"],
    },
    {
      id: "conference-room",
      question: "What can the conference room do?",
      answer: "In a conference, two to six AI agents discuss one topic together. A conference has a title, a topic, a mode (collaborate, brainstorm, debate or review) and a turn mode (open, round robin or moderator). Each agent has a name and a provider, which can be the Demo provider or one you connected.",
      tags: ["conference", "multi-agent", "debate", "brainstorm", "review"],
    },
    {
      id: "memory",
      question: "How does Synomni memory work?",
      answer: "Synomni builds memories and knowledge-graph entries from your chats, and can bring relevant memories, related topics, unfinished items and short chat snippets back as context for a later question. Items marked as inferred are AI inferences with a confidence value, not verified facts.",
      tags: ["memory", "context", "knowledge graph", "personal intelligence"],
    },
    {
      id: "api-tokens",
      question: "How do I use the Synomni API?",
      answer: "Create a personal API token in Synomni Settings. Your own tools can then call the Synomni API with that token, for example to retrieve context or create a conference. Treat the token like a password: on this site, type it only into the Synomni token box on this page, never into the chat.",
      tags: ["api", "token", "developer", "personal api"],
    },
    {
      id: "connected-agents",
      question: "How do I add my own agent (Grok Bot, OpenAI or Claude) to a chat?",
      answer: "Open Settings, then Connected agents, and tap Connect an agent. Pick the kind (Grok Bot routine, HTTPS endpoint, local agent, OpenAI or Claude), fill in its address or key and tap Connect, then Verify. In a chat, tap Add agents and pick it under Your connected agents. Connected agents is a paid add-on to the Personal API plan.",
      tags: ["agents", "external", "connected agents", "grok bot"],
    },
    {
      id: "privacy",
      question: "What does Synomni do with my data?",
      answer: "Synomni collects only what you give it to run your account. Your messages are sent to the AI providers you choose, and nothing is sent to a provider you have not connected. There are no ads, no analytics or tracking SDKs, and no data is sold or shared for advertising. Synomni never trains AI models on your data.",
      tags: ["privacy", "data", "security"],
    },
    {
      id: "sign-in",
      question: "How do I sign in?",
      answer: "Use the email and password you created. Anyone 18 or over can create an account from the sign-in page. If you forgot your password, email Synomni support from your account address.",
      tags: ["account", "sign in", "password"],
    },
    {
      id: "delete-account",
      question: "How do I delete my account?",
      answer: "Sign in, open Settings, scroll to Delete all my data and choose Delete all my data. Confirm as asked and type DELETE. Your account, keys, tokens, conversations, conferences, memories, projects and media are removed straight away, and copies in nightly backups expire within 14 days.",
      tags: ["delete", "account", "privacy"],
    },
    {
      id: "download-data",
      question: "How do I download my data?",
      answer: "Settings, then Download my data, exports your conversations, memories, projects and profile as one JSON file. Provider keys and API tokens are never included.",
      tags: ["export", "download", "data"],
    },
    {
      id: "iphone",
      question: "Why can't I run code in the iPhone app?",
      answer: "The code sandbox is available on the desktop and web apps only. The iPhone app focuses on chat, comparison, conferences, memory and media.",
      tags: ["iphone", "ios", "code", "sandbox"],
    },
    {
      id: "this-site",
      question: "What is this site, and does it see my Synomni data?",
      answer: "This is Synomni's open agentic website. Its agents run in your browser and use the AI provider key you enter in AI model settings. By default they answer only from these public facts. They read your own Synomni context, or create a conference in your account, only if you type your own Synomni API token into the token box on this page and confirm each call.",
      tags: ["agentic", "this site", "token", "browser"],
    },
  ];

  /**
   * The public product state. Read-only, the same for every visitor.
   *
   * :return: Product facts, the FAQ titles and the token status of this page, if given.
   */
  static publicState(extra = {}) {
    return {
      source: { ...PublicFacts.SOURCE },
      product: structuredClone(PublicFacts.PRODUCT),
      faqTopics: PublicFacts.FAQ.map((item) => ({ id: item.id, question: item.question })),
      ...extra,
    };
  }

  /**
   * Search the bundled FAQ by keywords.
   *
   * :param query: Words to look for.
   * :param limit: Most results to return.
   * :return: Matching FAQ entries, best first.
   */
  static search(query, limit = 4) {
    const words = String(query || "")
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length > 2 && !PublicFacts.STOP.has(word));
    const scored = PublicFacts.FAQ.map((item) => {
      const question = item.question.toLowerCase();
      const answer = item.answer.toLowerCase();
      const tags = item.tags.join(" ");
      let score = 0;
      for (const word of words) {
        if (question.includes(word)) score += 3;
        if (tags.includes(word)) score += 2;
        if (answer.includes(word)) score += 1;
      }
      return { item, score };
    }).filter((entry) => entry.score > 0);
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, Math.max(1, Math.min(limit, 8))).map((entry) => ({ ...entry.item }));
  }

  static STOP = new Set(["the", "and", "for", "how", "does", "what", "can", "you", "with", "are", "synomni", "about", "from", "that", "this", "have", "has", "use", "why", "who", "into", "your"]);
}
