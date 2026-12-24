/** Only ordinary, already-allowed reads may tolerate cancellation. Never tolerate
 * a missing/aborted license, checkout, API mutation, or blocked outside request. */
export function isOrdinaryRead(request, root, fileUrls) {
  if (!["GET", "HEAD"].includes(request.method)) return false;
  if (fileUrls.has(request.url)) return true;
  try {
    const url = new URL(request.url);
    return url.origin === new URL(root).origin &&
      request.url.startsWith(root + "/") && !/^\/api(?:\/|$)/i.test(url.pathname);
  } catch { return false; }
}

function invalidInterceptionId(error) {
  try {
    const value = JSON.parse(error.message);
    return value.code === -32602 && value.message === "Invalid InterceptionId.";
  } catch { return false; }
}

const withoutHash = address => address.split("#")[0];

/** The two scripts Vercel Analytics adds late to every page. */
const ANALYTICS_SCRIPTS = ["/_vercel/insights/script.js", "/_vercel/speed-insights/script.js"];

/** The only reads seen to vanish this way: a Next.js link preload and those scripts. */
function isLateRead({ request, resourceType }, headers, root) {
  if (resourceType === "Script") return ANALYTICS_SCRIPTS.some(path => request.url === root + path);
  return ["XHR", "Fetch", "Prefetch"].includes(resourceType) &&
    headers.rsc === "1" && headers["next-router-prefetch"] === "1";
}

/** A page can start a read at the moment the browser swaps to another page.
 * Chrome then drops the paused request together with its old page and sends no
 * Network.loadingFailed event, sometimes not even a network ID. This keeps the
 * only proof left: the request names the top-level document that a real page load
 * has just replaced. Address changes within one document never count as leaving. */
export class LeftPageWitness {
  #frameId = null;
  #loaderId = null;
  #leftUrl = null;
  /** Every address the open document has had. A request naming one may be live. */
  #openUrls = [];
  /** Page.frameNavigated: sent only when a new document is committed. */
  navigated(frame) {
    if (frame.parentId || !frame.loaderId || frame.loaderId === this.#loaderId) return;
    this.#leftUrl = this.#openUrls.at(-1) ?? null;
    this.#frameId = frame.id;
    this.#loaderId = frame.loaderId;
    this.#openUrls = [withoutHash(frame.url)];
  }
  /** Page.navigatedWithinDocument: history and fragment changes, same document. */
  movedWithin({ frameId, url }) {
    if (this.#frameId && frameId === this.#frameId) this.#openUrls.push(withoutHash(url));
  }
  abandoned(error, paused, root) {
    const { request, frameId } = paused;
    if (!invalidInterceptionId(error) || !this.#leftUrl || frameId !== this.#frameId) return false;
    if (request.method !== "GET" || !isOrdinaryRead(request, root, new Set())) return false;
    const headers = Object.fromEntries(Object.entries(request.headers ?? {}).map(([name, value]) => [name.toLowerCase(), value]));
    if (typeof headers.referer !== "string" || !isLateRead(paused, headers, root)) return false;
    const source = withoutHash(headers.referer);
    return source.startsWith(root + "/") && source === this.#leftUrl && !this.#openUrls.includes(source);
  }
}

/** Correlate exactly one eligible Fetch request with its Network.loadingFailed
 * event. No unbounded history of unrelated network events is retained. */
export class CancellationWitness {
  #active = new Map();
  begin(networkId, eligible) {
    if (!networkId) return null;
    // Network IDs can be reused for redirects. An ineligible successor must
    // also invalidate any earlier witness for this ID.
    this.#active.delete(networkId);
    if (!eligible) return null;
    const token = { networkId, cancelled: false };
    this.#active.set(networkId, token);
    return token;
  }
  observe(event) {
    const token = this.#active.get(event.requestId);
    if (token && event.canceled === true && event.errorText === "net::ERR_ABORTED") {
      token.cancelled = true;
    }
  }
  end(token) {
    if (token && this.#active.get(token.networkId) === token) this.#active.delete(token.networkId);
  }
  async confirmed(error, token, timeoutMs = 1000) {
    if (!invalidInterceptionId(error) || !token) return false;
    const end = Date.now() + timeoutMs;
    do {
      if (this.#active.get(token.networkId) !== token) return false;
      if (token.cancelled) return true;
      if (Date.now() >= end) return false;
      // Network.loadingFailed and the command error can be delivered in either order.
      await new Promise(resolve => setTimeout(resolve, Math.min(20, Math.max(1, end - Date.now()))));
    } while (true);
  }
}
