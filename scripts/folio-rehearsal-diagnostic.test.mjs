import { describe, expect, it } from "vitest";
import { requestDiagnostic } from "./folio-rehearsal-diagnostic.mjs";

describe("interception diagnostics", () => {
  it("reports CDP error and host/path but no query, credentials, body or protocol data", () => {
    const request = {method:"POST",url:"https://user:password@folio.example/api/folio/license?key=SECRET#fragment",postData:"private résumé"};
    const error = Error(JSON.stringify({code:-32602,message:"Invalid InterceptionId.",data:"SECRET"}));
    expect(requestDiagnostic(request,error)).toBe("POST folio.example/api/folio/license: CDP -32602: Invalid InterceptionId.");
  });
  it("reports unknown CDP errors without including arbitrary message or data", () => {
    const error = Error(JSON.stringify({code:-32603,message:"secret résumé",data:"secret"}));
    expect(requestDiagnostic({method:"GET",url:"https://unexpected.example/asset.js"},error)).toBe("GET unexpected.example/asset.js: CDP -32603: unrecognized protocol message withheld");
  });
  it("never prints file locations, non-http contents or malformed JSON text", () => {
    expect(requestDiagnostic({method:"GET",url:"file:///home/user/private.html"},new SyntaxError("secret"))).toBe("GET file:/<offline export>: SyntaxError: invalid intercepted JSON (body withheld)");
    expect(requestDiagnostic({method:"GET",url:"data:text/html,private"},Error("private"))).toContain("data:<redacted>");
  });
});
