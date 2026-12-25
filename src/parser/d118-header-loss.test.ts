import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
const descriptions = [
  "Responsible for the front desk.", "Daily cleaning and stocking.",
  "Fast-paced kitchen, 200 covers.", "Customer service, cash handling",
  "Drove a forklift", "Night shift lead.", "Helped customers and stocked shelves",
  "Seasonal position.",
];
const headers = [
  ["pipe", "Cook | City Kitchen | Dayton, OH\n2016 - 2017", "Dayton, OH"],
  ["separate", "Cook\nCity Kitchen\n2016 - 2017", null],
  ["comma separate date", "Cook, City Kitchen\n2016 - 2017", null],
  ["comma inline date", "Cook, City Kitchen, 2016 - 2017", null],
] as const;
describe("D118 no text dropped after a complete job header", () => {
  for (const [shape, header, location] of headers) {
    for (const description of descriptions) {
      it(`${shape}: ${description}`,()=>{
        const jobs=parseResume("Mara Example\nExperience\n"+header+"\n"+description).resume.experience;
        expect(jobs).toHaveLength(1);
        expect(jobs[0]).toMatchObject({role:"Cook",company:"City Kitchen",location,summary:description});
      });
    }
    it(`${shape}: multiple lines and paragraph gaps`,()=>{
      const jobs=parseResume("Mara Example\nExperience\n"+header+"\n\n"+descriptions.join("\n")).resume.experience;
      expect(jobs).toHaveLength(1);
      expect(jobs[0]).toMatchObject({role:"Cook",company:"City Kitchen",location,summary:descriptions.join(" ")});
    });
  }
  it("recognizes a real subsequent title, employer and dated job instead of treating them as prose",()=>{
    const source="Mara Example\nExperience\nCook | City Kitchen | Dayton, OH\n2016 - 2017\nDaily cleaning and stocking.\n\nCashier\nCorner Shop\n2018 - 2019\nCustomer service, cash handling";
    const jobs=parseResume(source).resume.experience;
    expect(jobs.map(j=>[j.role,j.company,j.summary])).toEqual([["Cook","City Kitchen","Daily cleaning and stocking."],["Cashier","Corner Shop","Customer service, cash handling"]]);
  });
  it("retains extra unassigned physical header parts as description",()=>{
    const source="Mara Example\nExperience\nCook | City Kitchen | 2016 - 2017 | Customer service, cash handling | Seasonal position.";
    expect(parseResume(source).resume.experience[0]).toMatchObject({role:"Cook",company:"City Kitchen",summary:"Customer service, cash handling Seasonal position."});
  });
  it("keeps workplace mode text as well as the separately identifiable location",()=>{
    const source="Mara Example\nExperience\nCook | City Kitchen\n2016 - 2017\nDayton, OH · Hybrid\n- Prepared food.";
    expect(parseResume(source).resume.experience[0]).toMatchObject({role:"Cook",company:"City Kitchen",location:"Dayton, OH",summary:"Hybrid",highlights:["Prepared food."]});
  });
  it("keeps a genuine location and employment type after a dated header",()=>{
    const source="Mara Example\nExperience\nCook | City Kitchen\n2016 - 2017\nDayton, OH\nPart-time\nResponsible for the front desk.";
    expect(parseResume(source).resume.experience[0]).toMatchObject({role:"Cook",company:"City Kitchen",location:"Dayton, OH",employmentType:"Part-time",summary:"Responsible for the front desk."});
  });
});

describe("ROAD-106 next job boundaries after complete dated work", () => {
  const first = (bullet: boolean) => "Mara Example\nExperience\nCorner Shop\nCashier\n2020 - 2021\n"+(bullet?"- Served":"Served")+"\n\n";
  const cases = [
    ["a", true, "Target\nStore 1123, Dayton, OH\nTeam Member\n2017 - 2018\n- Stocked", ["Target","Store 1123","Dayton","Team Member","Stocked"]],
    ["b", true, "Blue Harbor\nDeckhand\n2018 - 2019\n- Washed", ["Blue Harbor","Deckhand","Washed"]],
    ["c", true, "Blue Harbor\nDeckhand\n- Washed", ["Blue Harbor","Deckhand","Washed"]],
    ["d", true, "GREEN LEAF\nA busy cafe in town\nWaiter, 2018 - 2019\n- Served", ["GREEN LEAF","A busy cafe in town","Waiter","Served"]],
    ["e", false, "Green Leaf\nA busy cafe in town\nWaiter, 2018 - 2019\n- Served", ["Green Leaf","A busy cafe in town","Waiter","Served"]],
  ] as const;
  it.each(cases)("%s preserves the next job as its own entry", (_case, bullet, tail, words) => {
    const jobs = parseResume(first(bullet) + tail).resume.experience;
    expect(jobs).toHaveLength(2);
    expect(jobs[0]).toMatchObject({role:"Cashier",company:"Corner Shop",summary:bullet?null:"Served",highlights:bullet?["Served"]:[]});
    const entire = JSON.stringify(jobs[1]).toLowerCase();
    for (const word of words) expect(entire).toContain(word.toLowerCase());
  });
});
