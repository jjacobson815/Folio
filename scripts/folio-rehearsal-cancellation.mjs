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

/** Next.js can preload a link at the moment the browser swaps to another page.
 * Chrome then drops the paused request together with its old page and sends no
 * Network.loadingFailed event, sometimes not even a network ID. The proof is the
 * request itself: an ordinary background read whose Referer is one of our own
 * pages, but not the page the main frame shows now. Never a page load. */
export function abandonedByLeftPage(error, { request, resourceType }, mainUrl, root, fileUrls) {
  if (!invalidInterceptionId(error) || !mainUrl) return false;
  if (!resourceType || resourceType === "Document" || !isOrdinaryRead(request, root, fileUrls)) return false;
  const referer = request.headers?.Referer ?? request.headers?.referer;
  return typeof referer === "string" && referer.startsWith(root + "/") &&
    withoutHash(referer) !== withoutHash(mainUrl);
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
