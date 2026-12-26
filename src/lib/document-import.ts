import { findDateRange, hasDateRange, removeDateText } from "@/parser/dates";
import { classifySectionTitle } from "@/parser/sections";

export type DocumentImportErrorCode = "password" | "no-text" | "corrupt";

export class DocumentImportError extends Error {
  readonly code: DocumentImportErrorCode;

  constructor(code: DocumentImportErrorCode, message: string) {
    super(message);
    this.name = "DocumentImportError";
    this.code = code;
  }
}

// ---------------------------------------------------------------------------
// Minimal HTML → Markdown converter for mammoth DOCX output
// ---------------------------------------------------------------------------

interface HtmlElement {
  tag: string;
  attrs: Record<string, string>;
  children: HtmlNode[];
}

type HtmlNode = string | HtmlElement;

const VOID_TAGS = new Set(["br", "hr", "img", "meta", "link", "input", "wbr"]);
const SKIP_BODY_TAGS = new Set(["script", "style", "head"]);

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  bull: "•",
  hellip: "…",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  middot: "·",
};

function decodeEntities(text: string): string {
  return text.replace(/&(#x[\da-fA-F]+|#\d+|[a-zA-Z]+);/g, (full, entity: string) => {
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : full;
    }
    if (entity.startsWith("#")) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : full;
    }
    return NAMED_ENTITIES[entity] ?? full;
  });
}

function parseAttributes(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([a-zA-Z_:][\w:.-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const match of raw.matchAll(attrRe)) {
    const key = (match[1] ?? "").toLowerCase();
    const val = match[2] ?? match[3] ?? match[4] ?? "";
    if (key) attrs[key] = decodeEntities(val);
  }
  return attrs;
}

function parseHtml(html: string): HtmlNode[] {
  const root: HtmlElement = { tag: "root", attrs: {}, children: [] };
  const stack: HtmlElement[] = [root];
  const tokenRe = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)([^>]*?)(\/?)\s*>|<!--[\s\S]*?-->/g;
  let lastIndex = 0;

  const pushText = (raw: string) => {
    if (!raw) return;
    const current = stack[stack.length - 1]!;
    if (SKIP_BODY_TAGS.has(current.tag)) return;
    current.children.push(decodeEntities(raw));
  };

  for (const match of html.matchAll(tokenRe)) {
    const index = match.index ?? 0;
    if (index > lastIndex) pushText(html.slice(lastIndex, index));
    lastIndex = index + match[0].length;

    if (match[0].startsWith("<!--")) continue;

    const isClose = match[1] === "/";
    const tag = (match[2] ?? "").toLowerCase();
    const rawAttrs = match[3] ?? "";
    const isSelfClosing = match[4] === "/" || VOID_TAGS.has(tag);

    if (isClose) {
      for (let i = stack.length - 1; i > 0; i--) {
        if (stack[i]!.tag === tag) {
          stack.length = i;
          break;
        }
      }
      continue;
    }

    const element: HtmlElement = { tag, attrs: parseAttributes(rawAttrs), children: [] };
    stack[stack.length - 1]!.children.push(element);
    if (!isSelfClosing) stack.push(element);
  }

  if (lastIndex < html.length) pushText(html.slice(lastIndex));
  return root.children;
}

interface RenderContext {
  listStack: Array<{ ordered: boolean; count: number }>;
  inHeading: boolean;
}

function wrapInline(marker: string, content: string): string {
  const leading = /^\s+/.exec(content)?.[0] ?? "";
  const trailing = /\s+$/.exec(content)?.[0] ?? "";
  const core = content.trim();
  if (!core) return content;
  return `${leading}${marker}${core}${marker}${trailing}`;
}

function renderInlineChildren(nodes: readonly HtmlNode[], ctx: RenderContext): string {
  return nodes.map((node) => renderNode(node, ctx)).join("");
}

function renderTable(element: HtmlElement, ctx: RenderContext): string {
  const rows: HtmlElement[] = [];
  const collectRows = (nodes: readonly HtmlNode[]) => {
    for (const node of nodes) {
      if (typeof node === "string") continue;
      if (node.tag === "tr") rows.push(node);
      else collectRows(node.children);
    }
  };
  collectRows(element.children);

  const output: string[] = [];
  for (const row of rows) {
    const cells = row.children
      .filter((child): child is HtmlElement => typeof child !== "string" && (child.tag === "td" || child.tag === "th"))
      .map((cell) => renderInlineChildren(cell.children, ctx).trim())
      .filter(Boolean);
    if (!cells.length) continue;

    // A multi-line cell usually means a 2-column layout table: keep columns sequential instead of gluing them with "|".
    if (cells.some((cell) => cell.includes("\n"))) {
      output.push(cells.join("\n\n"));
    } else {
      output.push(cells.join(" | "));
    }
  }
  return output.length ? `\n\n${output.join("\n")}\n\n` : "";
}

function renderListItem(element: HtmlElement, ctx: RenderContext): string {
  const current = ctx.listStack[ctx.listStack.length - 1];
  const depth = Math.max(0, ctx.listStack.length - 1);
  if (current) current.count += 1;
  const bullet = current?.ordered ? `${current.count}. ` : "- ";
  const indent = "  ".repeat(depth);

  // Separate inline text from nested lists so nested <ul>/<ol> stay on indented lines below.
  const inlineParts: string[] = [];
  const nestedParts: string[] = [];
  for (const child of element.children) {
    if (typeof child !== "string" && (child.tag === "ul" || child.tag === "ol")) {
      const nested = renderNode(child, ctx).trimEnd();
      if (nested) nestedParts.push(nested);
    } else {
      const rendered = renderNode(child, ctx);
      if (rendered) inlineParts.push(rendered);
    }
  }

  const text = inlineParts
    .join("")
    .replace(/\n{2,}/g, "\n")
    .trim();
  const lines: string[] = [];
  if (text) lines.push(`${indent}${bullet}${text}`);
  if (nestedParts.length) lines.push(...nestedParts);
  return lines.length ? `${lines.join("\n")}\n` : "";
}

function renderNode(node: HtmlNode, ctx: RenderContext): string {
  if (typeof node === "string") return node.replace(/[ \t\r\n]+/g, " ");

  const { tag, attrs, children } = node;
  if (SKIP_BODY_TAGS.has(tag) || tag === "img") return "";
  if (tag === "br") return "\n";
  if (tag === "hr") return "\n\n---\n\n";

  if (/^h[1-6]$/.test(tag)) {
    const level = Number.parseInt(tag.slice(1), 10);
    const content = renderInlineChildren(children, { ...ctx, inHeading: true }).trim();
    return content ? `\n\n${"#".repeat(level)} ${content}\n\n` : "";
  }

  if (tag === "p" || tag === "div" || tag === "blockquote") {
    const content = renderInlineChildren(children, ctx).trim();
    return content ? `\n\n${content}\n\n` : "";
  }

  if (tag === "strong" || tag === "b") {
    const content = renderInlineChildren(children, ctx);
    return ctx.inHeading ? content : wrapInline("**", content);
  }

  if (tag === "em" || tag === "i") {
    const content = renderInlineChildren(children, ctx);
    return ctx.inHeading ? content : wrapInline("*", content);
  }

  if (tag === "a") {
    const content = renderInlineChildren(children, ctx).trim();
    const href = (attrs.href ?? "").trim().replace(/\s+/g, "%20");
    if (!href || href.startsWith("#")) return content;
    if (!content) return "";
    return `[${content}](${href})`;
  }

  if (tag === "ul" || tag === "ol") {
    ctx.listStack.push({ ordered: tag === "ol", count: 0 });
    const items = children.map((child) => renderNode(child, ctx)).join("");
    const isTopLevel = ctx.listStack.length === 1;
    ctx.listStack.pop();
    if (!items.trim()) return "";
    return isTopLevel ? `\n\n${items}\n` : `\n${items}`;
  }

  if (tag === "li") return renderListItem(node, ctx);
  if (tag === "table") return renderTable(node, ctx);

  return renderInlineChildren(children, ctx);
}

/** Converts simple semantic HTML (e.g. from Mammoth) into clean Markdown suited for Folio's parser. */
export function htmlToMarkdown(html: string): string {
  const nodes = parseHtml(html);
  const raw = renderInlineChildren(nodes, { listStack: [], inHeading: false });
  return raw
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// ---------------------------------------------------------------------------
// DOCX extraction (Mammoth)
// ---------------------------------------------------------------------------

// Mammoth already ships with JSZip and xmldom. Use those same locked
// dependencies, rather than adding an XML/ZIP package or sending the file away.
const WORD_XML_NS = "http://schemas.openxmlformats.org/wordprocessingml/2006/main";
const OFFICE_REL_NS = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
const PACKAGE_REL_NS = "http://schemas.openxmlformats.org/package/2006/relationships";
const DOCX_SUPPLEMENT_LIMIT = 512 * 1024;

type StreamingZipObject = import("jszip").JSZipObject & {
  internalStream(type: "uint8array"): import("jszip").JSZipStreamHelper<Uint8Array>;
};

/** Cap actual inflated bytes, not only the advertised ZIP size. A large
 * supplementary part must never cause unbounded additional XML extraction. */
function boundedDocxPart(entry: import("jszip").JSZipObject, limit: number): Promise<{ text: string; size: number }> {
  return new Promise((resolve, reject) => {
    const decoder = new TextDecoder();
    const chunks: string[] = [];
    let size = 0;
    const stream = (entry as StreamingZipObject).internalStream("uint8array");
    stream.on("data", data => {
      size += data.byteLength;
      if (size > limit) {
        stream.pause();
        reject(new Error("DOCX supplementary XML exceeds extraction limit"));
        return;
      }
      chunks.push(decoder.decode(data, {stream:true}));
    }).on("error", reject).on("end", () => {
      chunks.push(decoder.decode());
      resolve({text:chunks.join(""),size});
    }).resume();
  });
}

function wordPartParagraphs(doc: Document): string[] {
  const lines: string[] = [];
  for (const paragraph of Array.from(doc.getElementsByTagNameNS(WORD_XML_NS, "p"))) {
    const pieces: string[] = [];
    const fields: {page:boolean; result:boolean}[] = [];
    let hadPageField = false;
    const pageField = /\b(?:PAGE|NUMPAGES|SECTIONPAGES)\b/i;
    function walk(node: Node) {
      if (node.nodeType !== 1) return;
      const el = node as Element;
      const local = el.namespaceURI === WORD_XML_NS ? el.localName : "";
      if (el !== paragraph && local === "p") return; // nested textbox paragraph is visited separately
      if (local === "del" || local === "moveFrom") return;
      if (local === "r" && el.getElementsByTagNameNS(WORD_XML_NS, "vanish").length) return;
      if (local === "fldSimple" && pageField.test(el.getAttributeNS(WORD_XML_NS, "instr") ?? "")) {
        hadPageField = true;
        return;
      }
      if (local === "fldChar") {
        const kind = el.getAttributeNS(WORD_XML_NS, "fldCharType");
        if (kind === "begin") fields.push({page:false,result:false});
        else if (kind === "separate" && fields.length) fields[fields.length-1]!.result=true;
        else if (kind === "end") fields.pop();
        return;
      }
      if (local === "instrText") {
        if (fields.length && pageField.test(el.textContent ?? "")) {
          fields[fields.length-1]!.page=true;
          hadPageField = true;
        }
        return;
      }
      if (fields.some(field=>field.page&&field.result)) return;
      if (local === "t") { pieces.push(el.textContent ?? ""); return; }
      if (local === "tab") { pieces.push(" | "); return; }
      if (local === "br" || local === "cr") { pieces.push("\n"); return; }
      for (const child of Array.from(el.childNodes)) walk(child);
    }
    walk(paragraph);
    for (const raw of pieces.join("").split("\n")) {
      const visible = raw.trim();
      // Cached field digits may be absent; suppress the bare "Page"/"Page of"
      // prefix only when the paragraph actually contained a page field.
      const withoutFieldLabel = hadPageField ? visible.replace(/(?:^|\s+)Page(?:\s+of)?$/i,"").trim() : visible;
      const line = withoutFieldLabel.replace(/\s+Page\s+\d+(?:\s*(?:of|\/)\s*\d+)?\s*$/i,"").trim();
      if (line && !/^(?:page\s*)?\d+(?:\s*(?:of|\/)\s*\d+)?$/i.test(line)) lines.push(line);
    }
  }
  return lines;
}

async function addReferencedWordHeadersAndFooters(buffer: ArrayBuffer, body: string): Promise<string> {
  // Use the existing file-size bound for supplemental scanning. A regular
  // import can still succeed even if unusual supplementary XML is unreadable.
  if (buffer.byteLength > 10 * 1024 * 1024) return body;
  try {
    const [{default:JSZip},{DOMParser}] = await Promise.all([import("jszip"),import("@xmldom/xmldom")]);
    const zip = await JSZip.loadAsync(buffer);
    if (!Object.keys(zip.files).some(name=>/^word\/(?:header|footer)[A-Za-z0-9_-]*\.xml$/.test(name))) return body;
    async function part(name: string, limit: number) {
      const entry = zip.file(name);
      if (!entry || (entry.unsafeOriginalName && entry.unsafeOriginalName !== name)) return null;
      const read = await boundedDocxPart(entry,limit);
      if (/<!DOCTYPE|<!ENTITY/i.test(read.text)) throw new Error("Unsupported supplementary XML declaration");
      const doc = new DOMParser({errorHandler:{warning:()=>{},error:()=>{throw new Error("Invalid XML");},fatalError:()=>{throw new Error("Invalid XML");}}}).parseFromString(read.text,"application/xml");
      return {doc,size:read.size};
    }

    const main = await part("word/document.xml",10*1024*1024);
    const rels = await part("word/_rels/document.xml.rels",256*1024);
    if (!main || !rels) return body;
    const relationships = Array.from(rels.doc.getElementsByTagNameNS(PACKAGE_REL_NS,"Relationship"));
    const header: string[] = [], footer: string[] = [];
    const seen = new Set<string>();
    let remaining = DOCX_SUPPLEMENT_LIMIT;
    for (const kind of ["header","footer"] as const) {
      for (const ref of Array.from(main.doc.getElementsByTagNameNS(WORD_XML_NS,kind+"Reference"))) {
        const id = ref.getAttributeNS(OFFICE_REL_NS,"id");
        const relationship = relationships.find(r=>r.getAttribute("Id")===id &&
          r.getAttribute("Type")===OFFICE_REL_NS+"/"+kind &&
          (r.getAttribute("TargetMode") ?? "").toLowerCase()!=="external");
        const target = relationship?.getAttribute("Target");
        if (!target) continue;
        // Ordinary OPC relative or absolute package paths only. Never follow
        // external links, unreferenced parts, traversal or arbitrary ZIP files.
        const name = target.startsWith("/") ? target.slice(1) : "word/"+target;
        const allowed = new RegExp("^word/"+kind+"[A-Za-z0-9_-]*\\.xml$");
        if (!allowed.test(name) || seen.has(name)) continue;
        seen.add(name);
        const xml = await part(name,remaining);
        if (!xml) continue;
        remaining -= xml.size;
        (kind==="header"?header:footer).push(...wordPartParagraphs(xml.doc));
      }
    }

    const canonical = (line:string) => line.replace(/^#+\s*/,"").replace(/\*\*|__/g,"").replace(/\s+/g," ").trim().toLowerCase();
    const used = new Set(body.split("\n").map(canonical).filter(Boolean));
    function unique(lines:string[]) {
      return lines.filter(line=>{
        const key=canonical(line);
        if (!key || used.has(key)) return false;
        used.add(key);
        return true;
      });
    }
    return [...unique(header),body,...unique(footer)].filter(Boolean).join("\n\n");
  } catch {
    // The original Mammoth body is still usable. Do not turn supplementary
    // headers/footers into a new failure mode for old or oversized Word files.
    return body;
  }
}

/** Extracts structured Markdown text from a `.docx` ArrayBuffer entirely in the browser (or Node tests). */
export async function extractTextFromDocx(buffer: ArrayBuffer): Promise<string> {
  if (buffer.byteLength === 0) return "";
  try {
    const mammothModule = await import("mammoth");
    const mammoth = ("default" in mammothModule ? mammothModule.default : mammothModule) as typeof import("mammoth");
    // Browser builds expect `{ arrayBuffer }`, while Node builds expect `{ buffer }`; passing both covers every runtime.
    const input = (
      typeof Buffer !== "undefined" ? { arrayBuffer: buffer, buffer: Buffer.from(buffer) } : { arrayBuffer: buffer }
    ) as Parameters<typeof mammoth.convertToHtml>[0];

    const { value: html } = await mammoth.convertToHtml(input, {
      styleMap: [
        "p[style-name='Title'] => h1:fresh",
        "p.Title => h1:fresh",
        "p[style-name='Section Header'] => h2:fresh",
        "p[style-name='List Paragraph'] => p:fresh",
      ],
      convertImage: mammoth.images.imgElement(async () => ({ src: "" })),
    });
    return await addReferencedWordHeadersAndFooters(buffer, htmlToMarkdown(html));
  } catch (error) {
    if (error instanceof DocumentImportError) throw error;
    throw new DocumentImportError("corrupt", "Couldn't read DOCX document.");
  }
}

// ---------------------------------------------------------------------------
// PDF extraction (PDF.js)
// ---------------------------------------------------------------------------

interface PositionedItem {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface LinkBox {
  rect: [number, number, number, number];
  url: string;
}

let workerConfigured = false;

async function loadPdfJs() {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (!workerConfigured) {
    if (typeof window === "undefined") {
      await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
    } else {
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url).toString();
    }
    workerConfigured = true;
  }
  return pdfjs;
}

function median(values: number[], fallback: number): number {
  if (!values.length) return fallback;
  const sorted = values.toSorted((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

function linkAtItem(item: PositionedItem, links: readonly LinkBox[]): LinkBox | undefined {
  const cx = item.x + item.width / 2;
  const cy = item.y + item.height * 0.35;
  return links.find(({ rect: [x1, y1, x2, y2] }) => cx >= x1 - 2 && cx <= x2 + 2 && cy >= y1 - 2 && cy <= y2 + 2);
}

interface PdfChunk { x: number; endX: number; text: string }

interface PdfLine {
  chunks: PdfChunk[];
  x: number;
  endX: number;
  firstWordWidth: number;
  y: number;
  height: number;
  text: string;
}

function groupItemsIntoLines(items: readonly PositionedItem[], links: readonly LinkBox[]): PdfLine[] {
  if (!items.length) return [];
  const sorted = items.toSorted((a, b) => b.y - a.y || a.x - b.x);
  const rawLines: Array<{ y: number; items: PositionedItem[] }> = [];

  for (const item of sorted) {
    const lastLine = rawLines[rawLines.length - 1];
    const tolerance = Math.max(2.5, item.height * 0.4);
    if (lastLine && Math.abs(lastLine.y - item.y) <= tolerance) {
      lastLine.items.push(item);
    } else {
      rawLines.push({ y: item.y, items: [item] });
    }
  }

  return rawLines
    .map((line) => {
      line.items.sort((a, b) => a.x - b.x);
      let buffer = "";
      let activeLink: LinkBox | null = null;
      let linkText = "";

      const flushLink = () => {
        if (!activeLink) return;
        const label = linkText.trim();
        if (label) {
          const leading = /^\s+/.exec(linkText)?.[0] ?? "";
          const trailing = /\s+$/.exec(linkText)?.[0] ?? "";
          const alreadyMarkdown = /^\[.*\]\(.*\)$/.test(label);
          const alreadyHasUrl = /https?:\/\/|mailto:/i.test(label);
          buffer += alreadyMarkdown || alreadyHasUrl ? linkText : `${leading}[${label}](${activeLink.url})${trailing}`;
        }
        activeLink = null;
        linkText = "";
      };

      for (let i = 0; i < line.items.length; i++) {
        const curr = line.items[i]!;
        const prev = i > 0 ? line.items[i - 1]! : null;
        const link = linkAtItem(curr, links) ?? null;

        let sep = "";
        if (prev) {
          const fontSize = Math.max(6, Math.min(prev.height, curr.height) || 10);
          const gap = curr.x - (prev.x + prev.width);
          const alreadySpaced = prev.str.endsWith(" ") || curr.str.startsWith(" ");
          if (gap > fontSize * 1.5) sep = "  ";
          else if (gap > fontSize * 0.18 && !alreadySpaced) sep = " ";
        }

        if (link && activeLink && link === activeLink) {
          linkText += sep + curr.str;
        } else {
          flushLink();
          if (link) {
            buffer += sep;
            activeLink = link;
            linkText = curr.str;
          } else {
            buffer += sep + curr.str;
          }
        }
      }
      flushLink();

      const height = median(
        line.items.map((item) => item.height).filter((h) => h > 0),
        10,
      );
      // PDF.js provides the width of each text run, not of each glyph. Estimate
      // the first word from its own run; a conservative discount avoids
      // inventing continuations when proportional fonts make the estimate uncertain.
      const firstItem = line.items.find(item => item.str.trim());
      const firstWord = firstItem?.str.trimStart().match(/^\S+/u)?.[0];
      const shortLowercase = firstWord && /^\p{Ll}/u.test(firstWord) && Array.from(firstWord).length <= 5;
      const firstWordWidth = firstItem && firstWord
        ? firstItem.width * Array.from(firstWord).length / Math.max(1, Array.from(firstItem.str).length) * (shortLowercase ? 1 : 0.85)
        : 0;
      const chunks: PdfChunk[] = [];
      for (const item of line.items) {
        const last = chunks.at(-1);
        if (last && item.x - last.endX <= Math.max(6, item.height) * 1.5) {
          const spaced = last.text.endsWith(" ") || item.str.startsWith(" ");
          last.text += (!spaced && item.x - last.endX > Math.max(6, item.height) * .18 ? " " : "") + item.str;
          last.endX = Math.max(last.endX, item.x + item.width);
        } else {
          chunks.push({ x: item.x, endX: item.x + item.width, text: item.str });
        }
      }
      return { chunks, x: line.items[0]!.x, endX: Math.max(...line.items.map(item => item.x + item.width)), firstWordWidth, y: line.y, height, text: buffer.replace(/[ \t]+$/g, "") };
    })
    .filter((line) => line.text.trim().length > 0);
}

/** A date-only column that aligns with text on the left is metadata, not a reading-order column. */
function isAlignedDateColumn(left: readonly PositionedItem[], right: readonly PositionedItem[]): boolean {
  const dates = groupItemsIntoLines(right, []);
  if (dates.length < 2) return false;
  const titles = groupItemsIntoLines(left, []);
  return dates.every(line => {
    const date = findDateRange(line.text.trim());
    return Boolean(date && date.index === 0 && date.text.length === line.text.trim().length &&
      hasDateRange(line.text) && titles.some(title => Math.abs(title.y - line.y) <= Math.max(3, line.height * .4)));
  });
}

const EXPLICIT_BULLET = /^\s*(?:[-*+•●○◦▪▫■□▸▹►▻‣⁃∙·➢➤➔→✓✔✗☐✅–—]|\d{1,2}[.)])\s+/u;
const SPOKEN_PROFICIENCY = /[-–—:,(]\s*(?:native|fluent|conversational|bilingual|proficient|intermediate|beginner|basic|professional working|full professional|limited working|[ABC][12])\s*\)?[.!]?\s*$/i;

const SKILL_LEVEL = /^\s*(?:native|fluent|expert|advanced|proficient|intermediate|beginner|basic|familiar|working knowledge|\d+\+?\s*(?:years?|yrs?|%|\/))/i;

interface PdfEntryState { section: string | null; entryX: number | null; employerSeen: boolean }
function newPdfEntryState(): PdfEntryState { return { section: null, entryX: null, employerSeen: false }; }

function dateOnly(text: string): boolean {
  const value = text.trim();
  const date = findDateRange(value);
  return Boolean(date && date.index === 0 && date.text.length === value.length);
}

function prepareExperienceLines(lines: readonly PdfLine[], priorSection: string | null): PdfLine[] {
  const output: PdfLine[] = [];
  let experience = priorSection === "experience";
  for (let i = 0; i < lines.length; i++) {
    const curr = lines[i]!;
    const heading = classifySectionTitle(curr.text.trim());
    if (heading?.strength === "strong") experience = heading.kind === "experience";
    const [left, right] = curr.chunks;
    const next = lines[i + 1];
    const following = lines[i + 2];
    // A separated left date is metadata, not the job's visual indent.
    if (experience && curr.chunks.length === 2 && left && right && dateOnly(left.text) &&
        !hasDateRange(right.text) && !curr.text.includes("](")) {
      output.push({ ...curr, x: right.x, text: right.text.trim() + "  " + left.text.trim() });
    // An employer and city on the preceding line form a header only if the
    // adjacent dated title aligns with the employer and an indented bullet follows.
    } else if (experience && curr.chunks.length === 2 && left && right &&
        /^[^,]{2,50},\s*[A-Z]{2}$/.test(right.text.trim()) &&
        !hasDateRange(left.text) && !curr.text.includes("](") && !EXPLICIT_BULLET.test(curr.text) &&
        next && following && hasDateRange(next.text) && !EXPLICIT_BULLET.test(next.text) &&
        Math.abs(next.x - left.x) <= 3 && curr.y - next.y <= curr.height * 1.8 &&
        following.x - next.x >= Math.max(6, following.height * .6)) {
      // Preserve geometry and emit title before company so the text parser sees
      // the same canonical header order as the ordinary title-first layout.
      output.push({ ...next, y: curr.y }, { ...curr, y: next.y, text: left.text.trim() + ", " + right.text.trim() });
      i++;
    } else output.push(curr);
  }
  return output;
}

function linesToParagraphText(input: readonly PdfLine[], state = newPdfEntryState()): string {
  const lines = prepareExperienceLines(input, state.section);
  if (!lines.length) return "";
  const gaps: number[] = [];
  for (let i = 1; i < lines.length; i++) {
    const diff = lines[i - 1]!.y - lines[i]!.y;
    if (diff > 2) gaps.push(diff);
  }
  const normalStep = median(gaps, lines[0]!.height * 1.25);
  const output: string[] = [];
  const rightEdge = Math.max(...lines.map(line => line.endX));
  // PDF text extraction loses drawn list markers. Infer an indented highlight only after
  // a dated entry title and a same-margin employer line, in work-history context.
  let { section, entryX, employerSeen } = state;
  let lastBulletIndex: number | null = null;
  for (let i = 0; i < lines.length; i++) {
    const curr = lines[i]!;
    const text = curr.text.trimStart();
    if (i > 0) {
      const prev = lines[i - 1]!;
      const diff = prev.y - curr.y;
      const fontHeight = Math.max(prev.height, curr.height, 8);
      // Drawn list markers are lost in PDFs. A nearby aligned line is only a
      // probable wrap when its first word would not fit in the remaining column
      // width. Capitalized starts also need a comma or joining word immediately
      // before them. Prefer separate bullets when the evidence is ambiguous.
      const previousTail = prev.text.trimEnd();
      const capitalizedContinuation = /^\p{Lu}/u.test(text);
      const joiningTail = /(?:,|\b(?:and|of|the|with|to|for|in|on|by|or|a|an|from|at))$/i.test(previousTail);
      const shortLowercase = /^\p{Ll}\S{0,4}(?:\s|$)/u.test(text);
      const remaining = Math.max(0, rightEdge - prev.endX);
      // A wrap needs the inter-word space as well as the word. Allow a one
      // point measurement tolerance only for a short lowercase continuation.
      const wordWouldNotFit = shortLowercase
        ? curr.firstWordWidth + curr.height * .33 > remaining - 1
        : curr.firstWordWidth > remaining + 1;
      if (lastBulletIndex !== null && !EXPLICIT_BULLET.test(text) &&
          !classifySectionTitle(text) && !hasDateRange(text) &&
          Math.abs(curr.x - prev.x) <= 3 && diff <= Math.max(normalStep * 1.25, fontHeight * 1.6) &&
          wordWouldNotFit && (!capitalizedContinuation || joiningTail) && !/[.!?;:]$/.test(previousTail)) {
        output[lastBulletIndex] += " " + text;
        continue;
      }
      if (diff > Math.max(normalStep * 1.35, fontHeight * 1.7)) output.push("");
    }
    lastBulletIndex = null;
    const heading = classifySectionTitle(text);
    if (heading?.strength === "strong" && text.split(/\s+/).length <= 4) {
      section = heading.kind;
      entryX = null;
      employerSeen = false;
      // Strong section labels need a boundary even when compact PDF typography loses blank lines.
      if (output.length && output.at(-1) !== "") output.push("");
      output.push(text);
      continue;
    }
    if (/^languages$/i.test(text.trim()) && lines[i + 1] && SPOKEN_PROFICIENCY.test(lines[i + 1]!.text)) {
      output.push("## Spoken languages");
      section = "languages";
      entryX = null;
      continue;
    }
    if ((section === null || section === "experience") && hasDateRange(text) && !EXPLICIT_BULLET.test(text)) {
      entryX = curr.x;
      const date = findDateRange(text);
      const title = date ? removeDateText(text, date).trim() : text;
      // An inline title/employer pair already supplies the employer; no second header line is required.
      // A date on a line of its own, straight above an indented line, closes a header whose employer came before it.
      const next = lines[i + 1];
      const indent = next ? next.x - curr.x : 0;
      employerSeen = /^[^,]+,\s*[^,]+$/.test(title) ||
        (i > 0 && dateOnly(text) && Math.abs(lines[i - 1]!.x - curr.x) <= 3 && indent >= Math.max(6, curr.height * .6) && indent <= 60);
    } else if (entryX !== null && EXPLICIT_BULLET.test(text)) {
      lastBulletIndex = output.length;
    } else if (entryX !== null) {
      const offset = curr.x - entryX;
      if (!employerSeen && Math.abs(offset) <= 3) employerSeen = true;
      else if (employerSeen && offset >= Math.max(6, curr.height * .6) && offset <= 60) {
        lastBulletIndex = output.length;
        output.push("- " + text);
        continue;
      } else if (Math.abs(offset) <= 3 && employerSeen && !/[.!?]$/.test(text)) {
        entryX = null;
      }
    }
    // A genuine three-column skills grid has another row at the same
    // column positions. Split cells, not ordinary internal word spaces.
    // Two columns are a grid only if neither cell reads as a label, a list or a level.
    const alignedGrid = section === "skills" && (curr.chunks.length >= 3 ||
      (curr.chunks.length === 2 && !/[:,;|]/.test(text) && !SKILL_LEVEL.test(curr.chunks[1]!.text))) &&
      !curr.text.includes("](") && [lines[i - 1], lines[i + 1]].some(other =>
        other && other.chunks.length === curr.chunks.length &&
        other.chunks.every((chunk, index) => Math.abs(chunk.x - curr.chunks[index]!.x) <= 3));
    output.push(alignedGrid ? curr.chunks.map(chunk => chunk.text.trim()).join(", ") : text);
  }
  Object.assign(state, { section, entryX, employerSeen });
  return output.join("\n");
}

interface PageColumns {
  header: PositionedItem[];
  left: PositionedItem[];
  right: PositionedItem[];
  /** The empty band between the columns. */
  gutter: { left: number; right: number };
}

interface TextSegment { x: number; endX: number; y: number; items: PositionedItem[] }

/** Narrowest empty band that can separate two columns; wider than any word space at résumé text sizes. */
const MIN_GUTTER = 6;

/** Joins the runs of one line that are only a word space apart, so a line cut into words still counts as one line.
 * Nothing is joined across `columnStart`, the left edge of a known right-hand column. */
function textSegments(items: readonly PositionedItem[], columnStart = Infinity): TextSegment[] {
  const rows: Array<{ y: number; items: PositionedItem[] }> = [];
  for (const item of items.toSorted((a, b) => b.y - a.y || a.x - b.x)) {
    const row = rows.at(-1);
    if (row && Math.abs(row.y - item.y) <= Math.max(2.5, item.height * 0.4)) row.items.push(item);
    else rows.push({ y: item.y, items: [item] });
  }
  return rows.flatMap(row => {
    const segments: TextSegment[] = [];
    for (const item of row.items.toSorted((a, b) => a.x - b.x)) {
      const last = segments.at(-1);
      const startsColumn = item.x >= columnStart - 1 && last !== undefined && last.x < columnStart - 1;
      if (last && !startsColumn && item.x - last.endX <= item.height * 0.5) {
        last.items.push(item);
        last.endX = Math.max(last.endX, item.x + item.width);
      } else segments.push({ x: item.x, endX: item.x + item.width, y: row.y, items: [item] });
    }
    return segments;
  });
}

function isSectionLine(line: PdfLine): boolean {
  const text = line.text.trim();
  return text.split(/\s+/).length <= 4 && classifySectionTitle(text) !== null;
}

function hasExperienceHeading(lines: readonly PdfLine[]): boolean {
  return lines.some(line => isSectionLine(line) && classifySectionTitle(line.text.trim())?.kind === "experience");
}

/** Everything above the lowest line that crosses the band is a full-width header; the rest must fall on one side. */
function splitAtGutter(segments: readonly TextSegment[], gutterLeft: number, gutterRight: number): PageColumns {
  const onLeft = (segment: TextSegment) => segment.endX <= gutterLeft;
  const onRight = (segment: TextSegment) => segment.x >= gutterRight;
  const lowestCrossingY = Math.min(...segments.filter(segment => !onLeft(segment) && !onRight(segment)).map(segment => segment.y));
  const body = segments.filter(segment => segment.y < lowestCrossingY - 2);
  const left = body.filter(onLeft);
  const right = body.filter(onRight);
  return {
    header: segments.filter(segment => segment.y >= lowestCrossingY - 2).flatMap(segment => segment.items),
    left: left.flatMap(segment => segment.items),
    right: right.flatMap(segment => segment.items),
    gutter: { left: Math.max(...left.map(segment => segment.endX)), right: Math.min(...right.map(segment => segment.x)) },
  };
}

/**
 * Dates cut off from the titles they belong to: they share a line with text on the left and do not start at the
 * right column's own margin. A main column whose date line merely sits level with a sidebar line is not cut off.
 */
function countOrphanDates(left: readonly PdfLine[], right: readonly PdfLine[]): number {
  return right.filter(line => {
    if (!dateOnly(line.chunks[0]!.text) || !hasDateRange(line.chunks[0]!.text)) return false;
    if (!left.some(title => Math.abs(title.y - line.y) <= Math.max(3, line.height * 0.4))) return false;
    const sameMargin = right.filter(other => Math.abs(other.x - line.x) <= 3 && !dateOnly(other.text));
    return !sameMargin.some(isSectionLine) && sameMargin.length < right.length / 2;
  }).length;
}

/** Text without a heading that begins below the other side's first heading is part of that section: dates, places, list cells. */
function startsInsideSection(lines: readonly PdfLine[], other: readonly PdfLine[]): boolean {
  const heading = other.find(isSectionLine);
  return !!heading && !lines.some(isSectionLine) && lines[0]!.y < heading.y - heading.height;
}

/** A short block at the foot of a one-column résumé (skills, references), rather than the layout of the page. */
function isBlockWithinSection(header: readonly PdfLine[], left: readonly PdfLine[], right: readonly PdfLine[]): boolean {
  return hasExperienceHeading(header) || ![...left, ...right].some(isSectionLine);
}

/**
 * Detects a clear two-column page layout (optionally below a full-width header) while leaving
 * single-column resumes with right-aligned dates intact.
 */
function splitTwoColumnItems(items: readonly PositionedItem[]): PageColumns | null {
  if (items.length < 10) return null;
  const minX = Math.min(...items.map((item) => item.x));
  const maxX = Math.max(...items.map((item) => item.x + item.width));
  const span = maxX - minX;
  if (span < 200) return null;

  const segments = textSegments(items);
  let best: { columns: PageColumns; cost: number } | null = null;

  // Every column gap starts where some piece of text ends. Two section headings above each other also mark a
  // column's left edge, which finds columns that all but touch.
  const headings = items.filter(item => item.str.trim().split(/\s+/).length <= 4 && classifySectionTitle(item.str.trim()));
  const candidates = [
    ...[...new Set(segments.map(segment => Math.ceil(segment.endX)))]
      .map(edge => splitAtGutter(segments, edge, edge + MIN_GUTTER)),
    ...[...new Set(headings.map(item => item.x))]
      .filter(x => headings.filter(item => Math.abs(item.x - x) <= 1).length > 1 && headings.some(item => item.x < x - 100))
      .map(x => splitAtGutter(textSegments(items, x), x - 2, x - 1)),
  ];
  for (const columns of candidates) {
    const { left, right, gutter } = columns;
    if (left.length < 4 || right.length < 4) continue;
    if (gutter.right < minX + span * 0.20 || gutter.left > minX + span * 0.82) continue;

    const leftLines = groupItemsIntoLines(left, []);
    const rightLines = groupItemsIntoLines(right, []);
    if (leftLines.length < 4 || rightLines.length < 4) continue;
    const characters = (column: readonly PositionedItem[]) => column.reduce((sum, item) => sum + item.str.trim().length, 0);
    if (characters(left) < 30 || characters(right) < (rightLines.some(isSectionLine) ? 30 : 50)) continue;

    const overlap = Math.min(leftLines[0]!.y, rightLines[0]!.y) - Math.max(leftLines.at(-1)!.y, rightLines.at(-1)!.y);
    const shorterHeight = Math.max(1, Math.min(leftLines[0]!.y - leftLines.at(-1)!.y, rightLines[0]!.y - rightLines.at(-1)!.y));
    if (overlap / shorterHeight < 0.4 || isAlignedDateColumn(left, right) || isAlignedDateColumn(right, left)) continue;

    const headerLines = groupItemsIntoLines(columns.header, []);
    const orphanDates = countOrphanDates(leftLines, rightLines);
    if (isBlockWithinSection(headerLines, leftLines, rightLines)) {
      // Dates and places at the right margin belong to the entries on their left.
      const details = rightLines.filter(line => /,\s*[A-Z]{2}$/.test(line.text.trim()) || findDateRange(line.text)).length;
      if (orphanDates > 0 || details >= rightLines.length / 2) continue;
    }

    if (startsInsideSection(leftLines, rightLines) || startsInsideSection(rightLines, leftLines)) continue;

    // The real gap leaves the least text above the columns and keeps each date with its title. An overlong
    // sidebar line that crosses a wrongly placed gap would otherwise pull both columns into the header.
    const cost = headerLines.length + orphanDates * 3;
    if (!best || cost < best.cost) best = { columns, cost };
  }

  return best?.columns ?? null;
}

/** Drop only a matching page-number line in the physical footer; a single-page PDF requires an explicit page label and total.
 * Numeric dates, body text and ambiguous bare numbers are intentionally retained. */
function withoutPageFooter(items: PositionedItem[], bottom: number, top: number, page: number, total: number): PositionedItem[] {
  const footer = items.filter(item => item.y <= bottom + Math.min(72, (top - bottom) * 0.1));
  const numbers = groupItemsIntoLines(footer, []).filter(line => {
    const text = line.text.trim();
    return new RegExp(`^page\\s+${page}${total > 1 ? "(?:\\s+(?:of|/)\\s*" + total + ")?" : "\\s+(?:of|/)\\s*" + total}$`, "i").test(text)
      || (total > 1 && new RegExp(`^${page}\\s*/\\s*${total}$`).test(text));
  });
  return items.filter(item => !numbers.some(line => Math.abs(item.y - line.y) <= Math.max(2.5, item.height * 0.4)));
}

/** Preserve the first-page identity, but drop short repeated running
 * headers/footers only at matching physical positions on at least two pages.
 * Body lines, dates, section labels and explicit list items remain untouched. */
function removeRunningResumeHeaders(pages: readonly { items: PositionedItem[]; top: number; bottom: number }[]): void {
  if (pages.length < 2) return;
  const candidates = pages.map(page => {
    const margin = Math.min(72, (page.top - page.bottom) * .1);
    return groupItemsIntoLines(page.items.filter(item => item.y >= page.top - margin || item.y <= page.bottom + margin), [])
      .filter(line => {
        const text = line.text.trim();
        const top = line.y >= page.top - margin;
        const pagination = /\b(?:resume|résumé|curriculum vitae|cv|page|confidential)\b/i.test(text);
        // A bare name, contact block, or short title is not sufficient evidence
        // of pagination at the top. Preserve the existing whole-contact-block rule.
        return text.length <= 80 && (!top || pagination) &&
          !classifySectionTitle(text) && !hasDateRange(text) && !EXPLICIT_BULLET.test(text);
      })
      .map(line => ({ line, edge: line.y >= page.top - margin ? "top" : "bottom",
        distance: line.y >= page.top - margin ? page.top - line.y : line.y - page.bottom }));
  });
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i]!;
    const repeated = candidates[i]!.filter(candidate =>
      // The first page's top header may contain identity/contact.
      !(i === 0 && candidate.edge === "top") &&
      candidates.some((otherPage, index) => index !== i && otherPage.some(other =>
        other.edge === candidate.edge && Math.abs(other.distance - candidate.distance) <= 3 &&
        Math.abs(other.line.x - candidate.line.x) <= 3 &&
        other.line.text.trim() === candidate.line.text.trim())));
    page.items = page.items.filter(item => !repeated.some(({ line }) =>
      Math.abs(item.y - line.y) <= Math.max(2.5, item.height * .4)));
  }
}

/** A large name broken over several lines in a narrow column is still one name. */
function joinWrappedName(lead: readonly PdfLine[]): PdfLine[] {
  const end = lead.findIndex(line => Math.abs(line.height - lead[0]!.height) > 0.5);
  const rest = lead.slice(end);
  if (end < 2 || rest.some(line => line.height * 1.25 > lead[0]!.height)) return [...lead];
  const text = lead.slice(0, end).map(line => line.text.trim()).join(" ").replace(/(\p{L}-) (?=\p{L})/gu, "$1");
  return text.split(/\s+/).length > 5 ? [...lead] : [{ ...lead[0]!, text }, ...rest];
}

/** Reads a header that sets the name on one side and the contact lines on the other one side at a time, name first. */
function headerBlocks(items: readonly PositionedItem[], links: readonly LinkBox[]): PdfLine[][] {
  const segments = textSegments(items);
  let best: { sides: PositionedItem[][]; below: PositionedItem[]; count: number } | null = null;
  for (const edge of new Set(segments.map(segment => Math.ceil(segment.endX)))) {
    const crossing = segments.filter(segment => segment.endX > edge && segment.x < edge + MIN_GUTTER * 3);
    const highest = Math.max(...crossing.map(segment => segment.y));
    const above = segments.filter(segment => segment.y > highest + 2);
    const sides = [above.filter(segment => segment.endX <= edge), above.filter(segment => segment.endX > edge)];
    if (sides.some(side => new Set(side.map(segment => segment.y)).size < 2) || above.length <= (best?.count ?? 0)) continue;
    best = {
      sides: sides.map(side => side.flatMap(segment => segment.items)),
      below: segments.filter(segment => segment.y <= highest + 2).flatMap(segment => segment.items),
      count: above.length,
    };
  }
  if (!best) return [groupItemsIntoLines(items, links)];
  const tallest = (side: readonly PositionedItem[]) => Math.max(...side.map(item => item.height));
  const [left, right] = best.sides as [PositionedItem[], PositionedItem[]];
  const ordered = tallest(right) > tallest(left) ? [right, left] : [left, right];
  return [...ordered, best.below].map(part => groupItemsIntoLines(part, links));
}

/** Lines above the first section heading, and the sections themselves. */
function splitAtFirstSection(lines: readonly PdfLine[]): { lead: PdfLine[]; sections: PdfLine[] } {
  const index = lines.findIndex(isSectionLine);
  return index < 0 ? { lead: [...lines], sections: [] } : { lead: lines.slice(0, index), sections: lines.slice(index) };
}

function mainColumnIsLeft(left: readonly PdfLine[], right: readonly PdfLine[]): boolean {
  const leftHasJobs = hasExperienceHeading(left);
  if (leftHasJobs !== hasExperienceHeading(right)) return leftHasJobs;
  const count = (lines: readonly PdfLine[]) => lines.filter(line => hasDateRange(line.text)).length;
  if (count(left) !== count(right)) return count(left) > count(right);
  const length = (lines: readonly PdfLine[]) => lines.reduce((sum, line) => sum + line.text.length, 0);
  return length(left) > length(right);
}

/**
 * Puts the pages in reading order. On a two-column résumé each column is read on its own, over all pages, so that
 * a job continued on page two follows its first half and no sidebar line lands inside it.
 */
function readPages(pages: readonly { items: PositionedItem[]; links: LinkBox[] }[]): string[] {
  const intro: string[] = [];
  const main: string[] = [];
  const side: string[] = [];
  const mainState = newPdfEntryState();
  const sideState = newPdfEntryState();
  let layout: { gutter: PageColumns["gutter"]; mainIsLeft: boolean; sideFirst: boolean; introLines: Set<string> } | null = null;

  for (const { items, links } of pages) {
    const lines = (part: readonly PositionedItem[]) => groupItemsIntoLines(part, links);

    if (layout) {
      const { gutter, mainIsLeft, introLines } = layout;
      let columns: PageColumns | null = splitAtGutter(textSegments(items, gutter.right), gutter.left + 1, gutter.right - 1);
      // Later pages keep page one's columns, however few lines are left in one of them. A line across the gap
      // below a running header means that this page has a layout of its own.
      if (lines(columns.header).some(line => !introLines.has(line.text.trim()))) {
        columns = splitTwoColumnItems(items);
        if (columns && isBlockWithinSection(lines(columns.header), lines(columns.left), lines(columns.right))) {
          for (const part of [columns.header, columns.left, columns.right]) main.push(linesToParagraphText(lines(part), mainState));
          continue;
        }
      }
      if (columns) {
        // A name repeated at the top of a later page is pagination, not part of the job it interrupts.
        const withoutRepeats = (part: PdfLine[]) => {
          const start = part.findIndex(line => !introLines.has(line.text.trim()));
          return start < 0 ? [] : part.slice(start);
        };
        main.push(linesToParagraphText(withoutRepeats(lines(columns.header)), mainState));
        main.push(linesToParagraphText(withoutRepeats(lines(mainIsLeft ? columns.left : columns.right)), mainState));
        side.push(linesToParagraphText(withoutRepeats(lines(mainIsLeft ? columns.right : columns.left)), sideState));
        continue;
      }
      main.push(linesToParagraphText(lines(items), mainState));
      continue;
    }

    const columns = splitTwoColumnItems(items);
    if (!columns) {
      main.push(linesToParagraphText(lines(items), mainState));
      continue;
    }

    const header = lines(columns.header);
    const left = lines(columns.left);
    const right = lines(columns.right);
    if (isBlockWithinSection(header, left, right)) {
      main.push([header, left, right].map(part => linesToParagraphText(part)).filter(Boolean).join("\n\n"));
      Object.assign(mainState, newPdfEntryState());
      continue;
    }

    const mainIsLeft = mainColumnIsLeft(left, right);
    const mainColumn = splitAtFirstSection(mainIsLeft ? left : right);
    const sideColumn = splitAtFirstSection(mainIsLeft ? right : left);
    // A main column without any heading is body text, not an introduction.
    if (!mainColumn.sections.length) mainColumn.sections = mainColumn.lead.splice(0);
    const tallest = (part: readonly PdfLine[]) => Math.max(0, ...part.map(line => line.height));
    const nameInMain = !header.length && tallest(mainColumn.lead) > tallest(sideColumn.lead);
    // The lines just below the lowest crossing line can still belong to a header with a name side and a contact side.
    const firstSectionY = Math.max(mainColumn.sections[0]!.y, sideColumn.sections[0]?.y ?? -Infinity);
    const wholeHeader = headerBlocks(items.filter(item => item.y > firstSectionY + 2), links);
    const opening = nameInMain
      ? [joinWrappedName(mainColumn.lead), sideColumn.lead]
      : !header.length
        ? [joinWrappedName(sideColumn.lead), mainColumn.lead]
        : wholeHeader.length > 1 && !wholeHeader.at(-1)!.length && [mainColumn, sideColumn].every(column => column.lead.every(line => line.y > firstSectionY + 2))
          ? wholeHeader
          : [...headerBlocks(columns.header, links), sideColumn.lead, mainColumn.lead];
    // Text before this page keeps its place; otherwise the opening goes above both columns.
    const target = main.length ? main : intro;
    for (const part of opening) target.push(linesToParagraphText(part));
    main.push(linesToParagraphText(mainColumn.sections, mainState));
    side.push(linesToParagraphText(sideColumn.sections, sideState));
    layout = {
      gutter: columns.gutter,
      mainIsLeft,
      sideFirst: target === intro && !mainIsLeft && !nameInMain && isSectionLine(mainColumn.sections[0]!),
      introLines: new Set(opening.flat().map(line => line.text.trim())),
    };
  }

  return [...intro, ...(layout?.sideFirst ? [...side, ...main] : [...main, ...side])].filter(Boolean);
}

/** A repeated compact contact header is pagination, not a new job.
 * Keep page one's header; remove subsequent exact copies only at the start of a page.
 * Never guess based on a name alone, or remove similarly worded body text. */
function removeRepeatedContactHeaders(pages: readonly string[]): string[] {
  const header = pages[0]?.split("\n\n")[0] ?? "";
  const lines = header.split("\n");
  if (lines.length < 2 || lines.length > 4 || !/[^\s@]+@[^\s@]+\.[^\s@]+/.test(header)) return [...pages];
  return pages.map((page, index) => index > 0 && page.startsWith(header + "\n\n")
    ? page.slice(header.length).trimStart() : page);
}

/** Extracts layout-aware text (preserving lines, section breaks, links and columns) from a `.pdf` ArrayBuffer. */
export async function extractTextFromPdf(buffer: ArrayBuffer): Promise<string> {
  if (buffer.byteLength === 0) throw new DocumentImportError("no-text", "PDF file is empty.");

  const pdfjs = await loadPdfJs();
  let task: ReturnType<typeof pdfjs.getDocument> | null = null;

  try {
    task = pdfjs.getDocument({
      data: new Uint8Array(buffer.slice(0)),
      verbosity: pdfjs.VerbosityLevel.ERRORS,
    });
    const pdf = await task.promise;

    const pages: Array<{ items: PositionedItem[]; links: LinkBox[]; top: number; bottom: number }> = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const [textContent, annotations] = await Promise.all([
        page.getTextContent(),
        page.getAnnotations().catch(() => [] as Array<Record<string, unknown>>),
      ]);

      const links: LinkBox[] = [];
      for (const annot of annotations) {
        if (annot.subtype !== "Link" || typeof annot.url !== "string" || !/^(?:https?:|mailto:)/i.test(annot.url)) continue;
        if (!Array.isArray(annot.rect) || annot.rect.length !== 4) continue;
        const rect = annot.rect.map(Number) as [number, number, number, number];
        if (rect.some((n) => !Number.isFinite(n))) continue;
        links.push({ rect, url: annot.url });
      }

      let items: PositionedItem[] = [];
      for (const rawItem of textContent.items) {
        if (!("str" in rawItem) || !rawItem.str.trim()) continue;
        const transform = rawItem.transform;
        const x = Number(transform[4] ?? 0);
        const y = Number(transform[5] ?? 0);
        const height = Math.abs(Number(rawItem.height || transform[3] || Math.hypot(transform[0] ?? 0, transform[1] ?? 0))) || 10;
        const width = Math.max(0, Number(rawItem.width ?? 0));
        items.push({ str: rawItem.str, x, y, width, height });
      }

      const bottom = page.view[1] ?? 0;
      const top = page.view[3] ?? 792;
      items = withoutPageFooter(items, bottom, top, pageNumber, pdf.numPages);
      pages.push({ items, links, top, bottom });
    }

    removeRunningResumeHeaders(pages);
    const joined = removeRepeatedContactHeaders(readPages(pages)).join("\n\n").replace(/\n{3,}/g, "\n\n").trim();
    if (!joined) {
      throw new DocumentImportError("no-text", "No selectable text found in PDF.");
    }
    return joined;
  } catch (error) {
    if (error instanceof DocumentImportError) throw error;
    if (error instanceof Error && error.name === "PasswordException") {
      throw new DocumentImportError("password", "PDF is password-protected.");
    }
    throw new DocumentImportError("corrupt", "Couldn't read PDF document.");
  } finally {
    await task?.destroy().catch(() => undefined);
  }
}
