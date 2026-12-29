import { type CheerioAPI, load } from "cheerio";
import { Parser } from "parse5";
import { adapter, type Htmlparser2TreeAdapterMap } from "parse5-htmlparser2-tree-adapter";

/** Bytes of a page we read. Anything after this is ignored. */
export const MAX_HTML_BYTES = 2_000_000;

// The parser slows down quadratically with nesting and with attributes per tag, so a small page can
// block the server for minutes. Real pages stay far below these; browsers also stop nesting at 512.
const MAX_DEPTH = 512;
const MAX_ELEMENTS = 150_000;
const MAX_ATTRIBUTES = 1_000;
const CHUNK = 8_192;

/** Reads a response as text, up to `maxBytes`. */
export async function readText(response: Response, maxBytes = MAX_HTML_BYTES): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return "";

  const decoder = new TextDecoder();
  let text = "";
  let left = maxBytes;
  while (left > 0) {
    const { done, value } = await reader.read();
    if (done) return text + decoder.decode();
    text += decoder.decode(value.subarray(0, left), { stream: true });
    left -= value.length;
  }
  await reader.cancel().catch(() => {});
  return text;
}

/** Cheerio's `load` for pages we don't control: gives up on HTML built to exhaust the parser. */
export function parseHtml(html: string): CheerioAPI {
  let depth = 0;
  let elements = 0;
  const parser = new Parser<Htmlparser2TreeAdapterMap>({
    treeAdapter: {
      ...adapter,
      onItemPush() {
        depth += 1;
        if (depth > MAX_DEPTH) throw new Error("This page's HTML is nested too deeply to audit.");
      },
      onItemPop() {
        depth -= 1;
      },
      createElement(...args: Parameters<typeof adapter.createElement>) {
        elements += 1;
        if (elements > MAX_ELEMENTS) throw new Error("This page has too many HTML elements to audit.");
        return adapter.createElement(...args);
      },
    },
  });

  for (let start = 0; start === 0 || start < html.length; start += CHUNK) {
    parser.tokenizer.write(html.slice(start, start + CHUNK), start + CHUNK >= html.length);
    const token = parser.tokenizer["currentToken"];
    if (token && "attrs" in token && token.attrs.length > MAX_ATTRIBUTES) {
      throw new Error("This page has a tag with too many attributes to audit.");
    }
  }
  return load(parser.document);
}
