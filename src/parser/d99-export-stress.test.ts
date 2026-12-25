import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
import { renderSite } from "@/export/site/render-site";
import { THEME_IDS } from "@/lib/themes";
const basics={name:"Mara Example",email:"mara@example.test",label:"Reporting Analyst"};
const job={name:"Example Studio",position:"Analyst",startDate:"2020-01",endDate:"2024-12",highlights:["Prepared monthly reports."]};
const skills=[{name:"Tools",keywords:["Excel","SQL"]}];
const doc=(work:unknown[]= [job],b:typeof basics & {url?:string}=basics,s:unknown[]=skills)=>JSON.stringify({basics:b,work,skills:s});
const inputs={
 "01-short":doc([{name:"Example Studio",position:"Clerk",highlights:["Filed records."]}]),
 "02-fifteen":doc(Array.from({length:15},(_,i)=>({name:"Example Organization "+String(i+1).padStart(2,"0"),position:"Reporting Analyst "+String(i+1).padStart(2,"0"),startDate:String(2000+i),endDate:String(2001+i),highlights:["Prepared unique report "+String(i+1).padStart(2,"0")+"."]}))),
 "03-longtitle":doc([{...job,position:"Principal".repeat(8)+"AnalystX"}]),
 "04-longurl":doc([job],{...basics,url:"https://example.invalid/"+"verylongpath".repeat(25)}),
 "05-nodates":doc([{name:"Example Studio",position:"Analyst",highlights:["Prepared monthly reports."]}]),
 "06-noskill":doc([job],basics,[]),
 "07-unicode":doc([job],{...basics,name:"Élodie 佐藤"}),
 "08-firstname":doc([job],{...basics,name:"Mara"}),
};
describe("D99 unusual resumes in all six finished website designs", () => {
  const fixtures = Object.entries(inputs).filter(([id]) => id !== "00-normal");
  it.each(fixtures.flatMap(([id, source]) => THEME_IDS.map(theme => ({id,source,theme}))))("$id / $theme", ({id,source,theme}) => {
    const p = parseResume(source);
    const finished = renderSite(p.resume,{theme,stats:p.stats,privacy:{phone:true,email:true,location:true}});
    const count = id === "02-fifteen" ? 15 : 1;
    expect(p.resume.experience).toHaveLength(count);
    expect(finished.match(/<article class="entry exp-/g)).toHaveLength(count);
    expect(finished).not.toMatch(/<h[1-4]\b[^>]*>\s*<\/h[1-4]>/i);
    for (const job of p.resume.experience) {
      expect(finished).toContain(job.role);
      expect(finished).toContain(job.company);
      for (const highlight of job.highlights) expect(finished.split(highlight)).toHaveLength(2);
    }
    if (id === "03-longtitle") expect(p.resume.experience[0]?.role).toHaveLength(80);
    if (id === "04-longurl") expect(finished).toContain('href="' + p.resume.basics.contact.website + '"');
    if (id === "05-nodates") expect(p.resume.experience[0]?.period).toBeNull();
    if (id === "06-noskill") {
      expect(p.resume.skills).toHaveLength(0);
      expect(finished).not.toContain('id="skills"');
    }
    if (id === "07-unicode") expect(finished).toContain("Élodie 佐藤");
    if (id === "08-firstname") {
      expect(p.resume.basics.name).toBe("Mara");
      expect(finished).toContain(">Mara</h1>");
    }
  });
});
