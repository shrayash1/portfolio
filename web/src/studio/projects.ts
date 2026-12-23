// Every fact here comes from the résumé, the previous portfolio, the stores or this repository. TODO holds what only
// Shrayash can fill in: it shows while developing, and the build leaves it out.
export type Kind = "Learning games" | "Action and board games" | "Apps" | "Worlds and prototypes";
export type Case = {
  problem?: string; goals?: string[]; flow: { title: string; note?: string; steps: [string, string][]; parts?: [string, string[]] };
  approach?: string[]; hard?: [challenge: string, solution: string][]; results: string[];
};
export type Project = {
  id: string; name: string; kind: Kind; type: string; when: string; line: string; role: string; did: string[]; tech: string[];
  links: [string, string][]; img?: string; alt?: string; shots?: [string, string][]; video?: string; study?: Case;
};

const LEAD = "Game Developer and Team Lead";
export const PROJECTS: Project[] = [
  {
    id: "the-journey", name: "The Journey", kind: "Worlds and prototypes", type: "3D story game", when: "Independent, 2026",
    line: "My life so far as a 3D game, from school in Kathmandu to Maryland. Eight chapters, played in the browser with nothing to install.",
    role: "Creator: story, direction and development, built with AI coding tools",
    did: ["Wrote the story from my own life and chose its eight chapters.", "Directed the look, the places and the characters, and supplied the photos and videos inside it.", "Developed it in TypeScript with AI coding tools, testing and correcting it round after round."],
    tech: ["TypeScript", "React", "three.js", "WebGL", "Vite", "Vitest"], links: [["Play it", "world.html"]],
    img: "img/work-journey-street.webp", alt: "The Journey: a schoolboy walks down a Kathmandu street under prayer flags, past a street dog",
    shots: [["img/work-journey-title.webp", "The title card of chapter one, School Days"], ["img/work-journey-trail.webp", "Chapter five: the trail towards Api Base Camp"], ["img/work-journey-class.webp", "Chapter eight: a Software Design and Management class"]],
    study: {
      problem: "A résumé lists places and dates. It can't show what any of it felt like, or prove that I can build a world. I wanted visitors to walk through the story instead of reading it.",
      goals: ["Run in a normal browser, on a laptop or a phone.", "Make Nepal look like Nepal.", "Let the story finish even if a player skips every side activity.", "Use only original or properly licensed models."],
      flow: { title: "How a chapter reaches the screen", note: "Each chapter is its own piece of data and scenery. The engine doesn't know which one it is running.",
        steps: [["Chapter", "Objectives, people, places"], ["Engine", "Loop, movement, cars, pathfinding"], ["Store", "What the player has done"], ["Interface", "React HUD, map, mini games"]],
        parts: ["Model pipeline", ["Free model kits", "Converter script", "Compressed 3D files", "Shared, repeated instances"]] },
      approach: ["Build one chapter end to end first, then reuse its engine for the other seven.", "Keep chapters as data, so a new one doesn't change the engine.", "Cover the rules with automated tests, and check the look by eye in screenshots."],
      hard: [
        ["Phones can't draw what a laptop can.", "A Lite mode with a hard budget: at most 150 draw calls and 600,000 triangles per chapter. Models are merged, repeated ones are drawn together, and far ones are dropped."],
        ["The animations were made for a different skeleton than my characters.", "Movement is transferred from one skeleton to the other while the game loads, so one set of clips works for everyone."],
        ["Physics and pathfinding are heavy to download.", "They load only on devices that can use them. Phones never fetch them."],
      ],
      results: ["Live, with all eight chapters playable.", "Ends where my story is now: Maryland, 2024 to today."],
    },
  },
  {
    id: "kidsage", name: "KidSage", kind: "Learning games", type: "Math learning game", when: "DarkMatter Production, 2024",
    line: "Tashi, a friendly yeti, helps a village by solving shape and math quests. 1,000+ downloads on Google Play.",
    role: LEAD, did: ["Built the quest, inventory and shop systems.", "Made the animation and sound.", "Designed the UI and UX."],
    tech: ["Unity", "C#", "Figma", "Miro"], links: [["App Store", "https://apps.apple.com/us/app/kidsage/id6736458717"], ["Google Play", "https://play.google.com/store/apps/details?id=com.Darkmatter.kidsage"]],
    img: "img/kidsage.jpg", alt: "KidSage cover art: two children flying a red propeller plane",
    study: {
      problem: "Practising math can feel like a test. KidSage puts it inside an adventure, where a right answer helps someone.",
      goals: ["Teach shapes and math through quests.", "Give each solved problem a place in the story."],
      flow: { title: "How it plays", steps: [["Quest", "The village needs help"], ["Puzzle", "A shape or math problem"], ["Solve", "The player works it out"], ["Help", "Tashi helps the village"]], parts: ["What I built", ["Quests", "Inventory", "Shop", "Animation", "Sound", "UI and UX"]] },
      approach: ["Figma and Miro for the design work, Unity and C# for the game."],
      results: ["On the App Store since October 2024, and on Google Play.", "1,000+ downloads on Google Play (seen December 2026)."],
    },
  },
  {
    id: "kidsage-colorbook", name: "KidSage Colorbook", kind: "Learning games", type: "Coloring game", when: "DarkMatter Production",
    line: "A coloring book for young children, in the KidSage series.",
    role: "Development lead", did: ["Led development.", "Built the whole game mechanism, end to end."],
    tech: ["Unity", "C#"], links: [["App Store", "https://apps.apple.com/app/kidsage-colorbook/id6775496904"], ["Google Play", "https://play.google.com/store/apps/details?id=com.Darkmatter.Colorbook"]],
    img: "img/kidsage-colorbook.jpg", alt: "KidSage Colorbook cover art: a red panda holding a paintbrush",
    study: {
      goals: ["Let small children draw freely.", "Teach shapes through guided tracing."],
      flow: { title: "How it plays", steps: [["Choose", "Free drawing or tracing"], ["Draw", "Colors, brushes, stickers"], ["Finish", "Save it to the gallery"]] },
      results: ["Published on the App Store in June 2026, and on Google Play."],
    },
  },
  {
    id: "cut-log", name: "Cut Log", kind: "Apps", type: "Fitness app", when: "Independent, 2026",
    line: "A food and weight log for getting fit. Take a photo of your plate and AI names each item and estimates its calories and protein.",
    role: "Creator: idea and direction, built with AI coding tools",
    did: ["Turned a photo of a plate into a list of foods whose calories, protein, carbs, fat and fiber you can edit before saving.", "Added weight, waist, steps and gym days, with a progress chart and a 14-day history.", "Added a coach chat that reads the log and the targets but can't change them.", "Packaged it as an Android app that builds itself on GitHub."],
    tech: ["JavaScript", "HTML and CSS", "Claude, Gemini and OpenAI APIs", "Capacitor", "GitHub Actions"],
    links: [["Get it for Android", "https://github.com/shrayash1/Cut_Log/releases/tag/apk-latest"], ["See the code", "https://github.com/shrayash1/Cut_Log"]],
    img: "img/work-cutlog.webp", alt: "Three Cut Log screens with sample numbers: today's food, weight progress and steps",
    study: {
      problem: "Typing in every item of a home-cooked plate is slow, and a log only helps if you keep it.",
      goals: ["Log a whole meal from one photo.", "Let the person correct any number.", "Keep the log on the phone."],
      flow: { title: "From plate to log", steps: [["Photo", "The plate, with a note if needed"], ["AI", "Names each item, estimates the numbers"], ["Check", "Fix a number, or say what is wrong"], ["Log", "Daily meters, chart and history"]] },
      approach: ["One page in one narrow column, made for a phone.", "The AI sits behind one small layer, so Claude, ChatGPT, Gemini or another compatible service can be used.", "The person's own AI key stays on the phone and goes only to the service they pick."],
      hard: [
        ["A new AI answer could undo a number you had corrected.", "Numbers fixed by hand are kept, unless your next message changes them."],
        ["An update had to install over the old app without losing the log.", "The build is set up to sign every version with one saved key and to raise the version number each time."],
      ],
      results: ["Android build ready to download, made automatically from the source.", "An iPhone version in SwiftUI is written but not built yet."],
    },
  },
  {
    id: "super-world-saga", name: "Super World Saga", kind: "Action and board games", type: "Platform runner", when: "Neo Digital, 2022–23",
    line: "A platform runner with a jetpack twist, across 24 levels. My first published game.",
    role: "Game Developer", did: ["Gameplay programming.", "Game design and level design.", "Testing and release."],
    tech: ["Unity", "C#", "Android"], links: [["Watch on YouTube", "https://www.youtube.com/watch?v=6bCW7ueh8qU"]], video: "6bCW7ueh8qU",
    img: "img/super-world-saga.jpg", alt: "Super World Saga cover art",
    study: {
      goals: ["Add a jetpack to a familiar kind of runner.", "Take a game from idea to release."],
      flow: { title: "From idea to release", steps: [["Design", "Runner plus jetpack"], ["Levels", "24 of them"], ["Build", "Gameplay in Unity and C#"], ["Test", "Play, find, fix"], ["Release", "Android"]] },
      results: ["My first published game.", "A player recorded a full run through all 24 levels."],
    },
  },
  {
    id: "spell-splatter", name: "Spell-Splatter", kind: "Learning games", type: "Spelling game", when: "Danson Solutions, 2023",
    line: "Shoot the balloons that carry the right letters, and spell the answer.",
    role: LEAD, did: ["Came up with the idea.", "Designed the game.", "Made the balloon-pop and goo-splat animations."],
    tech: ["Unity", "C#", "WebGL"], links: [["Danson games", "https://site.chimpvine.com"]],
    img: "img/spell-splatter.jpg", alt: "Spell-Splatter cover art",
    study: {
      goals: ["Turn spelling into something you aim at.", "Run in a web browser."],
      flow: { title: "How it plays", steps: [["Read", "Work out the answer"], ["Aim", "Find its letters on the balloons"], ["Pop", "The balloon bursts into goo"], ["Spell", "Complete the word"]] },
      results: ["Shipped as a web game at Danson Solutions."],
    },
  },
  {
    id: "frog-jump", name: "Frog Jump", kind: "Learning games", type: "Learning game", when: "Danson Solutions, 2023",
    line: "Hop the frog onto the leaf with the correct answer, while day turns to night.",
    role: LEAD, did: ["Built the frog's movement and animation.", "Added the sound.", "Made the day and night cycle."],
    tech: ["Unity", "C#", "WebGL"], links: [["Danson games", "https://site.chimpvine.com"]],
    img: "img/frog-jump.jpg", alt: "Frog Jump cover art",
    study: {
      flow: { title: "How it plays", steps: [["Question", "Each leaf holds an answer"], ["Choose", "Pick a leaf"], ["Hop", "The frog jumps to it"]], parts: ["What I built", ["Movement", "Animation", "Sound", "Day and night"]] },
      results: ["Shipped as a web game at Danson Solutions."],
    },
  },
  // no picture yet: these sit in the index below the large ones
  { id: "ludo-super", name: "Ludo Super", kind: "Action and board games", type: "Board game", when: "Neo Digital, 2022–23", line: "Digital Ludo for Android.", role: "Game Developer", did: ["Pawn pathing.", "Dice rolling, its animation and the random number generator.", "Board selection menus."], tech: ["Unity", "C#", "Android"], links: [] },
  { id: "nimble-noggins", name: "Nimble Noggins", kind: "Learning games", type: "Toddler mini games", when: "Neo Digital, 2022–23", line: "A collection of small games for toddlers.", role: "Game Developer", did: ["Made about eight of its games, including drawing, coloring, counting and matching."], tech: ["Unity", "C#", "Mobile"], links: [] },
  { id: "vidhyas-adventure", name: "Vidhya's Adventure", kind: "Learning games", type: "Farming narrative", when: "Danson Solutions, 2023", line: "A farming game with a story about Nepali culture.", role: LEAD, did: ["Developed the farming mechanics.", "Built the tool interactions."], tech: ["Unity", "C#", "Figma"], links: [] },
  { id: "two-player-football", name: "2 Player Football", kind: "Action and board games", type: "Local multiplayer", when: "Neo Digital, 2022–23", line: "A quick football game for two people on one phone.", role: "Game Developer", did: ["Designed, built, tested and released it."], tech: ["Unity", "C#", "Android"], links: [] },
  { id: "pocket-wilds", name: "Pocket Wilds", kind: "Worlds and prototypes", type: "Pixel monster survivor", when: "Independent, 2026", line: "Pick a fire, water or grass partner, learn moves, evolve, and outlast the wild hordes.", role: "Creator, built with AI coding tools", did: ["Directed and developed it, and published it on this site."], tech: ["JavaScript", "three.js"], links: [["Play it", "https://shrayash.com.np/pocket-wilds/"]] },
  { id: "horse-racing", name: "Horse race prototype", kind: "Worlds and prototypes", type: "Betting game prototype", when: "DarkMatter Production, 2024", line: "A prototype of a horse race betting game.", role: LEAD, did: ["Coded, prototyped and tested its features.", "Trained interns as team lead."], tech: ["Unity", "C#"], links: [] },
  { id: "rally-racer", name: "Rally Racer", kind: "Worlds and prototypes", type: "Racing prototype", when: "Independent, 2021", line: "A racing game prototype.", role: "Developer", did: ["Built the prototype in Unity and C#."], tech: ["Unity", "C#"], links: [] /* the repository holds no game code yet */ },
  { id: "bot-runner", name: "Bot Runner", kind: "Worlds and prototypes", type: "Endless runner", when: "Independent", line: "An endless runner for desktop.", role: "Developer", did: ["Built the game in Unity and C#."], tech: ["Unity", "C#", "Desktop"], links: [] },
];
export const KINDS: Kind[] = ["Learning games", "Action and board games", "Apps", "Worlds and prototypes"];
export const ALSO = "Also shipped at Danson Solutions: Arithmetica, Wack-a-Rat, Rhythm Game and Multi-Brawl.";

export const TODO: Record<string, string[]> = import.meta.env.DEV ? {
  "the-journey": ["What you learned from making it, in your own words.", "Check the role line: it says AI coding tools were used."],
  "cut-log": ["Check the role line: it says AI coding tools were used.", "The problem and what you learned, in your own words."],
  "kidsage": ["The hardest problem you hit, and how you solved it.", "How the quest, inventory and shop systems connect in the code.", "Team size, and what you learned.", "Two or three large screenshots (the cover is only 400 pixels wide)."],
  "kidsage-colorbook": ["The problem it set out to solve.", "How the coloring works in the code (fill, brush, saving).", "Challenges, solutions, and what you learned.", "Your dates on it: the store says June 2026, your résumé ends at DarkMatter in December 2024.", "Large screenshots."],
  "super-world-saga": ["The problem or idea behind the jetpack.", "Challenges, solutions, and what you learned.", "A store link, if it is still published.", "Large screenshots."],
  "spell-splatter": ["The classroom problem it answered.", "Challenges, solutions, and what you learned.", "A direct link to the game (the current one opens the studio's home page).", "Large screenshots."],
  "frog-jump": ["The problem and objectives.", "Challenges, solutions, and what you learned.", "A direct link to the game.", "Large screenshots."],
  "ludo-super": ["The Google Play page is gone. A new link, or leave it out.", "A screenshot."],
  "nimble-noggins": ["The Google Play page is gone. A new link, or leave it out.", "A screenshot."],
  "vidhyas-adventure": ["A link and a screenshot."],
  "two-player-football": ["The Google Play page is gone. A new link, or leave it out.", "A screenshot."],
  "pocket-wilds": ["A screenshot."],
  "horse-racing": ["A screenshot, if you are allowed to show it."],
  "rally-racer": ["The repository holds only Unity project files, no game code. Add the Assets folder before a recruiter opens it."],
  "bot-runner": ["The download link is dead. Upload the build again.", "A screenshot."],
} : {};
