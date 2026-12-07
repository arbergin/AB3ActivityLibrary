// Add a catalog entry and its corresponding route when introducing a new curriculum.
export type CurriculumCatalogEntry = {
  slug: string;
  title: string;
  description: string;
  icon: string;
  stats: readonly { label: string; value: string }[];
};

export const developmentCurriculum = {
  slug: "u8-u13-development",
  title: "U8–U13 Development Curriculum",
  description: "A progressive technical and game intelligence development framework designed to prepare players for 11v11 soccer.",
  icon: "/curriculum.svg",
  stats: [
    { label: "Age groups", value: "6" },
    { label: "Competency areas", value: "8" },
    { label: "Training activities", value: "825" },
  ],
} satisfies CurriculumCatalogEntry;

export const curriculumCatalog: readonly CurriculumCatalogEntry[] = [developmentCurriculum];

export function curriculumHref(slug: string): string {
  return `/curriculum/${slug}`;
}
