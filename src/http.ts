// A second wire format for the same registry. No separate order or
// artwork lifecycle. Keep the content blocks on MCP and the URLs on HTTP.
import { ToolError, invalidInput, isRecord } from "./errors.ts";
import { MAX_ARTWORK_BYTES } from "./sniff.ts";
import { TOOLS, runTool } from "./tools.ts";
import type { Env } from "./env.ts";

export function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

// Internal records also track dispatch errors and provider identifiers.
// Both public transports expose only the customer-facing receipt.
export function publicResult(name: string, fields: Record<string, unknown>): Record<string, unknown> {
  if (name !== "create_order" && name !== "get_order_status") return fields;
  const { invreqKey, crmExpectation, orderEmail, customerEmail, invoice, invoiceHeld, ...receipt } = fields;
  if (isRecord(orderEmail)) receipt.orderEmail = { sent: orderEmail.sent };
  if (isRecord(customerEmail)) {
    receipt.customerEmail = { sent: customerEmail.sent, proofPending: customerEmail.proofPending };
  }
  if (isRecord(invoiceHeld)) receipt.invoiceHeld = { note: "Your order is placed. Tap.Giving will review the invoice." };
  if (isRecord(invoice)) {
    const { number, invoiceNumber, status, hostedInvoiceUrl, totalCents, finalizedAt } = invoice;
    receipt.invoice = { number, invoiceNumber, status, hostedInvoiceUrl, totalCents, finalizedAt };
  } else receipt.invoice = null;
  return receipt;
}

const formats = new Map([
  ["image/png", "png"], ["image/jpeg", "jpg"], ["image/webp", "webp"],
  ["image/svg+xml", "svg"], ["image/gif", "gif"], ["application/pdf", "pdf"],
]);

// Check streamed bodies too. Content-Length is optional.
async function boundedBytes(request: Request, limit: number): Promise<Uint8Array> {
  const over = () => invalidInput(`Request exceeds ${limit} bytes.`);
  if (Number(request.headers.get("Content-Length")) > limit) throw over();
  if (!request.body) throw invalidInput("A request body is required.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      throw over();
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.length;
  }
  return bytes;
}

async function argumentsFor(request: Request, name: string): Promise<Record<string, unknown>> {
  const mediaType = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase() || "";
  if (mediaType === "application/json") {
    const bytes = await boundedBytes(request, name === "submit_artwork" ? 8 * 1024 * 1024 : 65536);
    let args: unknown;
    try { args = JSON.parse(new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(bytes)); }
    catch { throw invalidInput("Send valid UTF-8 JSON."); }
    if (!isRecord(args)) throw invalidInput("Send one JSON object of tool arguments.");
    return args;
  }
  const ext = formats.get(mediaType);
  if (name !== "submit_artwork" || !ext) throw invalidInput("Use application/json, or a supported artwork Content-Type for submit_artwork.");
  const bytes = await boundedBytes(request, MAX_ARTWORK_BYTES);
  const shape = new URL(request.url).searchParams.get("shape");
  return { file: { filename: `disc.${ext}`, mediaType, bytes }, shape };
}

// The three read-only tools a GET-only client may call over plain
// HTTP. Their optional inputs mirror the tool schemas as query
// parameters; every other tool stays POST-only. POST keeps working
// for these three exactly as before, with the same payload.
const GET_READ_TOOLS = new Set(["get_discovery", "get_artwork_spec", "get_examples"]);

function queryArguments(request: Request, name: string): Record<string, unknown> {
  const params = new URL(request.url).searchParams;
  const allowed: Record<string, string[]> = {
    get_discovery: ["intent"],
    get_artwork_spec: ["shape", "chosenExampleRef"],
    get_examples: ["shape", "offset", "count"],
  };
  const fields = allowed[name] ?? [];
  const args: Record<string, unknown> = {};
  for (const key of new Set(params.keys())) {
    if (!fields.includes(key)) {
      throw invalidInput(
        `Unknown query parameter "${key}" for ${name}. Allowed query parameters: ${fields.join(", ") || "none"}.`,
      );
    }
    const values = params.getAll(key);
    if (values.length > 1) throw invalidInput(`Query parameter "${key}" must appear at most once.`);
    const value = values[0];
    if (key === "offset" || key === "count") {
      if (!/^-?\d+$/.test(value)) throw invalidInput(`Query parameter "${key}" must be a whole number.`);
      const n = Number(value);
      if (!Number.isSafeInteger(n)) throw invalidInput(`Query parameter "${key}" must be a whole number.`);
      if (key === "offset" && n < 0) throw invalidInput(`Query parameter "offset" must be 0 or greater.`);
      if (key === "count" && (n < 1 || n > 9)) throw invalidInput(`Query parameter "count" must be between 1 and 9.`);
      args[key] = n;
    } else if (key === "shape") {
      const shapes = name === "get_examples" ? ["round", "square", "all"] : ["round", "square"];
      if (!shapes.includes(value)) {
        throw invalidInput(`Query parameter "shape" must be ${shapes.map((x) => `"${x}"`).join(", ")}.`);
      }
      args[key] = value;
    } else {
      args[key] = value;
    }
  }
  return args;
}

export async function handleHttp(env: Env, request: Request, name: string,
  rateLimit: (env: Env, request: Request, name: string) => Promise<boolean>): Promise<Response> {
  if (!name && request.method === "GET") {
    return json({
      guide: "https://tap.giving/mcp/build-a-tap.md",
      usage: "GET https://tap.giving/mcp/http/get_discovery, https://tap.giving/mcp/http/get_artwork_spec, or https://tap.giving/mcp/http/get_examples for those read-only tools, with optional query parameters matching their schemas (get_discovery: intent; get_artwork_spec: shape, chosenExampleRef; get_examples: shape, offset, count). POST a JSON object of arguments to https://tap.giving/mcp/http/{name} for every tool; every other tool is POST-only. For submit_artwork you can also POST raw artwork bytes with the matching Content-Type and ?shape=round or ?shape=square.",
      tools: TOOLS.map(({ name, inputSchema }) => ({ name, inputSchema })),
    });
  }
  try {
    if (!TOOLS.some(tool => tool.name === name)) throw new ToolError("not_found", "Unknown tool. GET /mcp/http for the registry.");
    const isGetRead = request.method === "GET" && GET_READ_TOOLS.has(name);
    if (request.method !== "POST" && !isGetRead) return json({ error: invalidInput("POST required.").structured() }, 405);
    if (!(await rateLimit(env, request, name))) throw new ToolError("rate_limited", "Wait and retry.");
    const args = isGetRead ? queryArguments(request, name) : await argumentsFor(request, name);
    const result = await runTool(env, request, name, args);
    return json(publicResult(name, result.structured));
  } catch (e) {
    const err = e instanceof ToolError ? e : new ToolError("internal", "Request failed. For placement retry with the same idempotencyKey.");
    const status = { rate_limited: 429, forbidden: 403, not_found: 404, conflict: 409,
      internal: 503, stripe_unavailable: 503, invalid_input: 400, manual_exception: 422 }[err.code];
    return json({ error: err.structured() }, status);
  }
}
