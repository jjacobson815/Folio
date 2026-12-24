// Only report diagnostic coordinates, never query strings, fragments, credentials,
// request bodies, local filesystem paths or raw error data.
export function requestDiagnostic(request, error) {
  const method = /^(GET|HEAD|POST|PUT|PATCH|DELETE|OPTIONS)$/.test(request.method)
    ? request.method : "unknown method";
  let address = "<invalid URL>";
  try {
    const url = new URL(request.url);
    if (url.protocol === "file:") address = "file:/<offline export>";
    else if (["http:", "https:"].includes(url.protocol)) {
      // The known local routes and static chunks have no résumé or license content.
      // Unexpected paths are also reported, but omit percent-encoded segments,
      // opaque identifiers and any synthetic key-like segment.
      const path = url.pathname.split("/").map(segment =>
        /^(?:[A-Za-z0-9_.-]{0,100})$/.test(segment) && !/key|resume|REHEARSAL-/i.test(segment)
          ? segment : "<redacted>"
      ).join("/");
      address = url.host + path;
    } else address = url.protocol + "<redacted>";
  } catch { /* malformed URL is still a violation */ }
  const message = error instanceof Error ? error.message : "";
  let detail = "Unrecognized exception (message withheld)";
  try {
    const { code, message: protocolMessage } = JSON.parse(message);
    if (Number.isInteger(code)) {
      // CDP data can contain the command parameters; never print it.
      const safeProtocolMessage = ["Invalid InterceptionId.", "Invalid parameters", "Internal error", "Server error", "Method not found", "No resource with given identifier found"].includes(protocolMessage)
        ? protocolMessage : "unrecognized protocol message withheld";
      detail = `CDP ${code}: ${safeProtocolMessage}`;
    }
  } catch {
    if (/^CDP timeout: [A-Za-z]+\.[A-Za-z]+$/.test(message) ||
      ["Unexpected license payload shape", "Unexpected license value", "Unexpected intercepted address"].includes(message)) detail = message;
    else if (error instanceof SyntaxError) detail = "SyntaxError: invalid intercepted JSON (body withheld)";
  }
  return `${method} ${address}: ${detail}`;
}
