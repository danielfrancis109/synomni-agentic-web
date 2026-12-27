// The actions this site shares with other agent sites, through its action bridge.
// The build names this file in bridge/agent-manifest.json. When another site's assistant
// calls this site, the bridge loads it in a hidden frame on this site's origin, which has
// no page. Only public, bundled facts are shared. The opt-in token actions are never
// shared: they exist only on this site's own page.
import { PublicFacts } from "../public-facts.js";

/**
 * Shares this site's public reads with other agent sites.
 */
class BridgeActions {
  /**
   * Every site on the web. Both shared reads return only facts already on this public
   * page and in Synomni's public Support pages: no visitor data and no token.
   */
  static EVERY_SITE = ["*"];

  static registerActions(actions) {
    actions.register(BridgeActions.publicStateAction());
    actions.register(BridgeActions.searchDocsAction());
  }

  static publicStateAction() {
    return {
      name: "get_synomni_public_state",
      description: "Read public facts about Synomni: what it is, its features, supported providers, the Demo provider, privacy points, links and the public FAQ topics. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: BridgeActions.publicState,
    };
  }

  static publicState() {
    return PublicFacts.publicState();
  }

  static searchDocsAction() {
    return {
      name: "search_public_docs",
      description: "Search the public Synomni FAQ, such as connecting keys, the conference room, memory, API tokens and privacy. Read-only, returns public answers only.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["query"],
        properties: {
          query: { type: "string", minLength: 1, maxLength: 200, description: "Words to look for in the public FAQ." },
          limit: { type: "integer", minimum: 1, maximum: 8, description: "Most answers to return. Default 4." },
        },
      },
      execute: BridgeActions.searchDocs,
    };
  }

  static searchDocs(args) {
    const results = PublicFacts.search(args.query, args.limit ?? 4);
    return { query: String(args.query || ""), results, support: PublicFacts.SOURCE.support };
  }
}

// The bridge calls the module's registerActions export.
export const registerActions = BridgeActions.registerActions;
