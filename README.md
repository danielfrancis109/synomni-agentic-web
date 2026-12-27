# Synomni Chamber: Synomni on the Open Agentic Web

Synomni published as an open agentic website, built for the Open Agentic Web Challenge
(deadline Monday, January 11, 2027, 11:00 AM ET). Entry by InfinityBuilds LLC.

The site follows the Worldwide Agentic Web MVP spec, Profile 0.3 (18 November 2026), from
https://github.com/cognizant-ai-labs/agentic-web. A coordinator and two specialists run
**in the visitor's browser**, on the AI provider and key the visitor chooses in
**⚙ AI model settings**. The site holds no model key of its own.

Intended address: https://agents.synomni.infinitybuilds.download (not deployed yet).
Network URL for other agentic sites: https://agents.synomni.infinitybuilds.download/synomni_chamber

## What is on the page

- A short description of the network and links to the public agent files.
- The assistant, mounted with the official browser runtime, including the BYOK panel
  (Otari by default; OpenAI, OpenRouter, Anthropic and other OpenAI-compatible routers
  can be chosen there).
- An optional **Synomni token** box. A visitor who wants the assistant to read their own
  Synomni context, or to start a demo conference in their own account, types their own
  Synomni API token there, never in the chat.
- The public Synomni FAQ, and a note about the linked example site.

## Agent network: `synomni_chamber`

| Agent | Job |
| --- | --- |
| `chamber_coordinator` (front agent) | Greets the visitor, answers public questions, routes to the specialists, and can ask the official example site Little Oven Pizza. |
| `memory_specialist` | Explains Synomni memory; with opt-in and confirmation, reads the visitor's own context. |
| `conference_specialist` | Explains the conference room; with opt-in and confirmation, creates a demo conference. |

`synomni_chamber.hocon` is the source. `synomni_chamber.network.json` is generated from
it by the upstream `build_network.mjs` and is fully resolved: no includes and no
environment substitutions.

## Site actions

| Action | Effect | What it does |
| --- | --- | --- |
| `get_synomni_public_state` | read | Public product facts bundled with the site, and whether a token is connected in this tab (never the token). |
| `search_public_docs` | read | Keyword search over the bundled public FAQ. |
| `connect_synomni_token` | irreversible (confirmed) | Keeps the token typed into the page's token box in this tab's memory. Takes no token argument. |
| `retrieve_context` | irreversible (confirmed) | Calls `GET /api/v1/context` on Synomni with the connected token. |
| `start_demo_conference` | irreversible (confirmed) | Calls `POST /api/v1/conferences` with two Demo-provider agents. |

In this runtime only `irreversible` opens a confirmation dialog, so the three opt-in
actions use it. If no token is connected, the dialog is not offered and the agent is told
why.

### Token handling

- The token is typed into a password field on the page and kept only in a JavaScript
  variable in `page.js`. It is never put in localStorage, sessionStorage, cookies, the
  URL, the manifest, the network JSON or any action argument or result.
- It is sent only in the `Authorization` header to
  `https://synomni.infinitybuilds.download`, with cookies omitted and redirects refused.
- Reloading or closing the tab forgets it. **Forget token** clears it sooner.

### Known limit: cross-origin calls to the Synomni API

On December 27, 2026, `GET https://synomni.infinitybuilds.download/api/v1/context`
answered 401 without an `Access-Control-Allow-Origin` header. Unless Synomni later allows
this site's origin, the browser will block the two live calls, and the action reports
that it could not reach Synomni. Nothing is changed on the Synomni server by this
project. The public reads and the chat do not depend on it.

## Linked sites

- This network can ask **Little Oven Pizza**, the official example at
  https://pizza.wwaw.org/little_oven_pizza, after the visitor agrees on a consent card.
  Its bridge shares its reads only with its own partner sites, so from here it answers
  from its instructions.
- Other agentic sites can load this network through `bridge/action-bridge.html`.
  `bridge/bridge-actions.js` shares only the two public reads, with every site. The
  token actions are never shared.
- `links.json` lists the peer under `peers` for readers. The partner itself is named by
  its full network URL in the network file, which is what the runtime uses.

## Files

```text
index.html, styles.css, favicon.svg   the page
page.js                               page state, token in memory, opt-in Synomni calls
public-facts.js                       bundled public product facts and FAQ
site.js                               boots the runtime, greeting, confirmation dialogs
site-actions.js                       registers the five site actions
agent-manifest.json                   the agent-site manifest
synomni_chamber.hocon                 network source
synomni_chamber.network.json          resolved network (generated)
links.json                            peer link map
agent-mcp.json, .well-known/          discovery files (generated)
bridge/                               action bridge for other agentic sites
runtime/                              official browser runtime, copied unchanged
deploy/Caddyfile.snippet              static hosting with CORS (not applied)
tests/                                Node tests
LICENSE                               MIT, InfinityBuilds LLC
```

`runtime/` is copied unchanged from `skills/agentify-website/runtime/` in
cognizant-ai-labs/agentic-web and keeps its own `runtime/LICENSE.txt` (Apache License 2.0).

## Run and test locally

Needs Node.js 22 or newer.

```shell
node /workspace/agentic-web-upstream/skills/agentify-website/scripts/serve_site.mjs . --port 8080
node --test "tests/*.test.mjs"
node /workspace/agentic-web-upstream/skills/agentify-website/scripts/build_network.mjs synomni_chamber.hocon --manifest agent-manifest.json --check
```

The server sends `Access-Control-Allow-Origin: *` on the public agent files. Open
http://127.0.0.1:8080/ and add your own key in **⚙ AI model settings**. On localhost the
runtime also keeps saved keys in a cookie that other local sites can read, so use a key
with a low spending limit, then choose **Delete setup** and close the tab.

To rebuild the network after editing the HOCON, run the build command without `--check`.

## Privacy

The published files contain only public facts about Synomni from its public Support and
Privacy pages. There are no keys, tokens or user data. The assistant sends the visitor's
messages, and the page data it reads, to the LLM provider the visitor picks.

## License

MIT, copyright 2026 InfinityBuilds LLC. See `LICENSE`. The bundled runtime is Apache 2.0.
