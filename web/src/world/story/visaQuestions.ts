// Ch.7's visa interview: twenty student-visa style questions. The best answer in each is honest, specific and consistent
// (the study plan, why this program at WUST, funding, ties to Nepal, plans after); the others are vague, inconsistent or
// overstated. A game, not visa advice: nothing here is a rule or a guarantee about any real process.
export type Question = { q: string; options: [string, string, string, string]; answer: 0 | 1 | 2 | 3 };

export const QUESTIONS: Question[] = [
  { q: "Why do you want to study in the United States?", answer: 1, options: [
    "Everyone I know is going abroad, so I should too.",
    "The program I chose at WUST fits the software work I've been doing for the last few years, and I want to go deeper into it.",
    "I just want to see America.",
    "Because the US is the best at everything.",
  ] },
  { q: "Which university will you attend?", answer: 2, options: [
    "Some university in Maryland, I think.",
    "I haven't decided yet; I applied to many.",
    "Washington University of Science and Technology, in Maryland.",
    "Whichever one gives me the visa.",
  ] },
  { q: "What will you study there?", answer: 0, options: [
    "A master's program in information technology, building on my software engineering degree.",
    "Something with computers, probably.",
    "Business, medicine, or IT, I'll see when I get there.",
    "I'll pick a subject after I arrive.",
  ] },
  { q: "Why did you choose WUST over other universities?", answer: 3, options: [
    "It was the first one that replied.",
    "A friend said it was easy to get in.",
    "I didn't really compare; any university is fine.",
    "Its courses in software design and management match my work, and the schedule and cost suit my plan.",
  ] },
  { q: "What did you study before?", answer: 1, options: [
    "A little bit of everything.",
    "A B.E. in Software Engineering at NCIT, Lalitpur, affiliated with Pokhara University.",
    "I'd rather not say.",
    "Computer science at a top US school.",
  ] },
  { q: "What have you been doing since you graduated?", answer: 2, options: [
    "Nothing much, waiting for this.",
    "Too many jobs to remember.",
    "Working as a game developer in Kathmandu, most recently leading development at a studio.",
    "Running my own international company.",
  ] },
  { q: "How will you pay for your studies?", answer: 0, options: [
    "With family support and my own savings, and I've brought the documents that show it.",
    "I'll find a job when I get there.",
    "Someone will help me, I'm sure.",
    "Money isn't a problem, I'll figure it out.",
  ] },
  { q: "Who is sponsoring you?", answer: 3, options: [
    "A friend of a friend.",
    "I don't know exactly.",
    "Lots of people, it's complicated.",
    "My family, together with my own savings from work.",
  ] },
  { q: "What do your parents do?", answer: 1, options: [
    "Why does that matter?",
    "I can tell you plainly what they do, and how they're supporting my studies.",
    "They do many things.",
    "They're very rich.",
  ] },
  { q: "Do you have relatives in the United States?", answer: 2, options: [
    "Maybe, I'm not sure.",
    "Yes, everyone in my family is moving there.",
    "I answer truthfully about any relatives there, and how often we're in touch.",
    "I'd rather not discuss my family.",
  ] },
  { q: "What will you do after you finish your degree?", answer: 0, options: [
    "Bring the skills back to my work in Kathmandu's growing game and software industry.",
    "Stay there forever, of course.",
    "I haven't thought about it.",
    "Anything that pays well.",
  ] },
  { q: "Why not study the same subject in Nepal?", answer: 3, options: [
    "Nepal has nothing to offer.",
    "My friends said it's better abroad.",
    "I don't want to stay in Nepal.",
    "The specific program and the industry exposure I'm looking for are hard to find at home, and I want to bring them back.",
  ] },
  { q: "How did you find this university?", answer: 1, options: [
    "An agent chose it for me; I don't know why.",
    "I researched programs that match my work, compared their courses and costs, and applied.",
    "I saw an advertisement.",
    "I picked one at random.",
  ] },
  { q: "What ties do you have to Nepal?", answer: 2, options: [
    "None really.",
    "I'll decide later.",
    "My family, my home, and my career in the industry here.",
    "Just my passport.",
  ] },
  { q: "Have you been to other countries before?", answer: 0, options: [
    "I answer honestly: where I went, why, and that I came back on time.",
    "Everywhere, too many to list.",
    "Why do you ask?",
    "I'll say whatever helps.",
  ] },
  { q: "How long is your program?", answer: 3, options: [
    "As long as it takes.",
    "I'm not sure.",
    "Ten years, maybe more.",
    "The length on my admission papers, and I've planned my funding for all of it.",
  ] },
  { q: "Can you tell me about a project you've worked on?", answer: 1, options: [
    "I've worked on everything.",
    "I led development of a children's colouring app and shipped it to the stores.",
    "I can't remember any.",
    "Nothing worth mentioning.",
  ] },
  { q: "Why this field, and not something else?", answer: 2, options: [
    "It's the easiest way to get a visa.",
    "My parents told me to.",
    "I've built games since my first one in college, and I want to design bigger, better software.",
    "It pays the most, that's all.",
  ] },
  { q: "Where will you live while you study?", answer: 0, options: [
    "Near the campus; I've looked at housing and budgeted for it.",
    "I'll find somewhere when I land.",
    "With anyone who'll have me.",
    "I haven't thought about it.",
  ] },
  { q: "What will you do if your visa is refused today?", answer: 3, options: [
    "Argue until you change your mind.",
    "Give up on everything.",
    "Try to go some other way.",
    "Keep working, see what I could explain better, and apply again honestly.",
  ] },
];
