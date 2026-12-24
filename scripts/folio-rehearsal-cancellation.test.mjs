import { describe, expect, it } from "vitest";
import { abandonedByLeftPage, CancellationWitness, isOrdinaryRead } from "./folio-rehearsal-cancellation.mjs";
const root = "http://folio.example:1234", files = new Set(["file:///tmp/synthetic.html"]);
const err = (code = -32602, message = "Invalid InterceptionId.") => Error(JSON.stringify({ code, message }));
const event = (requestId, canceled = true, errorText = "net::ERR_ABORTED") => ({ requestId, canceled, errorText });
describe("rehearsal request cancellation witness", () => {
  it.each([["GET",root+"/_next/static/a.js",true],["HEAD",root+"/",true],["GET","file:///tmp/synthetic.html",true],
    ["GET","https://outside.example.test",false],["POST",root+"/api/folio/license",false],["GET",root+"/api/folio/license?x=1",false],
    ["GET",root+"/api/hub/projects",false],["POST",root+"/create",false],["GET","file:///tmp/unapproved.html",false]])(
      "%s %s allowed ordinary read: %s", (method,url,expected)=>{
        expect(isOrdinaryRead({method,url},root,files)).toBe(expected);
      });
  it("accepts only the exact error and same canceled network request", async()=>{
    const tracker=new CancellationWitness(),token=tracker.begin("abc",true);
    tracker.observe(event("abc"));
    expect(await tracker.confirmed(err(),token,0)).toBe(true);
    expect(await tracker.confirmed(err(-32603),token,0)).toBe(false);
    expect(await tracker.confirmed(err(-32602,"Other failure"),token,0)).toBe(false);
    tracker.end(token);
    expect(await tracker.confirmed(err(),token,0)).toBe(false);
  });
  it("does not accept another request or a noncancellation failure",async()=>{
    const tracker=new CancellationWitness(),token=tracker.begin("abc",true);
    tracker.observe(event("other"));
    tracker.observe(event("abc",false));
    tracker.observe(event("abc",true,"net::ERR_BLOCKED_BY_CLIENT"));
    expect(await tracker.confirmed(err(),token,0)).toBe(false);
  });
  it("waits a bounded interval for a subsequently delivered cancellation",async()=>{
    const tracker=new CancellationWitness(),token=tracker.begin("abc",true);
    const pending=tracker.confirmed(err(),token,100);
    setTimeout(()=>tracker.observe(event("abc")),5);
    expect(await pending).toBe(true);
  });
  it("never tolerates cancelled license or blocked requests, even with the same network ID",async()=>{
    const tracker=new CancellationWitness();
    for(const eligible of [isOrdinaryRead({method:"POST",url:root+"/api/folio/license"},root,files),isOrdinaryRead({method:"GET",url:"https://outside.example.test"},root,files)]){
      const token=tracker.begin("abc",eligible);
      tracker.observe(event("abc"));
      expect(await tracker.confirmed(err(),token,0)).toBe(false);
    }
  });
  it("does not allow stale evidence to carry into a reused network ID",async()=>{
    const tracker=new CancellationWitness(),first=tracker.begin("abc",true);
    tracker.observe(event("abc"));
    const next=tracker.begin("abc",true);
    expect(await tracker.confirmed(err(),first,0)).toBe(false);
    expect(await tracker.confirmed(err(),next,0)).toBe(false);
    tracker.observe(event("abc"));
    tracker.begin("abc",false);
    expect(await tracker.confirmed(err(),next,0)).toBe(false);
  });
  describe("background reads dropped with the page that asked for them", () => {
    const read = (over = {}, resourceType = "XHR") => ({
      resourceType, request: { method: "GET", url: root + "/create?_rsc=1", headers: { Referer: root + "/" }, ...over },
    });
    const abandoned = (paused, mainUrl = "https://checkout.example.invalid/buy", error = err()) =>
      abandonedByLeftPage(error, paused, mainUrl, root, files);
    it("accepts one whose page is no longer open", () => expect(abandoned(read())).toBe(true));
    it("refuses one whose page is still open, whatever its fragment", () => {
      expect(abandoned(read(), root + "/")).toBe(false);
      expect(abandoned(read(), root + "/#designs")).toBe(false);
    });
    it("refuses when the open page is unknown", () => expect(abandoned(read(), "")).toBe(false));
    it("refuses any other protocol error", () => {
      expect(abandoned(read(), undefined, err(-32603))).toBe(false);
      expect(abandoned(read(), undefined, err(-32602, "Other failure"))).toBe(false);
      expect(abandoned(read(), undefined, Error("CDP timeout: Fetch.continueRequest"))).toBe(false);
    });
    it.each([
      ["a page load", read({}, "Document")],
      ["an unknown resource type", { request: read().request }],
      ["a license check", read({ method: "POST", url: root + "/api/folio/license" })],
      ["an API read", read({ url: root + "/api/hub/projects" })],
      ["an outside address", read({ url: "https://outside.example.test/" })],
      ["a missing Referer", read({ headers: {} })],
      ["an outside Referer", read({ headers: { Referer: "https://outside.example.test/" } })],
    ])("refuses %s", (_name, paused) => expect(abandoned(paused)).toBe(false));
  });
});
