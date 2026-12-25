import { describe, expect, it } from "vitest";
import { parseResume } from "./index";
import { roleScore } from "./roles";

// Independently chosen ordinary titles, informed by BLS SOC major groups:
// https://www.bls.gov/soc/2018/major_groups.htm. Colloquial aliases are
// included because a résumé need not use a federal classification label.
const titles = [
  "Waiter", "Waitress", "Bartender", "Host", "Dishwasher", "Busser", "Stocker",
  "Janitor", "Housekeeper", "Landscaper", "Roofer", "Painter", "Picker", "Packer",
  "Courier", "Security Guard", "Bank Teller", "Caregiver", "Phlebotomist", "Tutor",
  "Nanny", "Babysitter", "Lifeguard", "Hairstylist", "Barber", "Social Worker",
  "Lunch Lady", "Crew Member", "Team Member", "Laborer", "Farm Hand", "Butcher",
  "Florist", "Photographer", "Firefighter", "Hostess", "Warehouse Picker",
  "Warehouse Packer", "Lead Bartender", "Hotel Housekeeper", "Senior Caregiver",
  "Restaurant Host", "Retail Stocker", "Farmhand", "Construction Laborer",
  "Delivery Courier", "Hair Stylist", "Dining Room Attendant", "Lunchroom Attendant",
  "Childcare Worker", "Order Filler", "Mail Carrier", "Flight Attendant",
  "Bus Driver", "Truck Driver", "Taxi Driver", "Delivery Driver", "School Bus Driver",
  "Registered Nurse", "Licensed Practical Nurse", "Nurse Practitioner", "Nursing Assistant",
  "Dental Hygienist", "Dental Assistant", "Medical Assistant", "Medical Sonographer",
  "Physical Therapist Assistant", "Occupational Therapy Aide", "Pharmacy Technician",
  "Pharmacist", "Paramedic", " EMT Technician", "Cashier", "Barista", "Cook", "Chef",
  "Line Cook", "Prep Cook", "Pastry Chef", "Baker", "Food Server", "Banquet Server",
  "Electrician", "Plumber", "Carpenter", "Welder", "Machinist", "Mechanic",
  "Auto Mechanic", "Maintenance Technician", "Gardener", "Custodian", "Tailor",
  "Dispatcher", "Receptionist", "Bookkeeper", "Accountant", "Auditor",
  "Banking Associate", "Loan Officer", "Insurance Agent", "Claims Adjuster",
  "Sales Associate", "Retail Assistant", "Store Manager", "Purchasing Buyer",
  "Customer Service Representative", "Call Center Agent", "Office Administrator",
  "Administrative Assistant", "Executive Assistant", "Paralegal", "Legal Secretary",
  "School Teacher", "Preschool Teacher", "Teaching Assistant", "Substitute Teacher",
  "College Instructor", "Lecturer", "Professor", "Librarian", "School Counselor",
  "Interpreter", "Technical Writer", "Content Editor", "Graphic Designer", "Artist",
  "Software Engineer", "Web Developer", "Database Administrator", "QA Tester",
  "Data Analyst", "Data Scientist", "Research Scientist", "Network Administrator",
  "IT Support Specialist", "Product Manager", "Project Manager", "Business Analyst",
  "Civil Engineer", "Electrical Engineer", "Surveyor", "Architect", "Technologist",
  "Equipment Operator", "Machine Operator", "Construction Supervisor",
  "Police Officer", "Corrections Officer", "Fire Captain", "Sergeant",
  "Freelance Photographer", "Senior Software Engineer", "Operations Coordinator",
  "Veterinary Technician", "Medical Technician", "Rehabilitation Counselor",
  "Case Manager", "Community Health Worker", "Food Preparation Worker",
  "Home Health Aide", "Personal Care Aide", "Production Worker", "Warehouse Associate",
  "Shipping Clerk", "Data Entry Clerk", "File Clerk", "Office Clerk",
].map(title => title.trim());

const employers = [
  "Barber Foods", "Painter Brothers Inc.", "Butcher Block Cafe", "The Host Group",
  "Security Bank", "Waiter Solutions", "Waitress Cafe", "Bartender Supply",
  "Dishwasher Depot", "Busser Services", "Stocker Distribution", "Janitor Supplies",
  "Housekeeper Agency", "Landscaper Partners", "Roofer Company", "Picker Industries",
  "Packer Logistics", "Courier Express", "Caregiver Group", "Phlebotomist Training",
  "Tutor Center", "Nanny Network", "Babysitter Services", "Lifeguard Equipment",
  "Hairstylist Studio", "Social Worker Foundation", "Lunch Lady Catering",
  "Crew Member Services", "Team Member Solutions", "Laborer Company",
  "Farm Hand Supply", "Florist Market", "Photographer Studio", "Firefighter Supply",
];

function assertJob(role: string, company: string, companyFirst: boolean) {
  const order = companyFirst ? [company, role] : [role, company];
  const source = ["Mara Example", "Experience", ...order, "Jan 2014 - Dec 2015", "- Completed assignments."].join("\n");
  const jobs = parseResume(source).resume.experience;
  expect(jobs).toHaveLength(1);
  expect(jobs[0]).toMatchObject({ role, company, highlights: ["Completed assignments."] });
}

describe("D113 identifiable ordinary occupation titles", () => {
  it("covers at least 150 distinct titles and 30 employer names", () => {
    expect(new Set(titles).size).toBeGreaterThanOrEqual(150);
    expect(new Set(employers).size).toBeGreaterThanOrEqual(30);
  });
  for (const title of titles) {
    it(`${title}: employer first`, () => assertJob(title, "Blue Harbor", true));
    it(`${title}: title first`, () => assertJob(title, "Blue Harbor", false));
  }
  for (const company of employers) {
    it(`${company}: employer remains employer in both orders`, () => {
      assertJob("Waiter", company, true);
      assertJob("Waiter", company, false);
    });
  }
  it.each(["Waiterly", "Painterly", "CaregiverCo", "BartenderSupply", "Barber Foods", "Security Bank"])("does not match occupation substrings in %s", text => {
    expect(roleScore(text)).toBe(0);
  });
});
