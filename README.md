# NFC Tap Builder by Tap.Giving

Welcome. This is the public home of Tap.Giving's MCP server, "NFC Tap
Builder by Tap.Giving". A design tool first: this server helps you create print-ready NFC tap artwork proofs. Work from its published spec and design directions, compose the artwork with your own tools, and submit the finished file to see it on the disc as a proof. The artwork is yours: print-ready, vendor-neutral, yours to take to any printer. Ordering discs through Tap.Giving is an optional next step, only if you want it. The discs it designs for are custom
NFC tap discs, tap plates, and tap tags. The Redirect Dashboard is
included with every order.

- **Website:** [https://tap.giving](https://tap.giving)
- **Endpoint:** `POST https://tap.giving/mcp` (MCP over Streamable
  HTTP, JSON-RPC 2.0, stateless). `GET https://tap.giving/mcp`
  returns a short self-description for people and agents.
- **Agent index:** [https://tap.giving/llms.txt](https://tap.giving/llms.txt),
  the site's llms.txt, names this server and links back to this repo.
- **Chrome extension:** [Tap.Giving NFC Tap Disc Links](https://chromewebstore.google.com/detail/tapgiving-nfc-tap-disc-li/hefhnjcipcjbpbafjmnpnecdjnjoieii), the free companion extension that repoints a tap disc's destination from the page you are already on.
- **Spec:** the published design and tool contracts live in
  [docs/spec.md](docs/spec.md). See the live registry for current input schemas.
- **This repo stays clean:** README, the published spec, and the
  released server code. Working notes and anything touching private
  business operations live elsewhere by design.
- [Privacy Policy](https://tap.giving/privacy.html)

## Build a disc from chat

Start with the [shared playbook](https://tap.giving/mcp/build-a-tap.md).
No installation or signup is required. [GET the tool schemas](https://tap.giving/mcp/http).
Read-only clients can GET `https://tap.giving/mcp/http/get_discovery`,
`https://tap.giving/mcp/http/get_artwork_spec`, and
`https://tap.giving/mcp/http/get_examples`, with optional query parameters
matching their schemas (get_discovery: intent; get_artwork_spec: shape and
chosenExampleRef; get_examples: shape, offset, and count). For example, GET
`/mcp/http/get_artwork_spec?shape=round`. POST JSON arguments to
`https://tap.giving/mcp/http/{name}` for every tool; every other tool is
POST-only.
Design with the person's own logo and no added text. Delivered examples may show a tap prompt, caption, QR code, divider, or tap icon from a historical or customer-directed design. For agent-submitted artwork, logo-only governs: use an example only for palette, background, logo placement, logo scale, and general balance. Do not copy its tap prompt, captions, QR code, divider, or icon slots, and do not match its type hierarchy. A wordmark inside the organization's own logo is part of the logo. If the customer explicitly wants tap wording or a QR code, route that as a team design exception instead of adding it to agent-submitted artwork. Send literal
`file.svg` or raw artwork bytes with consent. Show the returned preview
and take the selected artworkRef through recap and confirmed placement.
A person pays the hosted invoice and approves the final proof.

## Connect (no key anywhere)

Any MCP client connects with this block alone:

```json
{
  "mcpServers": {
    "tap-giving": {
      "type": "http",
      "url": "https://tap.giving/mcp"
    }
  }
}
```

No account, key, or login exists anywhere in this server, for any
tool, order status included. Order status is read with the order's
status reference, issued at placement and carried in the order's
email. Your reference is in your invoice email; if you cannot find it, email hello@tap.giving from the order email and the team re-sends it.

Claude Code, one line:

```sh
claude mcp add --transport http tap-giving https://tap.giving/mcp
```

Discovery, product facts, the artwork spec, and the
order questions ask nothing; exact totals come from get_quote in
Part 2, at the end. Part 1 (design) carries no pricing at all. The live `GET https://tap.giving/mcp` self-description
carries this same connect guidance.

## What the server does

A design tool first: this server helps you create print-ready NFC tap artwork proofs. Work from its published spec and design directions, compose the artwork with your own tools, and submit the finished file to see it on the disc as a proof. The artwork is yours: print-ready, vendor-neutral, yours to take to any printer. Ordering discs through Tap.Giving is an optional next step, only if you want it.

The discs themselves are custom NFC tap discs, tap plates, and tap
tags for organizations of every kind: built for churches, nonprofits, restaurants, coffee shops, and local businesses,
designed by your own agent.

Nothing in this server needs a key, a login, or an account: an agent
can discover the product, read the artwork spec with delivered example
designs, and submit artwork for validation before any contact exists.
Part 1 (design) carries no pricing at all; exact pricing is quoted only
at the quote step, in Part 2.

This server moves no money itself: when an order is placed, Tap.Giving emails the invoice and the design proof, and a person pays the hosted invoice. (The final step's exact label is "Email me my invoice and design proof.") Payment, design approval, and production release stay human gates: no tool takes payment, approves a design, or releases an order to production.

## Tools

| Tool | What it does | Annotations | Returns |
|---|---|---|---|
| `get_discovery` | One-call orientation: the product, the two shapes, the two-part flow (Part 1 design, Part 2 order), the artwork summary, and the tool list. Part 1 content only: no pricing, no credential of any kind. | readOnlyHint: true, idempotentHint: true | `server`, `introduction.product`, `capabilities` |
| `get_quote` (also findable as "get_pricing"; there is no separate `get_pricing` tool) | Part 2: an exact quote from the published tiers; below 100 discs is refused with the minimum stated. | readOnlyHint: true, idempotentHint: true | `discUnitCents`, `discSubtotalCents`, `grandTotalCents`, and the discount-eligibility sentence |
| `get_product` | Full product facts: sizes, materials, mounting, turnaround, anti-metal facts, related products. Part 1 surface: no prices. | readOnlyHint: true, idempotentHint: true | product facts with images |
| `get_artwork_spec` | The design spec as machine-followable data: geometry, bleed, safe zones, the numbered delivered-artwork examples with their reproduction data, the P-13 verify-against-example data, and the print-ready PDF output standard (the user's agent produces the PDF; the server never builds or returns one). | readOnlyHint: true, idempotentHint: true | spec data with images |
| `get_examples` | The delivered-design gallery: real finished discs Tap.Giving produced, as labeled images, paged nine at a time. Part 1 surface: no prices. | readOnlyHint: true, idempotentHint: true | labeled example images |
| `get_order_questions` | Part 2 entry: the order questions in Ryan's order (email first via the intent capture, then organization name, shipping address and phone, quantity, shape, mounting, and the link destination as a recap confirmation). The price range line is first stated here. | readOnlyHint: true, idempotentHint: true | the question set as structured data, with images |
| `get_recap` | The pre-order recap: the artwork, the answers, and the exact total, bound to the captured intent's email. | readOnlyHint: true, idempotentHint: true | recap block with the artwork image |
| `start_order_intent` | Captures the contact email (Part 2 opens here) and returns the plain next step: no key, no login, no account is needed to complete an order. | readOnlyHint: false, idempotentHint: true | `{captured, nextStep}` |
| `submit_artwork` | Submits the agent's finished artwork file for the on-disc proof; returns the export block (the submitted file byte-identical, a PNG render, the on-disc preview). | readOnlyHint: false, idempotentHint: true | artwork reference, validation, export block with images |
| `create_order` | Place the confirmed order and return the hosted invoice link when ready. | readOnlyHint: false, idempotentHint: true | orderRef, statusRef, invoice, delivery state |
| `get_order_status` | Where an order stands, read with the order's `statusRef` (a capability issued at placement; only its hash is stored): stage, invoice state, fulfillment and tracking, quantity, and the order's own artwork preview. | readOnlyHint: true, idempotentHint: true | status block with image |

## Skill (Skills over MCP)

The server also publishes one skill, `build-a-tap`: the end-to-end
playbook for taking an organization from first interest to a finished
tap design and order, using the tools above in order. It follows the
Skills over MCP extension (`io.modelcontextprotocol/skills`): the
`initialize` capabilities declare the extension beside `resources`,
`skills/list` and `skills/get` return the entry (its frontmatter and a
manifest of every file with its SHA-256 digest and byte size), and
`resources/read` serves the file at `skill://build-a-tap/SKILL.md`. A
client sees the name and description first and loads the body only
when the task calls for it.

The source is [`skills/build-a-tap/SKILL.md`](skills/build-a-tap/SKILL.md).
After editing it, run `npm run skills` to regenerate
`src/skills-data.ts`; `test/skills.test.ts` fails if the two disagree.

## Worked example

The [versioned playbook](skills/build-a-tap/SKILL.md) includes the
actual upload request, SVG body, order fields, retry rules, browser
fallbacks and human decisions. The HTTP and MCP skill readers get
that same file. Run `npm run skills` after editing it and commit the
generated module with the source.

## Errors

Every tool error returns MCP's standard error content (a text block
reading `code: message`) plus a structured object:
`{code, message, retryable, details}`. The `details` object carries
what an agent needs to act, for example the differing fields on a
conflict. No error ever returns another organization's data, a stack
trace, or a secret.

| Code | Meaning | Retryable | Next action |
|---|---|---|---|
| `unauthorized` | Retired 2026-11-09: no credential exists in this server, and no tool returns this code. | no | Nothing to fix: connect with the endpoint URL alone. |
| `forbidden` | The record is bound to a different flow: artwork already claimed by an order under a different contact email. Records bound to another order otherwise read as `not_found`. | no | Submit the artwork again for the new order, under the order's own contact email. |
| `invalid_input` | An input failed validation: missing, malformed, or out of range. The message names the input. | no | Correct the named input and resend. One case to know: `get_quote` and `create_order` refuse quantities under the 100-disc minimum and state it; do not retry with a smaller quantity. |
| `manual_exception` | The request needs a person, for example a size other than the two built-ins (100 mm round, 100 mm square). | no | Take the human route the message names: Ryan at ryan@tap.giving. |
| `not_found` | The named record does not exist for the reference presented: an unknown status reference, orderRef, or invoiceId. Another order's records read as not_found, never as their data. | no | Check the reference. Do not retry expecting another order's record to appear. |
| `conflict` | The request conflicts with recorded state: an idempotency key reused with a different payload, order inputs that differ from the recap, or an order path that is already paid. `details` names the differing fields where that is the cause. | no | Reconcile against the details. For a genuinely new order, re-run `get_recap` on the real inputs and use a fresh idempotency key. |
| `rate_limited` | Too many calls right now, at this server or at the capture endpoint. | yes | Wait, then retry. On `start_order_intent` the contact is not captured until a call succeeds. |
| `internal` | Something failed on our side; the message says what, and names the human route when one applies. | yes | Retry. If it persists, reach Ryan at ryan@tap.giving with the message. |

The distinction agents most often get wrong: `not_found` is what an unknown or unbound reference returns on every read path; there are no credential errors to confuse it with (the credential codes are retired, above).

This catalog is current as of 2026-11-07, when the live-mode
invoice refusal (`invoice_parity_pending`) was lifted after the
field-for-field parity check passed; that code no longer exists in
the server.

## No keys

There are no keys. No user-facing step in this server requires or
offers a key, login, or account, including placing an order and
reading its status. Connect with the endpoint URL alone. Order
status is read with the order's status reference, a capability
issued at placement and carried in the order's email; only its hash
is stored. Your reference is in your invoice email; if you cannot find it, email hello@tap.giving from the order email and the team re-sends it.

A registry record for this server lives in this repo as
[`server.json`](server.json), in the official MCP Registry format:
the namespace-tied name, a short description, the server version,
and the remote endpoint. The record is published to the official MCP Registry as
`io.github.Tap-Giving/tap-giving-mcp` by `.github/workflows/publish-mcp.yml`,
which runs on any push to main that changes `server.json`.

## Development

```sh
npm install
npm test          # contract tests against the published fact set
npm run typecheck
npx wrangler dev  # local run
```

Deployment secrets are set
with `wrangler secret put` and are never committed.
