import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { track } from "@vercel/analytics";

vi.mock("@vercel/analytics", () => ({ track: vi.fn() }));
const mockedTrack = vi.mocked(track);

function browser(host = "folio.example", pathname = "/create", values = new Map<string, string>()) {
  vi.stubGlobal("window", {
    location: { host, pathname, origin: "https://" + host },
    sessionStorage: {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => { values.set(key, value); },
    },
  });
  return values;
}

beforeEach(() => {
  vi.resetModules();
  mockedTrack.mockReset();
  vi.stubEnv("NEXT_PUBLIC_FOLIO_HOST", "folio.example");
  vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT", "true");
  browser();
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("Folio funnel", () => {
  it("records each explicit sales action and only fixed names", async () => {
    const { recordFolioEvent, FOLIO_EVENTS } = await import("./folio-funnel");
    browser("folio.example", "/");
    recordFolioEvent(FOLIO_EVENTS.salesToEditor);
    recordFolioEvent(FOLIO_EVENTS.buyPressed, "glass");
    expect(mockedTrack.mock.calls).toEqual([[FOLIO_EVENTS.salesToEditor], [FOLIO_EVENTS.buyPressed]]);
  });
  it("records each actual unlock, accepted key and download with only a known design", async () => {
    const { recordFolioEvent, FOLIO_EVENTS } = await import("./folio-funnel");
    for (const event of [FOLIO_EVENTS.unlockOpened, FOLIO_EVENTS.keyAccepted, FOLIO_EVENTS.fileDownloaded]) recordFolioEvent(event, "minimal");
    expect(mockedTrack.mock.calls).toEqual([
      [FOLIO_EVENTS.unlockOpened, { design: "minimal" }],
      [FOLIO_EVENTS.keyAccepted, { design: "minimal" }],
      [FOLIO_EVENTS.fileDownloaded, { design: "minimal" }],
    ]);
  });
  it("records copies and comparisons as bare names, like the first parse, whatever is passed along", async () => {
    const { recordFolioEvent, recordFirstResumeParsed, FOLIO_EVENTS } = await import("./folio-funnel");
    const privateText = "FAKE_PRIVATE_NAME, FAKE_EMPLOYER";
    recordFirstResumeParsed();
    for (const extra of [undefined, "glass", privateText, { title: privateText, design: "glass" }]) {
      recordFolioEvent(FOLIO_EVENTS.copyMade, extra);
      recordFolioEvent(FOLIO_EVENTS.comparisonRun, extra);
    }
    const [firstParse, ...calls] = mockedTrack.mock.calls;
    expect(firstParse).toEqual(["folio_first_resume_parsed"]);
    expect(calls).toHaveLength(8);
    for (const call of calls) expect([["folio_copy_made"], ["folio_comparison_run"]]).toContainEqual(call);
    mockedTrack.mockClear();
    browser("folio.example", "/");
    recordFolioEvent(FOLIO_EVENTS.copyMade);
    recordFolioEvent(FOLIO_EVENTS.comparisonRun);
    expect(mockedTrack).not.toHaveBeenCalled();
  });
  it("first parse fires once per tab visit, including module reload", async () => {
    const values = browser();
    let funnel = await import("./folio-funnel");
    funnel.recordFirstResumeParsed();
    funnel.recordFirstResumeParsed();
    vi.resetModules();
    funnel = await import("./folio-funnel");
    funnel.recordFirstResumeParsed();
    expect(mockedTrack.mock.calls).toEqual([[funnel.FOLIO_EVENTS.firstResumeParsed]]);
    expect([...values.values()]).toEqual(["1"]);
  });
  it("has a single-document fallback when storage is blocked", async () => {
    const { recordFirstResumeParsed, FOLIO_EVENTS } = await import("./folio-funnel");
    vi.stubGlobal("window", { location:{host:"folio.example", pathname:"/create"}, get sessionStorage(){throw Error("blocked");} });
    recordFirstResumeParsed();
    recordFirstResumeParsed();
    expect(mockedTrack.mock.calls).toEqual([[FOLIO_EVENTS.firstResumeParsed]]);
  });
  it.each(["portfolio.example","unknown.example","folio.example.evil.test","evil-folio.example"])("sends no new events on %s", async (host) => {
    const { recordFolioEvent, recordFirstResumeParsed, FOLIO_EVENTS } = await import("./folio-funnel");
    for (const pathname of ["/","/create"]) {
      browser(host, pathname);
      for (const event of Object.values(FOLIO_EVENTS)) recordFolioEvent(event, "glass");
      recordFirstResumeParsed();
    }
    expect(mockedTrack).not.toHaveBeenCalled();
  });
  it.each(["", "false", "TRUE"])("sends nothing when sales flag is %s", async (flag) => {
    vi.stubEnv("NEXT_PUBLIC_FOLIO_SITE_EXPORT", flag);
    const { recordFolioEvent, recordFirstResumeParsed, FOLIO_EVENTS } = await import("./folio-funnel");
    recordFolioEvent(FOLIO_EVENTS.fileDownloaded, "glass"); recordFirstResumeParsed();
    expect(mockedTrack).not.toHaveBeenCalled();
  });
  it("rejects arbitrary events, extra values and paths without disclosing their content", async () => {
    const { recordFolioEvent, FOLIO_EVENTS } = await import("./folio-funnel");
    const privateText = "FAKE_PRIVATE_NAME example@example.test FAKE_LICENSE";
    recordFolioEvent(privateText as typeof FOLIO_EVENTS.buyPressed);
    recordFolioEvent(FOLIO_EVENTS.keyAccepted, privateText);
    recordFolioEvent(FOLIO_EVENTS.fileDownloaded, { name: privateText, license: privateText, design: "glass" });
    recordFolioEvent(FOLIO_EVENTS.salesToEditor);
    browser("folio.example", "/privacy");
    recordFolioEvent(FOLIO_EVENTS.buyPressed);
    expect(mockedTrack.mock.calls).toEqual([[FOLIO_EVENTS.keyAccepted],[FOLIO_EVENTS.fileDownloaded]]);
    expect(JSON.stringify(mockedTrack.mock.calls)).not.toContain(privateText);
  });
  it("does not block the buyer flow when the analytics function throws", async () => {
    const { recordFolioEvent, FOLIO_EVENTS } = await import("./folio-funnel");
    mockedTrack.mockImplementation(() => { throw Error("blocked telemetry"); });
    expect(() => recordFolioEvent(FOLIO_EVENTS.fileDownloaded, "glass")).not.toThrow();
  });
  it("strips query and fragment from product custom-event URLs, not existing pageviews", async () => {
    const { sanitizeFolioAnalyticsEvent } = await import("./folio-funnel");
    const event = { type: "event" as const, url: "https://folio.example/create?name=FAKE_PRIVATE#FAKE_KEY" };
    expect(sanitizeFolioAnalyticsEvent(event)).toEqual({type:"event",url:"https://folio.example/create"});
    expect(sanitizeFolioAnalyticsEvent({type:"event",url:"https://folio.example/FAKE_KEY"})).toBeNull();
    expect(sanitizeFolioAnalyticsEvent({type:"event",url:"https://evil.example/create"})).toBeNull();
    expect(sanitizeFolioAnalyticsEvent({...event,type:"pageview"})).toEqual({...event,type:"pageview"});
    browser("portfolio.example");
    expect(sanitizeFolioAnalyticsEvent(event)).toEqual(event);
  });
});
