---
name: build-a-tap
description: End-to-end playbook for taking a church, nonprofit, or other organization from first interest to a finished Tap.Giving NFC tap disc design and a placed order, using the NFC Tap Builder tools in order. Covers what to collect, sizes and published pricing, artwork and logo requirements, the proof flow, the ordering path, the human gates the server never crosses, and fallbacks. Use it when someone wants to design, price, or order Tap.Giving tap discs, or asks how to build a tap for their organization.
---

# Build a tap with Tap.Giving

A tap disc is a durable NFC disc a visitor taps with a phone to open the organization's page, with no app needed. This skill walks an organization from "we are interested" to a finished design and, if they want it, a placed order. The server prepares the design proof and the invoice. People approve the design, pay the invoice, and release production.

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
6. Mounting: adhesive backing, or pre-drilled screw holes plus adhesive.
7. The link destination, as a confirmation of what was set during design.
8. Contact name and contact phone, which ride `create_order`.

If the organization is tax-exempt, have them say so when they order; it is recorded on the order and tax is handled on the invoice.

## Sizing and pricing as published

State prices in Part 2 (the order questions, the quote, and the recap), not while the person is still designing.

Sizes, all at the same per-disc price:

- 4 inch (100 mm), 3 inch, or 2 inch, round or square.
- Standard rectangle, 3.4 by 2.1 inches.

Only the 4 inch (100 mm) round and 4 inch (100 mm) square are orderable through this server's tools (`size` of `100mm-round` or `100mm-square`). Any other size is arranged by hand with the Tap.Giving team at hello@tap.giving; `create_order` answers `manual_exception` for it.

Price per disc by quantity:

| Quantity | Price per disc |
| --- | --- |
| 100 to 199 | $5.00 |
| 200 to 399 | $4.00 |
| 400 to 799 | $3.50 |
| 800 or more | $3.00 |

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
- If a printed QR code is part of the design, it sits on white and is a labeled mock built from the URL the person entered. Production encodes the disc's own Tap.Giving address pointing at the same destination. Never invent a raw destination URL for the artwork.
- If screws mounting is chosen, keep the two 6 mm hole spots on the left and right of the horizontal midline clear.
- The deliverable of Part 1 is a print-ready PDF your own tools produce (106 mm artboard with bleed, vector preserved, fonts outlined or embedded, one disc per page). This server never builds a PDF. For the proof preview, submit the vector source, SVG preferred.

## Proof flow

1. Show the person real delivered designs with `get_examples` and let them pick a direction.
2. Compose the artwork from the spec and the chosen example.
3. Call `submit_artwork` with the file (filename, media type, base64 bytes) and its hex SHA-256. Pass `shape`, `designUrl`, and `chosenExampleRef` when you have them. Keep the returned `artworkRef`: every later step uses it.
4. Look at the on-disc preview it returns and compare it with the chosen example item by item (layout, palette, icon treatment, type hierarchy, safe zones, flat solid background). If it diverges, revise and submit again. Each submission mints a new `artworkRef`; use the latest one.
5. Formats this server cannot render here (for example PDF) are accepted but get no preview; submit SVG or PNG to see one.
6. If the person orders, the final design proof is emailed with the invoice. A person approves that proof by email before anything is printed.

## Ordering path

1. `start_order_intent` with the contact email (plus organization name, a rough quantity, and the `artworkRef` when known). It captures a lead only; it creates no invoice and reserves nothing. A repeat call with the same email returns the same intent.
2. `get_order_questions`, then ask its questions in the order given.
3. `get_quote` at the exact quantity (and the metal-surface count when known).
4. `get_recap` with quantity, size, mounting, the full shipping address with phone, the `artworkRef`, the link destination, and `contactEmail`. Show the person everything it returns: the design on the disc, quantity, address, and exact cost. A recap without `contactEmail` is a summary only and cannot be placed.
5. When the person confirms, `create_order` with the same inputs, the `recapRef`, and an `idempotencyKey` you mint once for this order (8 to 128 characters) and reuse on any retry. This is the step labeled "Email me my invoice and design proof."
6. Give the person the status reference from the response and tell them the invoice and the design proof are on their way to the contact email.
7. Later, `get_order_status` with that status reference shows where the order stands.

## Human gates and limits

These stay with people. Say so plainly whenever it matters to the person.

- The server prepares the design proof and the invoice. It never pays.
- Design approval is human: a person approves the final proof by email before production. No tool records or implies an approval.
- Payment is human: a person pays the hosted invoice when it arrives, by card or ACH bank transfer. The server moves no money.
- Production release is human: no tool releases an order to production.
- Quantities run from 100 to 7000 per order through this server.
- Never promise anything the tools and this skill do not state, such as delivery dates, discounts, or features. Quote the tool output instead.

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
