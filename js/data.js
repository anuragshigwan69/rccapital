/* RC Capital — catalogue & site content.
   In production this comes from the CMS / API (see proposal.html). Edit CONFIG before launch. */
window.RC = window.RC || {};

RC.CONFIG = {
  brand: "RC Capital",
  tagline: "Build. Protect. Grow.",
  whatsapp: "910000000000",            // TODO: replace with the business WhatsApp number (country code, no +)
  phone: "+91 00000 00000",            // TODO
  email: "hello@rccapital.in",         // TODO
  address: "Office address, City, State — PIN", // TODO
  arn: "ARN-000000",                   // TODO: AMFI registration number
  irdai: "IRDAI licence no. 000000",   // TODO: insurance POSP / broker licence
  gstRate: 0.18,
};

RC.CATEGORIES = [
  { id: "all", label: "All tools" },
  { id: "budget", label: "Budgeting" },
  { id: "life", label: "Couples & life goals" },
  { id: "wealth", label: "Investing & retirement" },
];

/* preview: which mini-dashboard illustration the card renders */
RC.PRODUCTS = [
  {
    id: "pfm", name: "Personal Finance Manager", cat: "budget", price: 1499, mrp: 2499, badge: "Best seller",
    preview: "overview", module: "overview",
    short: "Your whole money picture on one screen: income, spending, savings rate and net worth, updated as you add entries.",
    features: ["Net worth and savings-rate tracker", "Monthly cash-flow chart", "Spending by category", "Printable monthly statement"],
    benefits: "Know where you stand every month without maintaining a spreadsheet.",
  },
  {
    id: "budget", name: "Monthly Budget Manager", cat: "budget", price: 499, mrp: 899,
    preview: "bars", module: "budget",
    short: "Set a limit for each category and see, as the month goes on, how much room is left.",
    features: ["Category limits with progress bars", "Overspend alerts", "Copy last month's budget", "50/30/20 starter template"],
    benefits: "Spend with a plan instead of finding out at month-end.",
  },
  {
    id: "tracker", name: "Income & Expense Tracker", cat: "budget", price: 399, mrp: 699,
    preview: "list", module: "transactions",
    short: "Log every rupee in a few taps, search past entries and export a clean statement any time.",
    features: ["Quick add with categories", "Search and filter by month", "CSV export", "Recurring entries"],
    benefits: "A complete record of your money, ready for tax time.",
  },
  {
    id: "couple", name: "Couple's Financial Dashboard", cat: "life", price: 1999, mrp: 3499, badge: "For two",
    preview: "couple", module: "couple",
    short: "Two logins, one household. Share expenses and goals while each partner keeps their own view.",
    features: ["Two authorised users", "Who-paid-what split", "Shared goals with contributions", "Joint monthly report"],
    benefits: "Money conversations based on the same numbers.",
  },
  {
    id: "wedding", name: "Wedding Budget Planner", cat: "life", price: 799, mrp: 1299,
    preview: "donut", module: "wedding",
    short: "Plan venue, catering, attire, jewellery and more against a single total, and track every advance paid.",
    features: ["14 ready wedding categories", "Planned vs paid tracking", "Vendor notes", "Shareable summary"],
    benefits: "A celebration you remember for the right reasons.",
  },
  {
    id: "home", name: "Dream Home Savings Planner", cat: "life", price: 899, mrp: 1499,
    preview: "home", module: "home",
    short: "Work out the down payment, the monthly saving to reach it, and the EMI you will carry afterwards.",
    features: ["Down-payment target", "Monthly saving required", "Loan EMI preview", "Progress tracker"],
    benefits: "Buy your home on a timeline you can actually keep.",
  },
  {
    id: "invest", name: "Investment Tracking Dashboard", cat: "wealth", price: 1299, mrp: 1999,
    preview: "line", module: "investments",
    short: "Mutual funds, stocks, FDs, PPF and gold in one place, with gains and asset allocation worked out for you.",
    features: ["All asset classes", "Absolute and % returns", "Asset-allocation chart", "SIP log"],
    benefits: "See your whole portfolio without logging into five apps.",
  },
  {
    id: "retire", name: "Retirement Planning Tool", cat: "wealth", price: 999, mrp: 1699,
    preview: "area", module: "retirement",
    short: "Estimate the corpus you need, adjusted for inflation, and the monthly investment that gets you there.",
    features: ["Inflation-adjusted corpus", "Gap analysis", "Required SIP", "Year-by-year projection"],
    benefits: "Retire on your terms with a number you trust.",
  },
  {
    id: "goals", name: "Financial Goal Planner", cat: "wealth", price: 699, mrp: 1199,
    preview: "rings", module: "goals",
    short: "Education, travel, a car, an emergency fund: give each goal a date and see the monthly amount it needs.",
    features: ["Unlimited goals", "Monthly and long-term goals", "Required monthly saving", "Progress rings"],
    benefits: "Turn wishes into dated plans.",
  },
];

RC.PLANS = [
  {
    id: "free", name: "Starter", monthly: 0, annual: 0,
    blurb: "Free calculators and a taste of the dashboard.",
    perks: ["All six calculators", "Income & expense tracker (50 entries)", "Monthly newsletter"],
    tools: ["tracker"],
  },
  {
    id: "essential", name: "Essential", monthly: 199, annual: 1999,
    blurb: "Everything you need to run a monthly budget.",
    perks: ["Personal Finance Manager", "Monthly Budget Manager", "Income & Expense Tracker", "Financial Goal Planner", "Downloadable reports"],
    tools: ["pfm", "budget", "tracker", "goals"],
  },
  {
    id: "premium", name: "Premium", monthly: 399, annual: 3999, featured: true,
    blurb: "Every tool, plus a quarterly review with an RC Capital advisor.",
    perks: ["All 9 digital tools", "Investment and retirement dashboards", "Quarterly 30-min advisor review", "Priority WhatsApp support"],
    tools: ["pfm", "budget", "tracker", "goals", "invest", "retire", "wedding", "home"],
  },
  {
    id: "couple", name: "Couple", monthly: 549, annual: 5499,
    blurb: "Premium for two, with a shared household dashboard.",
    perks: ["Everything in Premium", "Two authorised logins", "Couple's Financial Dashboard", "Joint planning session each year"],
    tools: ["pfm", "budget", "tracker", "goals", "invest", "retire", "wedding", "home", "couple"],
  },
];

RC.SERVICES = [
  {
    id: "equity", name: "Equity services", icon: "chart",
    summary: "Direct equity investing with research-backed guidance and a demat account set up for you.",
    body: "We help you open a demat and trading account, build a long-term equity portfolio around your goals, and review it with you. Recommendations come with the reasoning behind them, and you stay in control of every decision.",
    points: ["Demat and trading account opening", "Long-term portfolio construction", "Periodic portfolio reviews", "IPO and corporate action guidance"],
  },
  {
    id: "mf", name: "Mutual funds & SIP", icon: "growth",
    summary: "Goal-linked SIPs in funds chosen for your risk profile, with regular reviews.",
    body: "Tell us what you are saving for and when. We suggest a mix of funds that suits your risk profile, set up the SIPs, and review the portfolio twice a year so it stays on track as your life changes.",
    points: ["Risk profiling", "Goal-based SIP planning", "Lump-sum and STP strategies", "Half-yearly portfolio review"],
  },
  {
    id: "insurance", name: "Life & health insurance", icon: "shield",
    summary: "The right term and health cover for your family, explained without jargon.",
    body: "We compare policies across insurers, explain exclusions and waiting periods in plain language, and help with claims when you need them. The aim is adequate cover at a fair premium, not the most expensive policy.",
    points: ["Term life cover sizing", "Family floater and top-up health plans", "Policy comparison across insurers", "Claim assistance"],
  },
  {
    id: "tax", name: "Tax planning", icon: "receipt",
    summary: "Old vs new regime comparison and tax-saving investments that also fit your goals.",
    body: "Before the financial year closes, we compare both tax regimes for you, plan deductions that make sense, and choose tax-saving instruments that also serve a goal: ELSS, PPF, NPS, health insurance and more.",
    points: ["Old vs new regime comparison", "Section 80C / 80D / NPS planning", "Capital-gains harvesting", "ITR filing support"],
  },
  {
    id: "loans", name: "Project & business loans", icon: "building",
    summary: "Working capital, project finance and home loans arranged with partner lenders.",
    body: "We prepare your project report, match you with suitable banks and NBFCs, and stay with the application until disbursal. Available for MSMEs, professionals and home buyers.",
    points: ["Project report preparation", "Working capital and term loans", "Home and loan-against-property", "Lender comparison and follow-up"],
  },
  {
    id: "planning", name: "Financial planning & consultation", icon: "compass",
    summary: "A written financial plan for your family, built with an advisor across one or two sessions.",
    body: "We look at your income, expenses, assets, loans and goals together, then give you a written plan: what to save, where to invest, how much cover to hold, and what to do first. Couples can plan together.",
    points: ["Cash-flow and net-worth review", "Goal mapping and priorities", "Written action plan", "Couple's planning sessions"],
  },
];

RC.TESTIMONIALS = [ /* SAMPLE CONTENT — replace with real, consented client reviews before launch */
  { name: "Priya & Karthik S.", city: "Bengaluru", text: "We had separate spreadsheets and different ideas about money. The couple's dashboard gave us one set of numbers, and the planning session gave us a plan we both agreed on.", tag: "Couple plan" },
  { name: "Rahul M.", city: "Pune", text: "I knew I should invest but kept postponing. RC Capital set up three SIPs in one call and explained exactly why each fund was chosen.", tag: "Mutual funds" },
  { name: "Anita D.", city: "Nagpur", text: "The wedding planner kept our families on the same budget. We finished under our total, which nobody believed was possible.", tag: "Wedding planner" },
  { name: "Suresh K.", city: "Nashik", text: "They prepared the project report for my unit expansion and followed up with the bank until the loan was sanctioned.", tag: "Business loan" },
  { name: "Meera J.", city: "Mumbai", text: "The retirement tool showed me the gap clearly. One increase to my SIP and I am back on track.", tag: "Retirement" },
];

RC.FAQ = [
  { q: "Do I need to download anything to use the tools?", a: "No. Every tool runs inside your RC Capital account in the browser, on phone or computer. You can still export your data as CSV or download a PDF report at any time." },
  { q: "How does the couple's account work?", a: "One partner creates a Couple account and invites the other by email. Both log in separately with their own passwords and see the same household: shared expenses, shared goals and a joint report. Each entry shows who added it." },
  { q: "Is my financial data safe?", a: "Your data is encrypted in transit and at rest, access is protected by your password, and we never sell or share your information. We only use it to run your dashboard and, if you ask, to prepare advice." },
  { q: "Can I cancel a subscription?", a: "Yes. Cancel from Subscriptions in your dashboard. You keep access until the end of the period you paid for, and you will not be charged again." },
  { q: "Are the calculators free?", a: "Yes. All six calculators on this site are free to use without an account." },
  { q: "Do you charge for the first consultation?", a: "The first 30-minute consultation is free. If you go ahead with a written financial plan or ongoing advisory, we share the fee in writing before any work begins." },
];

RC.BLOGS = [
  { id: "b1", title: "The 50/30/20 budget, adjusted for Indian households", cat: "Budgeting", mins: 6, date: "2026-11-28",
    excerpt: "Rent, EMIs and family support change the classic split. Here is a version that works when one income supports many.",
    body: "The 50/30/20 rule says half your take-home pay goes to needs, 30% to wants and 20% to savings. In many Indian homes, EMIs and support for parents push needs well past 50%.\n\nStart by listing fixed commitments: rent or home-loan EMI, school fees, insurance premiums and family support. If they exceed 60% of income, treat savings as a fixed bill, even if it is 10% to begin with, and automate it with a SIP on salary day.\n\nReview the split every six months. Each increment is a chance to move a few percentage points from wants to savings without feeling the pinch." },
  { id: "b2", title: "Term insurance: how much cover is enough?", cat: "Insurance", mins: 5, date: "2026-11-14",
    excerpt: "A simple way to size life cover using your income, loans and the goals your family would still need to fund.",
    body: "A common shortcut is 10 to 15 times annual income. A better method adds up what your family would need: outstanding loans, the cost of goals such as children's education, and several years of household expenses, minus investments you already hold.\n\nBuy cover until your dependants are financially independent, usually till 60 or 65. Pure term plans give the most cover per rupee of premium; keep investment and insurance separate." },
  { id: "b3", title: "SIP or lump sum when the market is at a high?", cat: "Investing", mins: 4, date: "2026-10-30",
    excerpt: "Market levels matter less than time in the market. How to deploy a large amount without second-guessing.",
    body: "If you have a regular income, a SIP is the natural route: you invest every month regardless of the market level.\n\nFor a large one-time amount, a Systematic Transfer Plan (STP) moves money from a liquid fund into equity over 6 to 12 months. This reduces the regret of investing everything just before a fall, while keeping the money working.\n\nWhat matters most is staying invested long enough for your goal; for equity that means five years or more." },
];
