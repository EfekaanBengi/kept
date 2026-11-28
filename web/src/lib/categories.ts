/** Task categories. The photo check follows the group's own task text; the hint only helps the model. */
export const CATEGORIES = {
  gym: {
    label: "Spor",
    emoji: "🏋️",
    task: "Her gün spor yap",
    hint: "working out: a gym, sports field, home workout or training space",
  },
  study: {
    label: "Ders çalışma",
    emoji: "📚",
    task: "Her gün ders çalış",
    hint: "studying: books, notes, a notebook or study material on a desk or table",
  },
  reading: {
    label: "Kitap okuma",
    emoji: "📖",
    task: "Her gün kitap oku",
    hint: "reading: an open book or e-reader being read",
  },
  other: {
    label: "Diğer",
    emoji: "✨",
    task: "",
    hint: "whatever the task text describes",
  },
} as const;

export type Category = keyof typeof CATEGORIES;

export const isCategory = (value: unknown): value is Category =>
  typeof value === "string" && Object.hasOwn(CATEGORIES, value);
