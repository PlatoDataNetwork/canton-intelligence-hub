export type Program = {
  id: string; project: string; title: string; summary: string; category: string;
  reward: string; status: "Active" | "Ongoing" | "Upcoming" | "Ended"; deadline?: string;
  operator: string; website: string; url: string; registry?: string;
  eligibility: string; steps: string[]; about: string; featured?: boolean;
};

// Curated listings point only at official program pages; details are summarised, not copied.
export const PROGRAMS: Program[] = [
  { id: "featured-app-rewards", project: "Canton Network", title: "Featured App Rewards", featured: true,
    summary: "Apps that drive real activity on the Canton Network can earn Canton Coin through the network's featured application reward mechanism.",
    category: "Canton Network", reward: "Canton Coin (activity-based)", status: "Ongoing", operator: "Global Synchronizer Foundation",
    website: "https://www.canton.network", url: "https://www.canton.network", eligibility: "Applications deployed on the Global Synchronizer and approved as featured apps.",
    steps: ["Build and deploy an application on Canton.", "Apply for featured app status through the official process.", "Earn rewards as your app records activity."],
    about: "Canton Network is a public, permissioned blockchain network for regulated financial institutions." },
  { id: "validator-rewards", project: "Canton Network", title: "Validator Liveness Rewards",
    summary: "Node operators running a Canton validator can earn Canton Coin for keeping their node live and participating in the network.",
    category: "On-Chain", reward: "Canton Coin", status: "Ongoing", operator: "Global Synchronizer Foundation",
    website: "https://www.canton.network", url: "https://docs.dev.sync.global", eligibility: "Operators of an onboarded Canton validator node.",
    steps: ["Read the validator documentation.", "Get sponsored and onboard your node.", "Keep the node live to accrue rewards."],
    about: "The Global Synchronizer is the shared infrastructure that connects Canton applications." },
  { id: "daml-fundamentals", project: "Digital Asset", title: "Daml Fundamentals Certification",
    summary: "Learn Daml smart contract development through Digital Asset's free courses and earn a recognised developer certification.",
    category: "Learn & Earn", reward: "Certification", status: "Ongoing", operator: "Digital Asset",
    website: "https://www.digitalasset.com", url: "https://www.digitalasset.com/developers", eligibility: "Open to anyone.",
    steps: ["Sign up for the Daml learning portal.", "Complete the fundamentals course.", "Pass the exam to earn the certificate."],
    about: "Digital Asset created Daml and the Canton protocol." },
  { id: "build-on-canton", project: "Digital Asset", title: "Build on Canton with Daml", featured: true,
    summary: "Developer resources, quickstarts and support for teams shipping their first application on the Canton Network.",
    category: "Developer", reward: "Developer support", status: "Ongoing", operator: "Digital Asset",
    website: "https://www.digitalasset.com", url: "https://docs.digitalasset.com", eligibility: "Developers and teams building on Canton.",
    steps: ["Open the Canton developer docs.", "Run the quickstart locally.", "Deploy to DevNet and join the community channels."],
    about: "Digital Asset created Daml and the Canton protocol." },
  { id: "canton-community", project: "Canton Network", title: "Canton Community Contributions",
    summary: "Join the open Canton community — contribute to discussions, events and ecosystem resources.",
    category: "Community", reward: "Recognition", status: "Ongoing", operator: "Canton Network",
    website: "https://www.canton.network", url: "https://www.canton.network/ecosystem", eligibility: "Open to anyone.",
    steps: ["Visit the ecosystem page.", "Join the official community channels.", "Contribute and share."],
    about: "Canton Network is a public, permissioned blockchain network for regulated financial institutions." },
  { id: "cctools-earn", project: "CCTools", title: "Canton Earn Opportunities",
    summary: "A community index of ways to earn across Canton applications, tracked by CCTools.",
    category: "Incentives", reward: "Varies by program", status: "Active", operator: "CCTools",
    website: "https://cctools.network", url: "https://cctools.network/earn", eligibility: "Varies by listed program.",
    steps: ["Open the CCTools Earn page.", "Pick a program.", "Follow that operator's official instructions."],
    about: "CCTools is a community toolkit and directory for the Canton ecosystem." },
];

export const CATEGORIES = ["All Programs", "Canton Network", "Learn & Earn", "Community", "On-Chain", "Developer", "Incentives"];

const KEY = "rewards-watchlist";
export type Saved = Record<string, "saved" | "interested" | "participated">;
export function readSaved(): Saved { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch { return {}; } }
export function writeSaved(s: Saved) { localStorage.setItem(KEY, JSON.stringify(s)); window.dispatchEvent(new Event(KEY)); }
