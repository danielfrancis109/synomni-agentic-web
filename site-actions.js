// Registers this website's operations with the agent runtime.
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>.
//
// Two reads answer from public facts bundled with this site. Three opt-in actions are
// "irreversible", so the runtime opens a confirmation dialog before they run: connecting
// the token typed into the page, reading the visitor's own Synomni context, and creating
// a demo conference in the visitor's own Synomni account.
import { SynomniPage } from "./page.js";

/**
 * Describes the site's operations as actions the agents can call.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.publicStateAction());
    actions.register(SiteActions.searchDocsAction());
    actions.register(SiteActions.connectTokenAction());
    actions.register(SiteActions.retrieveContextAction());
    actions.register(SiteActions.startConferenceAction());
  }

  static publicStateAction() {
    return {
      name: "get_synomni_public_state",
      description: "Read public facts about Synomni: what it is, its features, supported providers, the Demo provider, privacy points, links, the public FAQ topics, and whether the visitor connected a Synomni token in this tab (never the token). Changes nothing. Call it before answering about Synomni's features.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: SiteActions.publicState,
    };
  }

  static publicState() {
    return SynomniPage.getPublicState();
  }

  static searchDocsAction() {
    return {
      name: "search_public_docs",
      description: "Search the public Synomni FAQ bundled with this site, such as connecting keys, the conference room, memory, API tokens, privacy, deleting an account. Read-only, returns public answers only. Call it for how-to questions.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["query"],
        properties: {
          query: { type: "string", minLength: 1, maxLength: 200, description: "Words to look for in the public FAQ." },
          limit: { type: "integer", minimum: 1, maximum: 8, description: "Most answers to return. Default 4." },
        },
      },
      execute: SiteActions.searchDocs,
    };
  }

  static searchDocs(args) {
    return SynomniPage.searchDocs(args.query, args.limit ?? 4);
  }

  static connectTokenAction() {
    return {
      name: "connect_synomni_token",
      description: "Connect the Synomni API token the visitor typed into the token box on this page, so later confirmed calls can use it. Takes no token: never ask the visitor to paste a token in the chat. The token stays in this tab's memory only. The browser asks the visitor to confirm first. Returns whether a token is connected.",
      effect: "irreversible",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: SiteActions.connectToken,
    };
  }

  static connectToken() {
    return SynomniPage.connectToken();
  }

  static retrieveContextAction() {
    return {
      name: "retrieve_context",
      description: "Read the visitor's own Synomni memories and context for a query, using the Synomni token connected in this tab. Needs a connected token. The browser asks the visitor to confirm before anything is sent to Synomni. Returns short snippets of the visitor's own context.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["query"],
        properties: {
          query: { type: "string", minLength: 1, maxLength: 500, description: "What to look up in the visitor's own Synomni context." },
        },
      },
      execute: SiteActions.retrieveContext,
    };
  }

  static retrieveContext(args) {
    return SynomniPage.retrieveContext(args);
  }

  static startConferenceAction() {
    return {
      name: "start_demo_conference",
      description: "Create a demo conference in the visitor's own Synomni account, with two Demo-provider agents, using the Synomni token connected in this tab. Needs a connected token. The browser asks the visitor to confirm before the conference is created. Returns the new conference id and a link.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["title", "topic"],
        properties: {
          title: { type: "string", minLength: 1, maxLength: 120, description: "A short title the visitor chose or agreed to." },
          topic: { type: "string", minLength: 1, maxLength: 2000, description: "The topic the agents should discuss." },
          mode: { type: "string", enum: ["collaborate", "brainstorm", "debate", "review"], description: "Conference mode. Default collaborate." },
        },
      },
      execute: SiteActions.startConference,
    };
  }

  static startConference(args) {
    return SynomniPage.startDemoConference(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
