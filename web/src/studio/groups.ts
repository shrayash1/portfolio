// Every skill here is on the résumé, in the previous portfolio, or visible in public code. `at` is where a visitor can check it:
// a project on this page (its id) or a link. A skill without one is shown as such, never rated.
export type Skill = { name: string; note: string; at?: (string | [label: string, url: string])[] };
export type Group = { name: string; line: string; skills: Skill[] };

const TREK: [string, string] = ["Trek app on GitHub", "https://github.com/shrayash1/Web_Services-trek_app-"];
const CERT = "Certificate: Startup School, Google for Startups, December 2025.";

export const GROUPS: Group[] = [
  { name: "Software Development", line: "C# and Unity are where I do my professional work. I use other languages in my own projects.", skills: [
    { name: "C#", note: "My main language. Every Unity game I have shipped is written in it.", at: ["kidsage", "super-world-saga", "spell-splatter"] },
    { name: "Unity", note: "My main engine, from first prototype to store release.", at: ["kidsage", "kidsage-colorbook", "ludo-super"] },
    { name: "Gameplay systems", note: "Quests, inventory, shops, pawn movement and farming tools.", at: ["kidsage", "ludo-super", "vidhyas-adventure"] },
    { name: "Python", note: "A trek web app: accounts, a list of treks, and pages to add, edit and delete them.", at: [TREK] },
    { name: "TypeScript", note: "The language of my browser game, developed with AI coding tools.", at: ["the-journey"] },
    { name: "JavaScript", note: "Browser games with three.js and a fitness app, developed with AI coding tools.", at: ["pocket-wilds", "cut-log"] },
    { name: "C++", note: "Part of my language set. My shipped games use C#." },
    { name: "Java", note: "Part of my language set. My shipped games use C#." },
    { name: "Object-oriented programming", note: "How I structure game code: small parts with one job each." },
    { name: "Debugging and testing", note: "Finding, fixing and retesting, before and after release.", at: ["super-world-saga", "the-journey"] },
    { name: "Prompt engineering", note: "Giving AI tools clear goals, rules, references and checks. " + CERT, at: ["the-journey", "cut-log"] },
    { name: "AI-assisted development", note: "Directing AI coding tools: I set the design and the rules, review what comes back, and send it back until it is right.", at: ["the-journey"] },
    { name: "Code optimization", note: "Keeping a 3D world light enough for a phone.", at: ["the-journey"] },
  ] },
  { name: "Software Architecture and System Design", line: "Studied in my Master's in Software Design and Management, and practised by building systems that have to work together.", skills: [
    { name: "Software design", note: "The subject of my Master's at Washington University of Science and Technology." },
    { name: "Modular game systems", note: "Quest, inventory and shop systems built for one game.", at: ["kidsage"] },
    { name: "Content kept as data", note: "Each chapter is its own data, so adding one doesn't change the engine.", at: ["the-journey"] },
    { name: "Performance budgets", note: "Hard limits on what each scene may draw, decided before building it.", at: ["the-journey"] },
    { name: "Multiplayer networking", note: "Photon, and Unity's Relay, Lobby and Netcode for GameObjects." },
    { name: "REST APIs", note: "Register, log in with a token, then list and add treks from another app.", at: [TREK] },
    { name: "Client and server web apps", note: "Pages, sessions and a database behind a small Flask server.", at: [TREK] },
  ] },
  { name: "Project and Product Management", line: "I have led small teams at two studios, trained interns, and taken products from an idea to the app stores.", skills: [
    { name: "Team leadership", note: "Team lead at DarkMatter Production and Danson Solutions.", at: ["kidsage-colorbook"] },
    { name: "Mentoring interns", note: "Trained and mentored interns at both studios.", at: ["horse-racing"] },
    { name: "Project management", note: "Studied in my Master's, practised as a team lead. I plan with Trello and Miro." },
    { name: "Requirements", note: "Turning what is asked for into something a team can build." },
    { name: "Prototyping", note: "Testing an idea in rough form before spending time on it. " + CERT, at: ["horse-racing", "rally-racer"] },
    { name: "Quality assurance", note: "Tested and released four games at Neo Digital.", at: ["super-world-saga"] },
    { name: "Store releases", note: "Games published on the App Store and Google Play.", at: ["kidsage", "kidsage-colorbook"] },
  ] },
  { name: "Database and Data Technologies", line: "My smallest group, and an honest one: a web app on MySQL, and the data that games run on.", skills: [
    { name: "MySQL", note: "Users, treks and day-by-day itineraries, read and written from Python.", at: [TREK] },
    { name: "SQL", note: "Queries that select, insert, update and delete, with values passed separately from the query.", at: [TREK] },
    { name: "Game data", note: "Chapters, objectives and characters described as structured data.", at: ["the-journey"] },
    { name: "Saved progress", note: "Finished chapters, photos and finds, kept in the player's own browser.", at: ["the-journey"] },
    { name: "Asset pipelines", note: "Scripts that convert and compress 3D models for the web, built with AI coding tools.", at: ["the-journey"] },
  ] },
  { name: "Tools and Platforms", line: "What I open on a working day, and where the finished work runs.", skills: [
    { name: "Unity", note: "My main engine, from first prototype to store release.", at: ["kidsage", "kidsage-colorbook", "ludo-super"] },
    { name: "Unreal Engine", note: "Part of my toolkit. My published games use Unity." },
    { name: "Git and GitHub", note: "Version control for my own projects.", at: [["GitHub profile", "https://github.com/shrayash1"]] },
    { name: "Unity Version Control", note: "Version control for Unity projects." },
    { name: "Photon", note: "Multiplayer for Unity games." },
    { name: "Android", note: "Games released on Google Play.", at: ["kidsage", "kidsage-colorbook"] },
    { name: "iOS", note: "Games released on the App Store.", at: ["kidsage", "kidsage-colorbook"] },
    { name: "WebGL", note: "Games that run in a browser, in Unity and in three.js.", at: ["spell-splatter", "frog-jump", "the-journey"] },
    { name: "React and three.js", note: "Behind my browser game, developed with AI coding tools.", at: ["the-journey"] },
    { name: "Claude Code", note: "The AI coding tool behind my browser game and this site.", at: ["the-journey"] },
    { name: "Figma", note: "Interface design before it goes into the engine.", at: ["kidsage"] },
    { name: "Trello", note: "Planning and tracking work." },
    { name: "Miro", note: "Mapping ideas out before building.", at: ["kidsage"] },
  ] },
  { name: "Design and Problem Solving", line: "I design what I build: the rules, the levels, the screens, and often the art and sound too.", skills: [
    { name: "Game design", note: "Spell-Splatter was my idea and my design.", at: ["spell-splatter", "super-world-saga"] },
    { name: "Level design", note: "24 levels for my first published game.", at: ["super-world-saga"] },
    { name: "Prompt engineering", note: "Giving AI tools clear goals, rules, references and checks. " + CERT, at: ["the-journey", "cut-log"] },
    { name: "UI and UX", note: "Interfaces that children can use.", at: ["kidsage"] },
    { name: "Prototyping", note: "Testing an idea in rough form before spending time on it. " + CERT, at: ["horse-racing", "rally-racer"] },
    { name: "Animation", note: "Balloon pops, goo splats and a jumping frog.", at: ["spell-splatter", "frog-jump"] },
    { name: "Sound integration", note: "Sound for learning games.", at: ["kidsage", "frog-jump"] },
    { name: "Figma", note: "Interface design before it goes into the engine.", at: ["kidsage"] },
    { name: "Vector art and painting", note: "Digital art, sketches and paint on canvas, made by me." },
  ] },
];

/** The rows the labels wrapped into. Labels in a row sit up to 24px apart in height; rows are at least 58px apart. */
export function rows(at: { y: number }[]): number[][] {
  const out: number[][] = [];
  at.forEach((p, i) => { if (!i || p.y - at[i - 1].y > 40) out.push([]); out[out.length - 1].push(i); });
  return out;
}

/** Which skills to join, from where their labels landed on screen: neighbours in a row, and each row's ends to the row below. */
export function links(at: { x: number; y: number }[]): [number, number][] {
  const all = rows(at), out: [number, number][] = [];
  all.forEach((row, r) => {
    for (let k = 1; k < row.length; k++) out.push([row[k - 1], row[k]]);
    const below = all[r + 1];
    if (below) for (const end of new Set([row[0], row[row.length - 1]])) out.push([end, below.reduce((a, b) => (Math.abs(at[b].x - at[end].x) < Math.abs(at[a].x - at[end].x) ? b : a))]);
  });
  return out;
}
