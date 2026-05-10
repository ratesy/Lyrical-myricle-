export type Question = {
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

export type Lesson = {
  slug: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  title: string;
  desc: string;
  duration: string;
  sections: { heading: string; body: string }[];
  questions: Question[];
};

export const lessons: Lesson[] = [
  {
    slug: "rhyme-schemes-101",
    level: "Beginner",
    title: "Rhyme Schemes 101",
    desc: "AABB, ABAB, ABCB and beyond. Learn how patterns shape the feel of your bars.",
    duration: "6 min",
    sections: [
      {
        heading: "What is a rhyme scheme?",
        body: "A rhyme scheme is the pattern of end-rhymes across lines, labeled with letters. Lines that rhyme share a letter. 'AABB' = couplets, 'ABAB' = alternating, 'ABCB' = ballad-style where only lines 2 and 4 rhyme.",
      },
      {
        heading: "Why patterns matter",
        body: "AABB feels punchy and conclusive — great for punchlines. ABAB feels suspended and melodic — great for storytelling. ABCB lets one line breathe without a rhyme partner, which adds surprise.",
      },
      {
        heading: "Example (AABB)",
        body: "I write at night when the city sleeps (A) / Bars stacking up in concrete heaps (A) / Pen on paper, ink on the page (B) / Every line is a fight with the cage (B).",
      },
    ],
    questions: [
      {
        prompt: "Which scheme is a pair of couplets?",
        options: ["ABAB", "AABB", "ABCB", "ABBA"],
        correctIndex: 1,
        explanation: "AABB rhymes lines 1–2 and 3–4 as couplets.",
      },
      {
        prompt: "In ABCB, which lines rhyme?",
        options: ["1 and 3", "2 and 4", "1 and 4", "All four"],
        correctIndex: 1,
        explanation: "Only the B lines (2 and 4) rhyme; the others stand alone.",
      },
      {
        prompt: "Best scheme for a snappy punchline ending?",
        options: ["AABB", "ABAB", "ABCB", "Free verse"],
        correctIndex: 0,
        explanation: "Couplets land punches because the rhyme arrives immediately.",
      },
    ],
  },
  {
    slug: "finding-the-pocket",
    level: "Beginner",
    title: "Finding the Pocket",
    desc: "How to ride the beat — counting bars, syllables, and locking into the kick and snare.",
    duration: "8 min",
    sections: [
      { heading: "Bars and beats", body: "A bar in 4/4 has 4 beats. The kick usually hits 1 and 3, the snare on 2 and 4. The 'pocket' is where your syllables align with that grid without sounding rigid." },
      { heading: "Counting syllables", body: "Most rap bars sit between 8 and 16 syllables. Fewer = laid-back; more = double-time. Count out loud to a metronome at 85–95 BPM until it feels automatic." },
      { heading: "Sit back, on, or ahead", body: "Sitting 'behind' the beat sounds smooth (Drake). Sitting 'on' it sounds locked (Kendrick). Sitting 'ahead' sounds urgent (Eminem). Pick on purpose." },
    ],
    questions: [
      {
        prompt: "In 4/4, where does the snare typically land?",
        options: ["1 and 3", "2 and 4", "Every beat", "Off-beats only"],
        correctIndex: 1,
        explanation: "Snare on 2 and 4 — the classic backbeat.",
      },
      {
        prompt: "A 'laid-back' delivery sits where?",
        options: ["Ahead of the beat", "On the beat", "Behind the beat", "Off-grid"],
        correctIndex: 2,
        explanation: "Sitting slightly behind the beat creates a relaxed, smooth feel.",
      },
      {
        prompt: "Roughly how many syllables fit a standard bar?",
        options: ["2–4", "8–16", "20–30", "It doesn't matter"],
        correctIndex: 1,
        explanation: "8–16 is the comfortable range for most flows.",
      },
    ],
  },
  {
    slug: "multisyllabic-rhymes",
    level: "Intermediate",
    title: "Multisyllabic Rhymes",
    desc: "Stack syllables like Eminem and Black Thought. Train your ear for chained sounds.",
    duration: "10 min",
    sections: [
      { heading: "What counts as multi", body: "A multisyllabic rhyme matches two or more stressed syllables in a row. 'Concrete jungle' / 'don't sleep humble' rhymes three syllables, not just one." },
      { heading: "Vowel sounds first", body: "Match vowels before consonants. 'Time to ride' rhymes with 'mind to find' because the vowel pattern (i-uh-i) lines up." },
      { heading: "Drill", body: "Pick a 3-syllable phrase. Brainstorm 10 rhyming phrases that share its vowel sounds. Don't worry about meaning yet — train the ear first." },
    ],
    questions: [
      {
        prompt: "Multisyllabic rhymes primarily match…",
        options: ["Consonants", "Vowel sounds", "Word length", "Spelling"],
        correctIndex: 1,
        explanation: "Vowel patterns drive the rhyme; consonants can vary.",
      },
      {
        prompt: "How many syllables minimum for a 'multi'?",
        options: ["1", "2", "4", "8"],
        correctIndex: 1,
        explanation: "Two or more stressed syllables in a row = multi.",
      },
      {
        prompt: "Best first step when drilling multis?",
        options: ["Write full verses", "List vowel-matched phrases", "Memorize a dictionary", "Speed up the beat"],
        correctIndex: 1,
        explanation: "Train the ear with vowel-matched phrase lists before composing.",
      },
    ],
  },
  {
    slug: "internal-rhymes",
    level: "Intermediate",
    title: "Internal Rhymes & Assonance",
    desc: "Drop rhymes mid-bar to add density and momentum without losing clarity.",
    duration: "9 min",
    sections: [
      { heading: "Internal rhyme", body: "A rhyme that lands inside a bar instead of (or in addition to) the end. 'I spit the script with the grip of a mystic' has three rhymes inside one line." },
      { heading: "Assonance", body: "Repeating vowel sounds without full rhymes. 'Cold smoke rolls slow' uses the long-O to create texture without rhyming." },
      { heading: "Use sparingly", body: "Density is a tool, not a rule. Too many internals back-to-back can muddy the message. Place them where you want the listener to lean in." },
    ],
    questions: [
      {
        prompt: "An internal rhyme appears…",
        options: ["Only at the end of bars", "Inside a bar", "Across two songs", "In the title"],
        correctIndex: 1,
        explanation: "Internal rhymes land mid-bar, before the end-rhyme.",
      },
      {
        prompt: "Assonance is the repetition of…",
        options: ["Consonants", "Vowel sounds", "Whole words", "Syllable counts"],
        correctIndex: 1,
        explanation: "Assonance = repeated vowel sounds without full rhymes.",
      },
      {
        prompt: "Why not pack every line with internals?",
        options: ["It's illegal", "It can muddy the message", "Beats can't handle it", "Listeners prefer silence"],
        correctIndex: 1,
        explanation: "Density obscures meaning; place internals for emphasis.",
      },
    ],
  },
  {
    slug: "flow-switching",
    level: "Advanced",
    title: "Flow Switching",
    desc: "Change cadences across verses to keep listeners locked in the whole song.",
    duration: "12 min",
    sections: [
      { heading: "Why switch", body: "A single flow gets predictable after 16 bars. Switching cadence between verses (or within one) re-engages the ear and signals a new emotional beat." },
      { heading: "Where to switch", body: "Common spots: the second half of verse 2, the bar before the hook, and the bridge. Mark these in your draft before writing." },
      { heading: "How to switch", body: "Change syllable density, change where you sit on the beat, or change rhyme cadence (end-only ↔ multi-internal). Pick one variable at a time." },
    ],
    questions: [
      {
        prompt: "Best reason to switch flows mid-song?",
        options: ["Hide weak bars", "Re-engage the listener", "Use more words", "Avoid the chorus"],
        correctIndex: 1,
        explanation: "A switch resets attention and marks emotional shifts.",
      },
      {
        prompt: "A natural switch point is…",
        options: ["Bar 1", "Before the hook", "Mid-word", "After the song ends"],
        correctIndex: 1,
        explanation: "Right before the hook is a classic transition.",
      },
      {
        prompt: "Cleanest way to switch?",
        options: ["Change every variable at once", "Change one variable", "Stop rapping", "Whisper randomly"],
        correctIndex: 1,
        explanation: "Change one variable (density, pocket, or cadence) for clarity.",
      },
    ],
  },
  {
    slug: "storytelling-16-bars",
    level: "Advanced",
    title: "Storytelling in 16 Bars",
    desc: "Set a scene, build tension, land the punch — all inside a single verse.",
    duration: "14 min",
    sections: [
      { heading: "The 4-act 16", body: "Bars 1–4: setting + character. Bars 5–8: the inciting moment. Bars 9–12: rising tension. Bars 13–16: resolution or twist." },
      { heading: "Sensory detail", body: "Pick one concrete image per quatrain: a smell, a sound, a texture. Specifics make a story stick where abstractions slide off." },
      { heading: "Land the ending", body: "Save the strongest rhyme for bar 16. The last line is what the listener replays — make it earned." },
    ],
    questions: [
      {
        prompt: "In a 4-act 16, what happens in bars 9–12?",
        options: ["Setting", "Inciting moment", "Rising tension", "Resolution"],
        correctIndex: 2,
        explanation: "Bars 9–12 escalate before the bar-16 payoff.",
      },
      {
        prompt: "Which detail type makes a story stick?",
        options: ["Abstract feelings", "Concrete sensory", "Long words", "Rhyme schemes"],
        correctIndex: 1,
        explanation: "Concrete sensory detail beats abstraction every time.",
      },
      {
        prompt: "Where should the strongest rhyme land?",
        options: ["Bar 1", "Bar 8", "Bar 16", "The ad-lib"],
        correctIndex: 2,
        explanation: "Bar 16 is the line listeners replay — earn it.",
      },
    ],
  },
];

export function getLesson(slug: string) {
  return lessons.find((l) => l.slug === slug);
}