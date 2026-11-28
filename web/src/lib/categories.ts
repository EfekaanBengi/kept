/** Task categories. The photo check follows the group's own task text; the hint only helps the model.
 * Labels and task templates are English keys for `t()`. */
export const CATEGORIES = {
  gym: {
    label: "Workout",
    emoji: "🏋️",
    task: "Work out every day",
    hint: "working out: a gym, sports field, home workout or training space",
  },
  study: {
    label: "Studying",
    emoji: "📚",
    task: "Study every day",
    hint: "studying: books, notes, a notebook or study material on a desk or table",
  },
  reading: {
    label: "Reading",
    emoji: "📖",
    task: "Read every day",
    hint: "reading: an open book or e-reader being read",
  },
  other: {
    label: "Other",
    emoji: "✨",
    task: "",
    hint: "whatever the task text describes",
  },
} as const;

export type Category = keyof typeof CATEGORIES;

export const isCategory = (value: unknown): value is Category =>
  typeof value === "string" && Object.hasOwn(CATEGORIES, value);
