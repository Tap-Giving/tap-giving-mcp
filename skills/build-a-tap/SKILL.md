---
name: build-a-tap
description: End-to-end playbook for taking a church, nonprofit, or other organization from first interest to a finished Tap.Giving NFC tap disc design and a placed order, using the NFC Tap Builder tools in order. Covers what to collect, sizes and published pricing, artwork and logo requirements, the proof flow, the ordering path, the human gates the server never crosses, and fallbacks. Use it when someone wants to design, price, or order Tap.Giving tap discs, or asks how to build a tap for their organization.
---

# Build a tap with Tap.Giving

A tap disc is a durable NFC disc a visitor taps with a phone to open the organization's page, with no app needed. This skill walks an organization from "we are interested" to a finished design and, if they want it, a placed order. The server prepares the design proof and the invoice. People approve the design, pay the invoice, and release production.

## Start in this chat

No signup, key, install or browser is needed. Read-only clients can GET discovery, the artwork spec, and examples; sending artwork or ordering needs POST. Ask for the shape, the organization's own logo and a background color. Offer two variations using that logo. Show the person the real design, ask what to change, and iterate. Get permission before uploading. If you cannot show a local preview, ask permission to send the file for a preview first. Never invent a logo or submit an example as their design.

- Connected MCP clients call the named tools directly. For a text-only call, use the same JSON arguments below. The existing base64 option also works.
- With ordinary HTTP, GET https://tap.giving/mcp/http for the live argument schemas. Read-only clients can GET https://tap.giving/mcp/http/get_discovery, https://tap.giving/mcp/http/get_artwork_spec, and https://tap.giving/mcp/http/get_examples, with optional query parameters matching their schemas (get_discovery: intent; get_artwork_spec: shape and chosenExampleRef; get_examples: shape, offset, and count). POST one JSON object to https://tap.giving/mcp/http/TOOL_NAME with Content-Type application/json for every tool; every other tool is POST-only. Read the fields directly. Start with get_discovery, then get_artwork_spec with shape round. Use get_examples for references.
- A client already sending JSON-RPC can POST to https://tap.giving/mcp with `{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"get_discovery","arguments":{}}}`. Read result.structuredContent and check result.isError.
- HTTP failures return error.code, error.message and error.retryable. Correct invalid inputs. Wait before retrying a rate limit. Query parameters are only for the three GET reads above; never send customer data, contact details, or file contents in query parameters.

## Send the design straight from chat

For file access, send the finished file as the request body. Use the actual media type (PNG, SVG, JPEG, WebP, GIF or PDF) and a maximum of 5242880 bytes. For example, with a PNG file and a round disc use

```http
POST https://tap.giving/mcp/http/submit_artwork?shape=round
Content-Type: image/png

<exact PNG bytes>
```

For JSON only, compose a self-contained SVG. Replace the sample diamond with the actual authorized logo paths and adjust the color. Keep all logo paths proportional. Leave out external links, scripts, live text and trim guides. POST this argument shape to https://tap.giving/mcp/http/submit_artwork or use it with the MCP tool.

```json
{"shape":"round","file":{"svg":"<svg xmlns='http://www.w3.org/2000/svg' width='106mm' height='106mm' viewBox='0 0 106 106'><rect width='106' height='106' fill='#193654'/><path fill='#ffffff' d='M53 27 L79 53 L53 79 L27 53 Z'/></svg>"}}
```

Check received and keep artworkRef. The server computes sha256 for these two paths. Show preview.urls.round or preview.urls.square when present, or the MCP preview image. The original is at displayUrl. If preview.kind is unavailable, do not claim to see it. Ask which version to keep. Each edit gets its own artworkRef. Keep links and references private. Anyone with the link can fetch the file for 30 days. A file receipt alone places no order and sends no email.

If you cannot send the file but can POST order details, give the person the file and https://tap.giving/agents#upload-artwork to upload it once. Ask them to paste the returned artworkRef into this chat and resume. Only if you cannot POST at all, provide a square PNG at least 2048 by 2048 pixels with the chosen design and link directly to https://tap.giving/agents#agent-proof-form for proof and contact submission. The team follows up by email. This form does not place an order.

## When to use this skill

- Someone wants tap discs (also called tap tags or tap plates) for a church, nonprofit, restaurant, coffee shop, or local business.
- Someone wants a print-ready NFC artwork proof, a price at a quantity, or help placing a Tap.Giving order.
- Someone is stuck partway through and needs the next step. The prompt `explain_where_i_am` and the explainer resources under `tapgiving://explainer/` give the short version.

Do not use this skill to take payment, approve a design, or start production. No tool on this server does any of those.

## The journey at a glance

The work has two parts. Part 1 is design and collects nothing personal. Part 2 is the order, and it is optional: keeping the finished artwork is a complete outcome.

1. `get_discovery`: orientation and the first choice (shape: round or square).
2. `get_examples` and `get_artwork_spec`: real delivered designs to react to, and the production geometry for the chosen shape.
3. Compose the artwork with your own tools, then `submit_artwork` for the on-disc proof preview.
4. `start_order_intent`: capture the contact email (Part 2 starts here).
5. `get_order_questions`: ask the order questions in the order given.
6. `get_quote`: the binding total at the exact quantity.
7. `get_recap`: show the person the whole order before anything is locked in.
8. `create_order`: the final step, labeled "Email me my invoice and design proof."
9. `get_order_status`: where the order stands afterwards.

No account, key, or login exists at any step.

## What to collect from the organization

Part 1 (design) needs only:

- Shape: round or square.
- The organization's logo, or its website so you can pull the published logo. With no logo, the organization name is enough: the Tap.Giving team can design the disc from the name and email a proof.
- Optionally, the page a tap should open (a URL). It shapes the design and is confirmed again at the recap.
- Which delivered example direction they like, if any (its pick number from `get_examples` or `get_artwork_spec`).

Part 2 (order) collects, in this order, matching `get_order_questions`:

1. Contact email, captured with `start_order_intent`. It must be a real address the organization owns, because the invoice and the final proof go there.
2. Organization name.
3. Shipping address and a phone number for delivery.
4. Quantity, and how many discs will sit on metal surfaces.
5. Shape.
6. Mounting: 3M adhesive backing on every disc; optional free pre-drilled screw holes are added to the adhesive-backed disc.
7. The link destination, as a confirmation of what was set during design.
8. Contact name and contact phone, which ride `create_order`.

If the organization is tax-exempt, have them say so when they order; it is recorded on the order and tax is handled on the invoice.

## Sizing and pricing as published

State prices in Part 2 (the order questions, the quote, and the recap), not while the person is still designing.

Sizes, all at the same per-disc price:

- 4 inch (100 mm), 3 inch, or 2 inch, round or square.
- Standard rectangle, 3.4 by 2.1 inches.

Only the 4 inch (100 mm) round and 4 inch (100 mm) square are orderable through the MCP tools (size 100mm-round or 100mm-square); any other size is arranged by hand at hello@tap.giving, and create_order answers manual_exception for it.

Price per disc by quantity:

| Quantity | Price per disc |
| --- | --- |
| 100 to 199 | $5.00 |
| 200 to 399 | $4.00 |
| 400 to 799 | $3.50 |
| 800 or more | $3.00 |

First orders may be eligible for a conditional 10 percent discount on the discs. For example, 200 discs are $4.00 per disc list and $3.60 per disc on an eligible first order. The quote shows the list total and the conditional first-order total; add-ons are not discounted. Take the exact totals from `get_quote`.

- Minimum order is 100 discs. `get_quote` refuses smaller quantities and states the minimum.
- Free shipping worldwide on every order.
- No extra fees and no subscriptions.
- Always take the exact total from `get_quote` and the recap rather than doing the arithmetic yourself; the quote also prices any metal-surface shielding and states tax handling.

## Artwork and logo requirements

Call `get_artwork_spec` with the chosen shape and treat its answer as the source of truth. The key rules it carries:

- Build on a 106 mm square artboard. The cut is the inner 100 mm shape, with 3 mm of bleed past the cut on every side.
- Keep every important element inside the safe zone (a 45 mm radius from center for round, 47 mm from center to each edge for square).
- Use a flat solid color background carried out to the bleed edge.
- Disc artwork is logo-only. Never add text to the disc art (no slogans, captions, instructions, or a typed-out name). With no logo, hand the organization name to the Tap.Giving team as described below instead of setting it as text.
- The logo sits directly on the disc background, never on a white chip, badge, or panel, and is at least 18 mm at final size, with clear space around it.
- Pull the logo from the organization's website (published logo assets first, then its own social profiles), or take the file the person supplies.
- Compose in sRGB.
- Keep the destination separate from the artwork. Add no QR code or lettering. A wordmark within the organization's own logo is part of the logo.
- Delivered examples may show a tap prompt, caption, QR code, divider, or tap icon from a historical or customer-directed design. For agent-submitted artwork, logo-only governs: use an example only for palette, background, logo placement, logo scale, and general balance. Do not copy its tap prompt, captions, QR code, divider, or icon slots, and do not match its type hierarchy. A wordmark inside the organization's own logo is part of the logo. If the customer explicitly wants tap wording or a QR code, route that as a team design exception instead of adding it to agent-submitted artwork.
- If screws mounting is chosen, keep the two 6 mm hole spots on the left and right of the horizontal midline clear.
- For a separate print-ready PDF, use your own tools (106 mm artboard with bleed, vector preserved, fonts outlined or embedded, one disc per page). This server never builds a PDF. For the proof preview, submit the vector source, SVG preferred.

## Proof flow

1. Show the person real delivered designs with `get_examples` and let them pick a direction.
2. Compose the artwork from the spec and the chosen example.
3. Call `submit_artwork` as above. For existing base64 clients, send file.filename, file.mediaType and file.contentBase64 with top-level sha256 over the exact original bytes. Pass `shape`, `designUrl`, and `chosenExampleRef` when you have them. Keep the returned `artworkRef`: every later step uses it.
4. Look at the on-disc preview it returns and compare it with the chosen example only for palette, background, logo placement, logo scale, general balance, safe zones, and flat solid background. Do not match its layout slots, icon treatment, or type hierarchy, and do not copy a tap prompt, captions, QR code, divider, or icon slots from it; logo-only governs. If it diverges on the allowed comparison points, revise and submit again. Each submission mints a new `artworkRef`; use the one the person selected.
5. Formats this server cannot render here (for example PDF) are accepted but get no preview; submit SVG or PNG to see one.
6. If the person orders, the final design proof is emailed with the invoice. A person approves that proof by email before anything is printed.

## Ordering path

1. `start_order_intent` with the contact email (plus organization name, a rough quantity, and the `artworkRef` when known). It captures a lead only; it creates no invoice and reserves nothing. A repeat call with the same email returns the same intent.
2. `get_order_questions`, then ask its questions in the order given.
3. `get_quote` at the exact quantity (and the metal-surface count when known).
4. `get_recap` with quantity, size, mounting, the full shipping address with phone, the `artworkRef`, the link destination, and `contactEmail`. Show the person everything it returns: the design on the disc, quantity, address, and exact cost. A recap without `contactEmail` is a summary only and cannot be placed.
5. When the person confirms, `create_order` with the same inputs, the `recapRef`, and an `idempotencyKey` you mint once for this order (8 to 128 characters) and reuse on any retry. This is the step labeled "Email me my invoice and design proof."
6. Give the person the status reference from the response and report the actual invoice and delivery state as described below.
7. Later, `get_order_status` with that status reference shows where the order stands.

## Example order arguments for either transport

Use real answers with consent. Replace all placeholders. Keep the selected artworkRef throughout. Send start_order_intent with `{"email":"CONTACT_EMAIL","organizationName":"ORGANIZATION","artworkRef":"ARTWORK_REF"}` only with permission for email follow-up. Call get_order_questions with `{}` and get_quote with e.g. `{"quantity":200,"antiMetalCount":0}`. Use this shape for get_recap.

```json
{
  "contactEmail":"CONTACT_EMAIL","contactName":"CONTACT_NAME","contactPhone":"PHONE",
  "quantity":200,"antiMetalCount":0,"size":"100mm-round","mounting":"adhesive",
  "artworkRef":"ARTWORK_REF","linkDestination":"https://example.org/give",
  "shipTo":{"name":"RECIPIENT","street":"STREET","city":"CITY","state":"STATE",
            "postalCode":"POSTAL_CODE","country":"COUNTRY","phone":"DELIVERY_PHONE"}
}
```

Size is 100mm-round or 100mm-square. Mounting is `adhesive` or `screws`; `screws` adds pre-drilled holes to the adhesive-backed disc, so the adhesive stays on. Show the recap including the design, destination, shipping and exact total. If anything changes get a new recap. Ask explicitly before placing the order. For create_order add organizationName, recapRef and a fresh idempotencyKey to that same object. Save it before sending. On a timeout reuse the exact request and key. Share orderRef and keep statusRef private. Return invoice.hostedInvoiceUrl to the person to pay. If invoice is missing or held, report the returned state and use get_order_status with `{"statusRef":"STATUS_REF"}`. Never create a second order to obtain a link. Only say email was sent when customerEmail.sent confirms it.

## Human gates and limits

These stay with people. Say so plainly whenever it matters to the person.

- The server prepares the design proof and the invoice. It never pays.
- Design approval is human: a person approves the final proof by email before production. No tool records or implies an approval.
- Payment is human: a person pays the hosted invoice when it arrives, by card or ACH bank transfer. The server moves no money.
- Production release is human: no tool releases an order to production.
- Quantities run from 100 to 7000 per order through this server.
- Never promise anything the tools and this skill do not state, such as delivery dates or features, and never promise the conditional first-order discount beyond the eligibility wording above. Quote the tool output instead.

## Troubleshooting and fallback

- Quantity under 100: `get_quote` refuses it and states the minimum. Offer 100.
- A size other than 4 inch round or square: `create_order` returns `manual_exception`. Send the person to hello@tap.giving to arrange it by hand.
- No logo and no design: give the organization name; the Tap.Giving team designs the disc and emails a proof.
- `create_order` refused as a conflict: the order inputs differ from the recap. Run `get_recap` again with the final inputs and use the new `recapRef`.
- A retry after a timeout: call `create_order` again with the same `idempotencyKey` and the same payload. It returns the original order and only re-attempts steps that did not complete. A new key would mean a second order.
- Email refused at `start_order_intent`: reserved or example domains are rejected. Ask for the real address.
- Rate limited: wait and retry later.
- Discs going on metal (if a magnet sticks, it counts): they need the shielding layer, decided before printing. If the count is unsure, say so on the order and the team confirms it before printing.
- Lost status reference: it is in the invoice email; otherwise email hello@tap.giving from the order email and the team re-sends it.
- Changing where a tap goes before the discs arrive: email hello@tap.giving from the order email. After arrival, use the Redirect Dashboard to re-point any disc anytime.
- Physical samples are not offered. Point to `get_examples`, the photos in `get_artwork_spec`, and the emailed proof instead.
- Anything else, or any doubt: hello@tap.giving.
