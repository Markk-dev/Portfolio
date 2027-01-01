export const site = {
  url: "https://markdevv.vercel.app",
  name: "Mark Vincent Madrid",
  short: "Mark Vincent",
  role: "Full-Stack Developer",
  email: "markvincent.dev@gmail.com",
  github: "Markk-dev",
  resume: "/resume/Mark-Vincent-Madrid-Resume.pdf",
  description:
    "Mark Vincent Madrid is a full-stack developer from Quezon, Philippines, building web platforms with Next.js, React, TypeScript and Django.",
};

export const socials = [
  { label: "github", href: "https://github.com/Markk-dev" },
  { label: "linkedin", href: "https://www.linkedin.com/in/mark-vincent-madrid-242929318/" },
  { label: "instagram", href: "https://www.instagram.com/mark.devv/" },
  { label: "facebook", href: "https://www.facebook.com/markvincent.madrid.5/" },
];

export type ProjectBadge = { label: string; solid?: boolean };
export type ProjectAward = { title: string; subtitle: string };
export type Project = { id: string; name: string; kind: string; line: string; tags: string[]; badges: ProjectBadge[]; award?: ProjectAward; year: string; stack: string[]; url?: string };

// The first three are the fanned cards on the home page: centre, right, left.
export const projects: Project[] = [
  { id: "musubi", name: "Musubi", kind: "Agent memory", line: "Project memory for coding agents that keeps rules, decisions and fixes across context resets.", tags: ["Latest", "Open source"], badges: [{ label: "New", solid: true }, { label: "Agent Skill" }], year: "2026", stack: ["Node.js", "JavaScript", "CLI", "Agent Skills"], url: "https://musubidev.vercel.app" },
  { id: "easecan", name: "Easecan", kind: "Exam grading", line: "Prints answer sheets from a Word exam, then grades them through a phone camera.", tags: ["Works offline"], badges: [{ label: "New", solid: true }, { label: "Tool" }], year: "2026", stack: ["Next.js", "TypeScript", "Computer vision", "PWA"], url: "https://easecandev.vercel.app" },
  { id: "casttalk", name: "CastTalk", kind: "AI meetings", line: "Video meetings with live captions, an assistant in the call and a recap afterwards.", tags: ["AI", "Video"], badges: [{ label: "Meetings" }], year: "2026", stack: ["Next.js", "Supabase", "Clerk", "Stream"], url: "https://casttalkai.vercel.app" },
  { id: "brewcode", name: "BrewCode", kind: "POS and ordering", line: "Counter sales, live orders and online payments for small businesses.", tags: ["Point of sale", "Payments"], badges: [{ label: "POS" }], year: "2025", stack: ["Next.js", "Appwrite", "Xendit", "Tailwind CSS"], url: "https://brewcodeworks.vercel.app" },
  { id: "hyver", name: "Hyver", kind: "Community and marketplace", line: "Servers, voice calls and a marketplace for skilled workers. I led development at Nyvora.", tags: ["Lead developer", "Internship"], badges: [{ label: "Community" }], award: { title: "Lead Developer", subtitle: "Nyvora · 2026" }, year: "2026", stack: ["Django", "React", "Supabase", "Daily.co"], url: "https://hyver.vercel.app" },
  { id: "temet", name: "Temet", kind: "Team workspace", line: "Tasks, files, a shared canvas and an AI assistant in one workspace. My capstone.", tags: ["2nd place", "Capstone"], badges: [{ label: "Productivity" }], award: { title: "Research Award", subtitle: "2nd Place · 2026" }, year: "2025", stack: ["Next.js", "Hono", "Appwrite", "Liveblocks"], url: "https://temetdev.vercel.app" },
  { id: "solaris", name: "Solaris", kind: "AI chat", line: "One chat for conversation, reasoning and questions about your documents.", tags: ["Open-source LLMs"], badges: [{ label: "AI Chat" }], year: "2025", stack: ["Next.js", "Python", "Flask", "OpenRouter"] },
];

export type Job = { period: string; year: string; role: string; place: string; mark: string; line: string; stack: string[] };

export const jobs: Job[] = [
  { period: "Aug 2026 to present", year: "2026", role: "Administrative Assistant and Sole Developer", place: "St. Anne College Lucena, Inc.", mark: "SA", line: "I handle administrative work for our cluster, and I am its only developer.", stack: [] },
  { period: "Feb to Jun 2026", year: "2026", role: "Lead Developer (Intern)", place: "Nyvora IT Solutions", mark: "NY", line: "Led Hyver over 600 hours and improved its call performance by about 80%.", stack: ["Django", "React", "Supabase", "Daily.co", "Upstash"] },
  { period: "2024 to 2025", year: "2024", role: "Freelance Software Developer", place: "Self-employed", mark: "FR", line: "Delivered more than six projects for small businesses, schools and private clients.", stack: ["Next.js", "Laravel", "Appwrite", "MySQL", "Figma"] },
  { period: "Nov 2023 to 2024", year: "2023", role: "UI/UX Designer", place: "Niflheim Management", mark: "NM", line: "Set up the design system and mentored the design interns.", stack: ["Figma", "Framer", "Photoshop", "Illustrator"] },
];

export const education = { period: "2022 to 2026", degree: "BS in Information Technology", place: "St. Anne College Lucena", mark: "IT" };

export const stack = [
  { group: "Languages", items: ["TypeScript", "JavaScript", "Python", "PHP", "SQL"] },
  { group: "Frontend", items: ["React", "Next.js", "Tailwind CSS", "HTML5 Canvas", "PWA"] },
  { group: "Backend", items: ["Node.js", "Express", "Hono", "Django", "Flask", "Laravel", "CodeIgniter"] },
  { group: "Data", items: ["PostgreSQL", "MySQL", "MongoDB", "Supabase", "Appwrite", "Redis"] },
  { group: "AI & Agents", items: ["Claude Code", "Codex", "Agent Skills", "OpenRouter", "Computer Vision"] },
  { group: "Design and tools", items: ["Figma", "Framer", "Git", "Vercel"] },
];

export const headlineStack = ["TypeScript", "React", "Next.js", "Python", "Django", "Laravel", "PostgreSQL", "Supabase", "Appwrite", "Tailwind CSS", "Claude Code", "Codex", "Figma"];

export type AchievementAward = { title: string; subtitle?: string };
export type Achievement = {
  id: string;
  title: string;
  note: string;
  date: string;
  place: string;
  size: [number, number];
  awards?: AchievementAward[];
};

// `size` is the photo in public/gallery/<id>.webp. Photos are never cropped.
export const achievements: Achievement[] = [
  { id: "summit", title: "Best Research Presenter", note: "2nd place, SACLI Research Summit", date: "May 2026", place: "St. Anne College Lucena", size: [1600, 902] },
  {
    id: "graduation",
    title: "BSIT Graduation",
    note: "BS in Information Technology · 6 honors & awards",
    date: "Jul 2026",
    place: "St. Anne College Lucena",
    size: [1600, 900],
    awards: [
      { title: "Digital Art and\nDesign Award" },
      { title: "Exemplary Performance\nin Programming" },
      { title: "SACLI Research Summit", subtitle: "2nd Place" },
      { title: "Outstanding IT\nEducation Award" },
      { title: "Exemplary Performance\nin Capstone" },
      { title: "Service Hero Award" },
    ],
  },
  { id: "hackathon", title: "OpenIT Codefest", note: "Weather alert system in 20 hours", date: "Nov 2025", place: "OpenIT Lucena", size: [1600, 1009] },
  { id: "hack4gov", title: "DICT Hack4Gov", note: "8th of 16 teams, regional", date: "Oct 2025", place: "Malvar, Batangas", size: [940, 708] },
  { id: "defense", title: "Capstone defended", note: "Temet, a workspace for teams", date: "Dec 2025", place: "St. Anne College Lucena", size: [1600, 900] },
  { id: "scratch", title: "Scratch in Action", note: "Speaker for first-year IT students", date: "Jul 2025", place: "St. Anne College Lucena", size: [1456, 1456] },
  { id: "workshop", title: "Basic Coding Workshop", note: "Speaker for senior high school", date: "Feb 2025", place: "St. Anne College Lucena", size: [1600, 1002] },
];

export type Testimonial = { id: string; name: string; role: string; tag: string; quote: string; href?: string; hrefLabel?: string };

export const testimonials: Testimonial[] = [
  {
    id: "andrew",
    name: "Andrew Chornyy",
    role: "CEO & Founder, Plerdy",
    tag: "Review",
    quote: "A great example of a developer website. Everything is clear, smart UX approach.",
    href: "https://www.facebook.com/reel/1071876932094971/",
    hrefLabel: "Watch clip",
  },
  {
    id: "mikko",
    name: "Mikko Pomentil",
    role: "Internship Mentor, Nyvora",
    tag: "Mentorship",
    quote: "Creative in how he thinks through problems, yet logical and straightforward in execution. Attentive to every detail and quick to take ownership — the kind of engineer who naturally models what a lead developer should be.",
  },
];
