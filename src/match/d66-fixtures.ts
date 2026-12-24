// Synthetic job ads and fictional resumes, authored for D66. No copied advertisements or real personal data.
const roles: [string,string,string[]][] = [
["nursing","Acute care RN",["Active RN license","BLS certification","ACLS certification preferred","3 years of experience working in acute care nursing","Bachelor of Science in Nursing","Document care in an electronic health record","Provide patient education"]],
["nursing","Outpatient clinic nurse",["Registered nurse license","2 years of clinical experience with pediatric patients","BLS certification required","Perform vital signs and medication administration","Experience with Epic","Coordinate referrals and follow-up","Associate degree in nursing or higher"]],
["nursing","Long-term care shift lead",["5 years of nursing experience","Experience supervising CNAs","Current RN license","Perform wound care","Knowledge of infection control","BLS certification","Work with families on care plans"]],
["nursing","Emergency department nurse",["3+ years emergency nursing experience","ACLS and BLS certification","PALS certification preferred","Bachelor's degree in nursing","Triage patients","Experience administering IV medications","Coordinate with emergency physicians"]],
["nursing","Clinical quality coordinator",["RN license required","3 years of experience in quality improvement","Experience collecting clinical audit data","Microsoft Excel","Bachelor's degree in healthcare administration","Develop training materials","Knowledge of patient safety procedures"]],
["trades","Structural steel welder",["AWS D1.1 certification","3 years of experience as a welder","Read structural blueprints","MIG and flux-core welding","Use tape measures and calipers","High school diploma","Inspect welds before release"]],
["trades","Industrial maintenance technician",["3 years of experience repairing industrial machinery","Lockout tagout training","Read electrical schematics","Troubleshoot hydraulic systems","Preventive maintenance","High school diploma or GED","Forklift certification preferred"]],
["trades","Commercial electrician",["Journeyman electrician license","A minimum of 3 years of experience as an electrician is required","Install conduit and electrical panels","Read blueprints","OSHA 10 certification preferred","Knowledge of electrical codes","Document service repairs"]],
["trades","Shop fabrication lead",["5 years of fabrication experience","MIG welding and TIG welding","Experience operating a press brake","Read technical drawings","Train apprentices","OSHA 30 certification preferred","Maintain production records"]],
["trades","Field service plumber",["2 years of experience working in commercial plumbing","Valid driver's license","Diagnose leaks and replace fixtures","Read plumbing plans","Customer service experience","High school diploma","Knowledge of safety procedures"]],
["retail","Store associate",["1 year of retail experience","Operate a point of sale system","Customer service","Restock shelves","Process cash and card payments","High school diploma preferred","Handle returns"]],
["retail","Assistant store manager",["3 years of experience in retail sales and customer service","Supervise store staff","Inventory management","Scheduling","Resolve customer complaints","Microsoft Excel","High school diploma"]],
["retail","Grocery department lead",["2 years of grocery experience","Food safety certification preferred","Rotate inventory and monitor expiration dates","Train new staff","Customer service","Order supplies","Maintain sales reports"]],
["retail","Warehouse retail clerk",["2 years of experience with inventory control","Use barcode scanners","Operate forklifts preferred","Receive deliveries and verify invoices","Microsoft Excel","High school diploma","Customer service"]],
["retail","Visual merchandising associate",["1 year of experience in retail merchandising","Maintain product displays","Stock replenishment","Customer service","Basic reporting in Excel","High school diploma or equivalent","Work with store managers"]],
["office","Administrative assistant",["2 years of administrative experience","Microsoft Word and Excel","Manage calendars","Prepare correspondence","Answer phone calls","High school diploma","Maintain confidential records"]],
["office","Payroll coordinator",["3 years of experience performing payroll duties","Microsoft Excel","Review timekeeping records","Experience with payroll software","Maintain confidential personnel records","Associate degree in accounting preferred","Respond to employee payroll questions"]],
["office","Accounts payable clerk",["2 years of experience in accounts payable","Process invoices","Microsoft Excel","Reconcile statements","Knowledge of accounting systems","Associate degree preferred","Communicate with vendors"]],
["office","Project coordinator",["3 years of project coordination experience","Microsoft Excel and PowerPoint","Prepare status reports","Schedule meetings","Bachelor's degree preferred","Track deadlines","Maintain document control"]],
["office","Medical receptionist",["1 year of experience working in a medical office","Schedule appointments","Electronic health records","Insurance verification","Customer service","High school diploma","Maintain patient confidentiality"]],
["teaching","Elementary classroom teacher",["Bachelor's degree in education","State teaching license","Minimum 3 years experience teaching","Develop lesson plans","Assess student learning","Classroom management","Communicate with parents"]],
["teaching","Preschool teacher",["2 years of experience in early childhood education","Child Development Associate credential preferred","CPR and first aid certification","Plan play-based lessons","Monitor child development","High school diploma","Maintain classroom safety"]],
["teaching","After-school program coordinator",["2 years of experience working with children","Plan enrichment activities","Supervise staff","First aid certification","Communicate with families","Maintain attendance records","Bachelor's degree preferred"]],
["teaching","Special education aide",["1 year of experience supporting students with disabilities","High school diploma","Assist with individualized education plans","Classroom management","Documentation","CPR certification preferred","Work with classroom teachers"]],
["teaching","Adult learning instructor",["3 years of professional training experience","Bachelor's degree","Facilitate workshops","Create training materials","Microsoft PowerPoint","Evaluate learner progress","Experience with online learning platforms"]],
["driving","Local delivery driver",["Valid driver's license","2 years of experience driving delivery vehicles","Maintain delivery records","Customer service","Use GPS navigation","High school diploma preferred","Load and unload packages"]],
["driving","CDL regional driver",["Class A CDL","2 years tractor-trailer experience","DOT medical card","Complete pre-trip inspections","Electronic logging device experience","Secure freight","Maintain driving records"]],
["driving","School bus driver",["Commercial driver's license with passenger endorsement","Experience working with children","Complete vehicle safety inspections","Maintain route records","First aid certification preferred","Communicate with dispatch","High school diploma"]],
["driving","Dispatch coordinator",["2 years of dispatch experience","Coordinate delivery routes","Microsoft Excel","Communicate with drivers by radio","Track shipment status","Customer service","High school diploma"]],
["driving","Warehouse forklift operator",["Forklift certification","Minimum 2 years experience using a forklift","Complete safety checks","Use barcode scanners","Inventory control","High school diploma","Load and unload trucks"]],
["software","Frontend engineer",["3 years of experience developing web applications","React and TypeScript","HTML and CSS","Accessible interfaces","Write automated tests","Bachelor's degree in Computer Science or equivalent experience","Experience with Git"]],
["software","Backend .NET engineer",["5 years of software development experience","C# and ASP.NET Core","SQL Server","Build REST APIs","Write integration tests","Bachelor's degree in Computer Science","Experience with Azure"]],
["software","Platform engineer",["4 years of experience managing cloud infrastructure","Kubernetes and Terraform","Linux","CI/CD pipelines","AWS certification preferred","Automate deployment workflows","Experience with monitoring tools"]],
["software","Data engineer",["3 years of experience in data engineering","Python and SQL","Build ETL pipelines","PostgreSQL","Experience with data modeling","Bachelor's degree in Computer Science","Monitor data quality"]],
["software","QA automation engineer",["2 years of experience writing automated tests","Playwright or Selenium","JavaScript","GitHub Actions","Document defects","Experience with API testing","Bachelor's degree preferred"]],
["hospitality","Hotel front desk agent",["1 year of hospitality experience","Use a property management system","Customer service","Handle reservations","Process payments","High school diploma","Resolve guest complaints"]],
["hospitality","Restaurant server",["1 year of experience working in a restaurant","Customer service","Operate point of sale systems","Food safety certification preferred","Handle cash payments","Take food orders","Work with kitchen staff"]],
["hospitality","Kitchen shift lead",["2+ years of experience running a busy kitchen","Food safety certification","Supervise kitchen staff","Inventory management","Prepare food safely","High school diploma preferred","Train new team members"]],
["hospitality","Event coordinator",["3 years of experience in event planning","Prepare event schedules","Microsoft Excel","Coordinate vendors","Customer service","Bachelor's degree preferred","Manage event budgets"]],
["hospitality","Housekeeping supervisor",["2 years of housekeeping experience","Supervise housekeeping staff","Inspect guest rooms","Maintain supply inventory","Train staff on safety procedures","Customer service","High school diploma"]],
];
export const ads=roles.map(([sector,title,requirements],i)=>({id:`ad-${String(i+1).padStart(2,'0')}`,sector,title,text:`${title}\nWe are a local employer hiring for a permanent position.\nRequirements and responsibilities\n${requirements.map(x=>'- '+x).join('\n')}\nApply with a résumé describing your relevant work.`}));
export const fictional=[
{id:"retail",source:`# Morgan Example
Retail Shift Lead
## Experience
### Shift Lead | Fictional Market | 2020–2026
- Supervised store staff, scheduled shifts, trained new hires, and resolved customer complaints.
- Operated a point of sale system and processed cash and card payments.
- Maintained inventory records in Microsoft Excel; ordered supplies and received deliveries.
### Store Associate | Sample Shop | 2017–2020
- Restocked shelves, rotated inventory, handled returns and customer service.
## Education
High School Diploma — Example High School, 2016
## Skills
Customer service, inventory management, scheduling, Microsoft Excel, POS, barcode scanners
`},
{id:"office",source:`# Riley Example
Administrative and Payroll Coordinator
## Experience
### Payroll Coordinator | Sample Services | 2021–2026
- Performed payroll duties, reviewed timekeeping records and responded to employee payroll questions.
- Processed invoices and reconciled statements in Microsoft Excel; maintained confidential personnel records.
### Administrative Assistant | Fictional Office | 2017–2021
- Managed calendars, scheduled meetings, answered phone calls, and prepared correspondence and status reports.
## Education
Associate degree in accounting — Sample College, 2017
## Skills
Microsoft Word, Excel, PowerPoint, payroll software, data entry, accounts payable, document control
`},
{id:"teaching",source:`# Casey Example
Elementary Teacher
## Experience
### Elementary Teacher | Sample Elementary | 2019–2026
- Developed lesson plans, assessed student learning, classroom management and communicated with parents.
- Supported students with disabilities and individualized education plans.
### After-school Program Aide | Fictional School | 2016–2019
- Supervised children and planned enrichment activities, maintained attendance records.
## Education
Bachelor's degree in Education — Example University, 2016
## Certifications
State teaching license
CPR and First Aid
## Skills
Classroom management, lesson planning, student assessment, Microsoft PowerPoint
`},
{id:"driving",source:`# Taylor Example
CDL Delivery Driver
## Experience
### Regional Driver | Fictional Freight | 2019–2026
- Drove tractor-trailers, conducted pre-trip inspections, secured freight, used electronic logging devices.
- Maintained driving and delivery records, communicated with dispatch and used GPS navigation.
### Warehouse Operator | Sample Distribution | 2016–2019
- Operated forklifts, performed safety checks, loaded and unloaded trucks and used barcode scanners.
## Education
High School Diploma — Sample High School, 2015
## Certifications
Class A CDL
DOT medical card
Forklift certification
## Skills
Inventory control, GPS navigation, freight handling, customer service
`},
{id:"hospitality",source:`# Jordan Example
Restaurant and Hotel Services
## Experience
### Kitchen Shift Lead | Sample Bistro | 2021–2026
- Ran a busy kitchen, supervised kitchen staff, trained new team members on food safety procedures.
- Maintained supply inventory and prepared food safely.
### Front Desk Agent | Fictional Hotel | 2017–2021
- Handled reservations with a property management system, processed payments and resolved guest complaints.
- Coordinated event schedules with vendors; provided customer service.
## Education
High School Diploma — Sample High School, 2016
## Certifications
Food safety certification
## Skills
Customer service, point of sale systems, inventory management, event planning, Microsoft Excel
`},
];
if(ads.length!==40||ads.some(a=>a.text.split('\n').length<8||a.text.split('\n').length>20)||fictional.length!==5)throw Error("Corpus shape");
