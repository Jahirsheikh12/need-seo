import { load } from "cheerio";
import { describe, expect, it } from "bun:test";
import { MAX_HTML_BYTES, parseHtml, readText } from "../../lib/seo/parse-html";

const fill = (part: string) => part.repeat(Math.floor(MAX_HTML_BYTES / part.length));

describe("parsing pages we don't control", () => {
  it("reads normal and broken HTML the way cheerio does, wherever the chunks split", () => {
    const body = `<p class="a b">Caf\u00e9 \u{1F600} &amp; <b>bold<i>both</b>x</i><table><td>cell</table><li>one<li>two</p>\r\n`;
    for (const html of ["", "plain", `<!doctype html><title>Hi</title>${body}`, body.repeat(700), ` ${body.repeat(700)}`]) {
      expect(parseHtml(html).html()).toBe(load(html).html());
    }
  });

  it.each([
    ["nested tags", () => fill("<div>"), "nested too deeply"],
    ["nested tags hidden by misplaced closing tags", () => fill("<b><div></b>"), "nested too deeply"],
    ["elements", () => fill("<p>x"), "too many HTML elements"],
    [
      "formatting the parser keeps reopening",
      () => Array.from({ length: 450 }, (_, i) => `<b a=${i}>`).join("") + fill("<p>x</p>"),
      "too many HTML elements",
    ],
    [
      "attributes",
      () => `<p ${Array.from({ length: 200_000 }, (_, i) => `a${i}`).join(" ")}>`,
      "too many attributes",
    ],
  ])("quickly gives up on too many %s", (_name, html, message) => {
    const started = performance.now();
    expect(() => parseHtml(html())).toThrow(message);
    expect(performance.now() - started).toBeLessThan(3_000);
  });

  it("stops reading an endless response, and keeps characters split across chunks", async () => {
    let cancelled = false;
    const endless = new ReadableStream({
      pull: (controller) => controller.enqueue(new Uint8Array(1_000).fill(97)),
      cancel: () => void (cancelled = true),
    });
    expect(await readText(new Response(endless), 4_500)).toHaveLength(4_500);
    expect(cancelled).toBe(true);

    const bytes = new TextEncoder().encode("Caf\u00e9");
    const split = new ReadableStream({
      start(controller) {
        controller.enqueue(bytes.slice(0, 4));
        controller.enqueue(bytes.slice(4));
        controller.close();
      },
    });
    expect(await readText(new Response(split))).toBe("Caf\u00e9");
  });
});
