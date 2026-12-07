export type CurriculumCatalogEntry = {
  slug: string;
  title: string;
  description: string;
  icon: string;
  stats: readonly { label: string; value: string }[];
};

export function curriculumHref(slug: string): string {
  return `/curriculum/${slug}`;
}
