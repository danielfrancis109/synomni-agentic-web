// The page object for Synomni's open agentic website.
// The page's own buttons and the site actions both call SynomniPage, so they share one
// set of rules. The visitor's Synomni API token lives only in this module's memory: it is
// never written to storage, cookies, the URL, or any file.
import { PublicFacts } from "./public-facts.js";

/**
 * Page state and the opt-in Synomni calls.
 */
export class SynomniPage {
  static API_BASE = "https://synomni.infinitybuilds.download";
  static MODES = ["collaborate", "brainstorm", "debate", "review"];
  static PROVIDERS = ["demo", "openai", "anthropic", "xai", "local"];

  // Private, in-memory only.
  static token = null;
  static version = 0;

  /**
   * Whether a Synomni token is connected in this tab.
   *
   * :return: True when a token is held in memory.
   */
  static isConnected() {
    return typeof SynomniPage.token === "string" && SynomniPage.token.length > 0;
  }

  /**
   * Public state for the read action.
   *
   * :return: Public product facts plus this tab's token status (never the token).
   */
  static getPublicState() {
    return PublicFacts.publicState({
      visitorToken: {
        connected: SynomniPage.isConnected(),
        note: "A Synomni token is optional. The visitor types it into the token box on this page; it stays in this tab's memory only.",
      },
      version: SynomniPage.version,
    });
  }

  /**
   * Search the bundled public FAQ.
   *
   * :param query: Words to look for.
   * :param limit: Most results.
   * :return: Matching entries.
   */
  static searchDocs(query, limit = 4) {
    const results = PublicFacts.search(query, limit);
    return {
      query: String(query || ""),
      results,
      note: results.length ? "From the public Synomni FAQ bundled with this site." : "No public FAQ entry matched. Say you do not know, or suggest the Support page.",
      support: PublicFacts.SOURCE.support,
    };
  }

  /**
   * Check the token box before the visitor confirms connecting it.
   *
   * :return: {ok: true} or {ok: false, reason}.
   */
  static checkConnect() {
    const value = SynomniPage.readTokenField();
    if (!value && !SynomniPage.isConnected()) {
      return { ok: false, reason: "The Synomni token box on this page is empty. Ask the visitor to type their Synomni API token there, not in the chat, and then try again." };
    }
    if (value && !SynomniPage.looksLikeToken(value)) {
      return { ok: false, reason: "The text in the Synomni token box does not look like a Synomni API token. Ask the visitor to check it." };
    }
    return { ok: true };
  }

  /**
   * Take the token from the page's token box into memory, after the visitor confirmed.
   * Makes no network call. The token is not checked against Synomni here.
   *
   * :return: The connection status, never the token.
   */
  static connectToken() {
    const check = SynomniPage.checkConnect();
    if (!check.ok) {
      return check;
    }
    const value = SynomniPage.readTokenField();
    if (value) {
      SynomniPage.token = value;
      SynomniPage.clearTokenField();
      SynomniPage.version += 1;
    }
    SynomniPage.renderTokenStatus();
    return { ok: true, connected: true, storedIn: "browser memory for this tab only", verified: false };
  }

  /**
   * Forget the token in this tab.
   *
   * :return: The connection status.
   */
  static forgetToken() {
    SynomniPage.token = null;
    SynomniPage.clearTokenField();
    SynomniPage.version += 1;
    SynomniPage.renderTokenStatus();
    return { ok: true, connected: false };
  }

  /**
   * Retrieve the visitor's own Synomni context for a query, after confirmation.
   *
   * :param args: {query}.
   * :return: A promise of the context, or {ok: false, reason}.
   */
  static async retrieveContext(args) {
    if (!SynomniPage.isConnected()) {
      return { ok: false, reason: "No Synomni token is connected in this tab. The visitor can type one into the token box and ask to connect it." };
    }
    const query = String(args?.query || "").trim();
    if (!query) {
      return { ok: false, reason: "A search query is required." };
    }
    const url = `${SynomniPage.API_BASE}/api/v1/context?q=${encodeURIComponent(query.slice(0, 500))}`;
    const reply = await SynomniPage.callApi(url, { method: "GET" });
    if (!reply.ok) {
      return reply;
    }
    return { ok: true, query, context: SynomniPage.summarizeContext(reply.data) };
  }

  /**
   * Create a demo conference in the visitor's own Synomni account, after confirmation.
   * Uses the Demo provider for every agent, so no provider key is needed and nothing is
   * sent to a third-party model by this call.
   *
   * :param args: {title, topic, mode}.
   * :return: A promise of the new conference id, or {ok: false, reason}.
   */
  static async startDemoConference(args) {
    if (!SynomniPage.isConnected()) {
      return { ok: false, reason: "No Synomni token is connected in this tab. The visitor can type one into the token box and ask to connect it." };
    }
    const title = String(args?.title || "").trim();
    const topic = String(args?.topic || "").trim();
    const mode = args?.mode || "collaborate";
    if (!title || title.length > 120) {
      return { ok: false, reason: "The conference needs a title of 1 to 120 characters." };
    }
    if (!topic || topic.length > 2000) {
      return { ok: false, reason: "The conference needs a topic of 1 to 2000 characters." };
    }
    if (!SynomniPage.MODES.includes(mode)) {
      return { ok: false, reason: "The mode must be collaborate, brainstorm, debate or review." };
    }
    const body = {
      title,
      topic,
      mode,
      auto: false,
      agents: [
        { name: "Demo A", provider: "demo" },
        { name: "Demo B", provider: "demo" },
      ],
    };
    const reply = await SynomniPage.callApi(`${SynomniPage.API_BASE}/api/v1/conferences`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!reply.ok) {
      return reply;
    }
    const id = reply.data && typeof reply.data.id === "string" ? reply.data.id : null;
    return {
      ok: true,
      conferenceId: id,
      title,
      mode,
      agents: body.agents,
      openInSynomni: id ? `${SynomniPage.API_BASE}/app/conference/${encodeURIComponent(id)}` : `${SynomniPage.API_BASE}`,
    };
  }

  /**
   * Call the Synomni API with the in-memory token. The token goes only in the
   * Authorization header, never in the URL. No cookies are sent.
   *
   * :param url: The API URL.
   * :param init: Fetch options.
   * :return: A promise of {ok: true, data} or {ok: false, reason}.
   */
  static async callApi(url, init) {
    let response;
    try {
      response = await fetch(url, {
        ...init,
        credentials: "omit",
        redirect: "error",
        referrerPolicy: "no-referrer",
        headers: { ...(init.headers || {}), Authorization: `Bearer ${SynomniPage.token}` },
      });
    } catch (error) {
      return {
        ok: false,
        reason: "The browser could not reach the Synomni API from this site. Synomni may not allow calls from this site's origin yet. Nothing was read or changed here; the visitor can use Synomni directly.",
      };
    }
    let data = null;
    try {
      data = await response.json();
    } catch (error) {
      data = null;
    }
    if (response.status === 401) {
      return { ok: false, reason: "Synomni did not accept the connected token. It may be wrong or revoked." };
    }
    if (!response.ok) {
      const message = data && data.error && typeof data.error.message === "string" ? data.error.message : `HTTP ${response.status}`;
      return { ok: false, reason: `Synomni refused the request: ${message}` };
    }
    return { ok: true, data: data || {} };
  }

  /**
   * Keep only short, plain fields from a context reply.
   *
   * :param data: The API reply.
   * :return: A trimmed context.
   */
  static summarizeContext(data) {
    const list = (value) => (Array.isArray(value) ? value.slice(0, 5) : []);
    const clip = (text) => String(text ?? "").slice(0, 300);
    return {
      note: typeof data.note === "string" ? data.note : undefined,
      memories: list(data.memories).map((m) => ({ kind: m.kind, status: m.status, confidence: m.confidence, content: clip(m.content) })),
      entities: list(data.entities).map((e) => ({ kind: e.kind, name: clip(e.name) })),
      unfinished: list(data.unfinished).map((u) => ({ summary: clip(u.summary) })),
      snippets: list(data.snippets).map((s) => ({ role: s.role, text: clip(s.text) })),
    };
  }

  static looksLikeToken(value) {
    return /^[A-Za-z0-9_\-]{12,200}$/.test(value);
  }

  static readTokenField() {
    if (typeof document === "undefined") {
      return "";
    }
    const field = document.querySelector("#synomni-token");
    return field && typeof field.value === "string" ? field.value.trim() : "";
  }

  static clearTokenField() {
    if (typeof document === "undefined") {
      return;
    }
    const field = document.querySelector("#synomni-token");
    if (field) {
      field.value = "";
    }
  }

  /**
   * Show whether a token is connected. Never shows the token.
   */
  static renderTokenStatus() {
    if (typeof document === "undefined") {
      return;
    }
    const status = document.querySelector("#token-status");
    if (status) {
      status.textContent = SynomniPage.isConnected()
        ? "A Synomni token is connected in this tab's memory. It is forgotten when you close or reload the tab."
        : "No Synomni token connected. Public answers work without one.";
    }
  }

  /**
   * Wire the page's own buttons.
   */
  static bindPage() {
    if (typeof document === "undefined") {
      return;
    }
    const connect = document.querySelector("#token-connect");
    const forget = document.querySelector("#token-forget");
    connect?.addEventListener("click", () => {
      const result = SynomniPage.connectToken();
      if (!result.ok) {
        const status = document.querySelector("#token-status");
        if (status) status.textContent = result.reason;
      }
    });
    forget?.addEventListener("click", () => SynomniPage.forgetToken());
    document.querySelector("#synomni-token-form")?.addEventListener("submit", (event) => event.preventDefault());
    SynomniPage.renderTokenStatus();
    SynomniPage.renderFaq();
  }

  /**
   * Show the bundled FAQ on the page, so the public facts are visible without the chat.
   */
  static renderFaq() {
    const list = document.querySelector("#faq-list");
    if (!list) {
      return;
    }
    for (const item of PublicFacts.FAQ) {
      const details = document.createElement("details");
      const summary = document.createElement("summary");
      summary.textContent = item.question;
      const answer = document.createElement("p");
      answer.textContent = item.answer;
      details.append(summary, answer);
      list.append(details);
    }
  }
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => SynomniPage.bindPage());
  } else {
    SynomniPage.bindPage();
  }
}
