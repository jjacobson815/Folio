import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {renderToStaticMarkup} from "react-dom/server";
import {readFileSync} from "node:fs";
import {StatusBar} from "../editor/status-bar";
import {parseResume} from "@/parser";
import {importResumeFile, INITIAL_IMPORT_STATE} from "@/store/import-action";
import {INITIAL_STATE,usePortfolioStore} from "@/store/portfolio-store";
import * as JobEditor from "./job-editor";
import * as MatchPanel from "./job-ad-match-panel";
import * as EditorPanel from "../editor/editor-panel";
const noop=()=>null;
const source="EXPERIENCE\nHVAC Technician\nInstalled rooftop units and serviced boilers.";
const state=()=>usePortfolioStore.getState();
const initial=usePortfolioStore.getInitialState();
beforeEach(()=>usePortfolioStore.setState({...INITIAL_STATE,status:"ready",activeDocumentId:"fictional"}));
afterEach(()=>Object.assign(initial,{source:"",undo:null,activeDocumentId:null}));
describe("D76 first-minute actual behavior",()=>{
  it("reviews a pasted incomplete résumé but not idle typing or a stale paste",()=>{
    const mod=EditorPanel as unknown as {reviewPaste:(a:{documentId:string|null;source:string},id:string|null,parsed:string)=>boolean};
    expect(typeof mod.reviewPaste).toBe("function");
    expect(mod.reviewPaste({documentId:"fictional",source},"fictional",source)).toBe(true);
    expect(mod.reviewPaste({documentId:"different",source},"fictional",source)).toBe(false);
    expect(mod.reviewPaste({documentId:"fictional",source},"fictional","other")).toBe(false);
  });
  it.each([["photo.jpg","image/jpeg","photo or image"],["resume.doc","application/msword","older .doc"],["resume.pages","","Apple Pages"]])("gives actionable errors for %s",async(name,type,text)=>{
    const previous=state().source;const result=await importResumeFile(INITIAL_IMPORT_STATE,new File(["synthetic"],name,{type}));
    expect(result.status).toBe("error");
    expect(result.message).toContain(text);expect(result.message).toContain(".docx");expect(result.message).toContain(".pdf");expect(state().source).toBe(previous);
  });
  it("does not time out undo or import alert and does not claim that empty text parsed successfully",()=>{
    const code=readFileSync(new URL("../editor/status-bar.tsx",import.meta.url),"utf8");
    expect(code).not.toContain("setTimeout(dismissUndo");
    expect(code).not.toContain("setDismissedAt(state.at), 7000");
    state().setSource("PREVIOUS");state().clearSource();Object.assign(initial,{source:"",undo:state().undo,activeDocumentId:"fictional"});
    const html=renderToStaticMarkup(<StatusBar result={parseResume("")} importState={{status:"error",message:"Unsupported sample",at:1}} importReview={[]} open onOpenChange={()=>{}} jobEdits={[]} editJobControl={noop}/>);
    expect(html).toContain("Unsupported sample");expect(html).toContain("Undo");expect(html).not.toContain("Every section was recognised.");expect(html).toContain("Paste or import your résumé");
  });
  it("makes partly shown and missing rows navigable, leaves listed rows alone",()=>{
    const canJump=(MatchPanel as unknown as {canJumpToResume:(s:string)=>boolean}).canJumpToResume;
    expect(typeof canJump).toBe("function");
    expect(canJump("partly shown")).toBe(true);expect(canJump("not mentioned")).toBe(true);expect(canJump("shown")).toBe(false);
  });
  it("splits multi-line paste, preserves literal plus signs and mid-bullet text",()=>{
    const split=(JobEditor as unknown as {splitPastedBullets:(s:string)=>string[]}).splitPastedBullets;
    const splice=(JobEditor as unknown as {mergePastedBullets:(before:string,after:string,parts:string[])=>string[]}).mergePastedBullets;
    expect(typeof split).toBe("function");expect(typeof splice).toBe("function");
    expect(split("• Serviced 40+ units\r\n- Used C++\r\n\r\n3. 10x performance")).toEqual(["Serviced 40+ units","Used C++","10x performance"]);
    expect(splice("Built "," safely",["C++","C#"])).toEqual(["Built C++","C# safely"]);
    expect(splice("abc","def",["x","y"])).toEqual(["abcx","ydef"]);
  });
});
