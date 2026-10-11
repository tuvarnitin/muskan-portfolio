/** All editable copy and links live here. Replace placeholders with Muskan's real details. */
export const site = {
  name: "Muskan",
  tagline: "Every line has a story.",
  hero: {
    heading: "Art begins with a single line.",
    sub: "Exploring emotion, detail, and the quiet beauty of graphite.",
    primaryCta: "Explore My Sketchbook",
    secondaryCta: "Commission a Sketch",
  },
  about: {
    title: "The Artist's Notes",
    // PLACEHOLDER — replace with Muskan's own words. No credentials are claimed here.
    bio: [
      "Muskan draws portraits slowly, one patient line at a time. [Placeholder: replace this paragraph with your own story — how you started, what you love about drawing.]",
      "She is drawn to faces: the small tension around an eye, the way light settles on a cheek. [Placeholder: edit freely.]",
    ],
    mediums: ["Graphite pencil", "Charcoal", "Blending stump", "Kneaded eraser"],
    interests: ["Realistic portraits", "Light & shadow", "Quiet expressions", "Figure studies"],
    notes: ["start light, press later", "erasing is drawing too", "the paper is part of the picture"],
  },
  // Replace with real profile URLs. Empty strings are hidden from the UI.
  socials: [
    { label: "Instagram", href: "" },
    { label: "Email", href: "" },
  ],
  // Set NEXT_PUBLIC_CONTACT_ENDPOINT to a form backend (e.g. Formspree URL) to enable sending.
  contactEndpoint: process.env.NEXT_PUBLIC_CONTACT_ENDPOINT ?? "",
} as const;

export const navItems = [
  { id: "home", label: "Home" },
  { id: "about", label: "About" },
  { id: "sketchbook", label: "Sketchbook" },
  { id: "process", label: "Process" },
  { id: "playground", label: "Playground" },
  { id: "contact", label: "Contact" },
] as const;
export type SectionId = (typeof navItems)[number]["id"];
