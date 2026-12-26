import { DocumentImportError, extractTextFromDocx, extractTextFromPdf } from "@/lib/document-import";
import { usePortfolioStore } from "./portfolio-store";

export interface ImportState {
  status: "idle" | "success" | "error";
  message: string | null;
  /** Timestamp so identical consecutive messages still re-trigger UI feedback. */
  at: number;
  /** Keep review feedback associated with the document that received the import. */
  documentId?: string | null;
}

export const INITIAL_IMPORT_STATE: ImportState = { status: "idle", message: null, at: 0 };

const MAX_TEXT_BYTES = 512 * 1024;
const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
const TEXT_EXTENSIONS = /\.(json|jsonc|json5|md|markdown|mdx|txt|text)$/i;
const DOCX_EXTENSION = /\.docx$/i;
const PDF_EXTENSION = /\.pdf$/i;
const IMAGE_EXTENSION = /\.(png|jpe?g|heic|heif|webp|gif|bmp|tiff?)$/i;
const LEGACY_DOC_EXTENSION = /\.doc$/i;
const PAGES_EXTENSION = /\.pages$/i;
const ODT_EXTENSION = /\.odt$/i;
const RTF_EXTENSION = /\.rtf$/i;
const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const PDF_MIME = "application/pdf";

export const ACCEPTED_FILE_TYPES = `.json,.jsonc,.md,.markdown,.mdx,.txt,.pdf,.docx,text/plain,text/markdown,application/json,${PDF_MIME},${DOCX_MIME}`;

type ImportKind = "text" | "docx" | "pdf";

function detectImportKind(file: File): ImportKind | null {
  // A recognized unsupported format must not enter the text reader merely
  // because a browser or drag source supplies text/plain or text/rtf.
  if (IMAGE_EXTENSION.test(file.name) || file.type.startsWith("image/") ||
      LEGACY_DOC_EXTENSION.test(file.name) || file.type === "application/msword" ||
      PAGES_EXTENSION.test(file.name) || file.type === "application/vnd.apple.pages" ||
      ODT_EXTENSION.test(file.name) || file.type === "application/vnd.oasis.opendocument.text" ||
      RTF_EXTENSION.test(file.name) || /^(?:application|text)\/rtf$/i.test(file.type)) return null;
  if (PDF_EXTENSION.test(file.name) || file.type === PDF_MIME) return "pdf";
  if (DOCX_EXTENSION.test(file.name) || file.type === DOCX_MIME) return "docx";
  if (TEXT_EXTENSIONS.test(file.name) || file.type.startsWith("text/") || file.type === "application/json") return "text";
  return null;
}

function imageFileMessage(name: string): string {
  return `“${name}” is a photo or image, not a readable résumé. Copy the text and paste it here, or upload a .pdf or .docx with selectable text.`;
}
function richTextMessage(name: string): string {
  return `“${name}” is a rich text (.rtf) file. Open it in Word and save it as .docx, or paste the text here.`;
}
export function unsupportedFileMessage(file: Pick<File, "name" | "type">): string {
  if (IMAGE_EXTENSION.test(file.name) || file.type.startsWith("image/")) return imageFileMessage(file.name);
  if (LEGACY_DOC_EXTENSION.test(file.name) || file.type === "application/msword") {
    return `“${file.name}” uses the older .doc format. Open it in Word or Google Docs, save it as .docx or .pdf, or copy and paste the text here.`;
  }
  if (PAGES_EXTENSION.test(file.name) || file.type === "application/vnd.apple.pages") {
    return `“${file.name}” is an Apple Pages file. In Pages, choose File → Export To → Word (.docx) or PDF (.pdf), or copy and paste the text here.`;
  }
  if (ODT_EXTENSION.test(file.name) || file.type === "application/vnd.oasis.opendocument.text") {
    return `“${file.name}” is an OpenDocument (.odt) file. Open it in Word or LibreOffice and save it as .docx, or paste the text here.`;
  }
  if (RTF_EXTENSION.test(file.name) || /^(?:application|text)\/rtf$/i.test(file.type)) return richTextMessage(file.name);
  return `“${file.name}” isn't a supported format. Upload a .docx, .pdf, .txt, .md or .json file, or paste the résumé text here.`;
}

function hasImageSignature(bytes: Uint8Array): boolean {
  const starts = (...magic: number[]) => magic.every((n, i) => bytes[i] === n);
  return starts(0xff, 0xd8, 0xff) || starts(0x89, 0x50, 0x4e, 0x47) ||
    starts(0x47, 0x49, 0x46, 0x38) || starts(0x42, 0x4d) ||
    starts(0x49, 0x49, 0x2a, 0) || starts(0x4d, 0x4d, 0, 0x2a) ||
    starts(0x52, 0x49, 0x46, 0x46) && bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50;
}

/** Notepad's ANSI files and BOM-marked UTF-16 are still plain text. */
function decodeText(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

function formatLimit(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${Math.round(bytes / (1024 * 1024))} MB` : `${Math.round(bytes / 1024)} KB`;
}

/** The editor's import: a file that fills an empty résumé also brings a phone visitor to their website. */
export async function importIntoEditor(previous: ImportState, file: File): Promise<ImportState> {
  const wasEmpty = !usePortfolioStore.getState().source.trim();
  const next = await importResumeFile(previous, file);
  if (wasEmpty && next.status === "success") usePortfolioStore.getState().setMobilePane("preview");
  return next;
}

/** A name or an email on its own is someone writing their résumé piece by piece, not bringing a finished one. */
function looksLikeWholeResume(text: string): boolean {
  return text.trim().length >= 200 || text.split("\n").filter((line) => line.trim()).length >= 3;
}

/** Pasting a résumé into an empty one brings a phone visitor to their website too. Typing never comes through here. */
export function showPastedResume(before: string, after: string): boolean {
  if (before.trim() || !looksLikeWholeResume(after)) return false;
  usePortfolioStore.getState().setMobilePane("preview");
  return true;
}

/**
 * React 19 action for `useActionState`: reads a dropped / picked file (including `.pdf` and `.docx`)
 * and swaps the extracted source into the editor.
 * Returning state (instead of throwing) lets the editor render success and error feedback declaratively.
 */
export async function importResumeFile(_previous: ImportState, file: File): Promise<ImportState> {
  const errorState = (message: string): ImportState => ({status:"error", message, at:Date.now()});
  const emptyMessage = `“${file.name}” is empty. Open the original and paste its résumé text here.`;
  if (file.size === 0) return errorState(emptyMessage);
  const kind = detectImportKind(file);
  if (!kind) {
    return {
      status: "error",
      message: unsupportedFileMessage(file),
      at: Date.now(),
    };
  }

  const maxBytes = kind === "text" ? MAX_TEXT_BYTES : MAX_DOCUMENT_BYTES;
  if (file.size > maxBytes) {
    return {
      status: "error",
      message: `“${file.name}” exceeds the ${formatLimit(maxBytes)} limit. Save a smaller text-based file, or paste the résumé text here.`,
      at: Date.now(),
    };
  }

  try {
    // The extension and browser MIME are not proof of content. Recognize
    // renamed photographs from a bounded signature read before decoding.
    if (kind !== "text" && hasImageSignature(new Uint8Array(await file.slice(0,16).arrayBuffer()))) return errorState(imageFileMessage(file.name));
    let text: string;
    if (kind === "docx") {
      text = await extractTextFromDocx(await file.arrayBuffer());
    } else if (kind === "pdf") {
      text = await extractTextFromPdf(await file.arrayBuffer());
    } else {
      text = decodeText(new Uint8Array(await file.arrayBuffer()));
      if (/^\s*\{\\rtf\d/i.test(text)) return errorState(richTextMessage(file.name));
      if (text.includes("\u0000")) return errorState(`“${file.name}” is not readable text. Save it as UTF-8 plain text, or paste the résumé text here.`);
    }

    if (!text.trim()) return errorState(emptyMessage);

    usePortfolioStore.getState().replaceSource(text, `Imported ${file.name}`);
    return { status: "success", message: `Imported ${file.name}`, at: Date.now(), documentId: usePortfolioStore.getState().activeDocumentId };
  } catch (error) {
    if (error instanceof DocumentImportError) {
      if (error.code === "password") {
        return errorState(`“${file.name}” is password-protected. Unlock it in your PDF reader and save an unlocked copy, or paste the text here.`);
      }
      if (error.code === "no-text") {
        return errorState(`“${file.name}” has no selectable text. Copy the text from the original (or use text recognition on a scan) and paste it here.`);
      }
    }
    return errorState(kind === "docx"
      ? `Couldn't read “${file.name}”. Open the original in Word and save it as a new .docx, or paste its text here.`
      : kind === "pdf"
        ? `Couldn't read “${file.name}”. Open the original and save it as a new PDF, or paste its text here.`
        : `Couldn't read “${file.name}”. Save it as plain text, or paste the résumé text here.`);
  }
}
