import { describe, expect, it } from "vitest";
import { CancellationWitness, isOrdinaryRead, LeftPageWitness } from "./folio-rehearsal-cancellation.mjs";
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
  describe("preloads dropped with the page that asked for them", () => {
    const main = "main-frame", checkout = "https://checkout.example.invalid/buy";
    const load = (witness, loaderId, url, over = {}) => witness.navigated({ id: main, loaderId, url, ...over });
    // Copied from a real one: Chrome reported it without a network ID, after the new page.
    const preload = ({ headers, ...request } = {}, paused = {}) => ({
      frameId: main, resourceType: "XHR", ...paused,
      request: { method: "GET", url: root + "/create?_rsc=p37cr", ...request,
        headers: { Referer: root + "/", rsc: "1", "next-router-prefetch": "1", "next-url": "/", ...headers } },
    });
    const atCheckout = () => {
      const witness = new LeftPageWitness();
      load(witness, "A", root + "/"); load(witness, "B", checkout);
      return witness;
    };
    it("accepts the reproduced preload, which has no network ID", () => {
      expect(atCheckout().abandoned(err(), preload(), root)).toBe(true);
    });
    it.each(["/_vercel/insights/script.js", "/_vercel/speed-insights/script.js"])("accepts the analytics script %s only from the page that was left", path => {
      const script = preload({ url: root + path, headers: { rsc: undefined, "next-router-prefetch": undefined } }, { resourceType: "Script" });
      expect(atCheckout().abandoned(err(), script, root)).toBe(true);
      const open = new LeftPageWitness();
      load(open, "A", checkout); load(open, "B", root + "/");
      expect(open.abandoned(err(), script, root)).toBe(false);
    });
    it("accepts it only once the page has really been replaced", () => {
      const witness = new LeftPageWitness();
      load(witness, "A", root + "/");
      expect(witness.abandoned(err(), preload(), root)).toBe(false);
      load(witness, "B", checkout);
      expect(witness.abandoned(err(), preload(), root)).toBe(true);
    });
    it("refuses a live font requested by a stylesheet", () => {
      const witness = new LeftPageWitness();
      load(witness, "A", checkout); load(witness, "B", root + "/create");
      const font = preload({ url: root + "/_next/static/media/test.woff2", headers: { Referer: root + "/_next/static/chunks/main.css" } }, { resourceType: "Font" });
      expect(witness.abandoned(err(), font, root)).toBe(false);
    });
    it("refuses after an address change within the same document", () => {
      const witness = new LeftPageWitness();
      load(witness, "A", checkout); load(witness, "B", root + "/create?theme=minimal");
      witness.movedWithin({ frameId: main, url: root + "/create?theme=glass" });
      expect(witness.abandoned(err(), preload({ headers: { Referer: root + "/create?theme=minimal" } }), root)).toBe(false);
    });
    it("refuses when the open document has also had the address that was left", () => {
      const witness = new LeftPageWitness();
      load(witness, "A", root + "/"); load(witness, "B", root + "/create");
      witness.movedWithin({ frameId: main, url: root + "/" });
      witness.movedWithin({ frameId: main, url: root + "/create" });
      expect(witness.abandoned(err(), preload(), root)).toBe(false);
    });
    it("refuses requests from an iframe, and ignores iframe page loads", () => {
      const witness = atCheckout();
      expect(witness.abandoned(err(), preload({}, { frameId: "child-frame" }), root)).toBe(false);
      const open = new LeftPageWitness();
      load(open, "A", root + "/");
      load(open, "C", checkout, { id: "child-frame", parentId: main });
      expect(open.abandoned(err(), preload(), root)).toBe(false);
    });
    it("refuses a reload of the same page and a repeated event for one document", () => {
      const reloaded = new LeftPageWitness();
      load(reloaded, "A", root + "/"); load(reloaded, "B", root + "/");
      expect(reloaded.abandoned(err(), preload(), root)).toBe(false);
      const repeated = new LeftPageWitness();
      load(repeated, "A", root + "/"); load(repeated, "A", checkout);
      expect(repeated.abandoned(err(), preload(), root)).toBe(false);
    });
    it("refuses an older page than the one just left", () => {
      const witness = atCheckout();
      load(witness, "C", root + "/create");
      expect(witness.abandoned(err(), preload(), root)).toBe(false);
    });
    it("refuses any other protocol error", () => {
      for (const error of [err(-32603), err(-32602, "Other failure"), Error("CDP timeout: Fetch.continueRequest")])
        expect(atCheckout().abandoned(error, preload(), root)).toBe(false);
    });
    it.each([
      ["a page load", preload({}, { resourceType: "Document" })],
      ["an unknown resource type", preload({}, { resourceType: undefined })],
      ["an ordinary read that is not a preload", preload({ headers: { rsc: undefined } })],
      ["a page data read that is not a preload", preload({ headers: { "next-router-prefetch": undefined } })],
      ["any other script", preload({ url: root + "/_next/static/chunks/main.js" }, { resourceType: "Script" })],
      ["an analytics address with a query", preload({ url: root + "/_vercel/insights/script.js?x=1" }, { resourceType: "Script" })],
      ["a POST", preload({ method: "POST" })],
      ["a license check", preload({ url: root + "/api/folio/license" })],
      ["an outside address", preload({ url: "https://outside.example.test/" })],
      ["a missing Referer", preload({ headers: { Referer: undefined } })],
      ["an outside Referer", preload({ headers: { Referer: checkout } })],
    ])("refuses %s", (_name, paused) => expect(atCheckout().abandoned(err(), paused, root)).toBe(false));
  });
});
