// A flat curriculum has no meaningful age or proficiency dimensions.
type LayoutRow = {age_group?: string; proficiency_level?: string; ageGroup?: string; proficiency?: string};
export function isCategoryOnlyCurriculum(slug:string, rows:LayoutRow[] = []):boolean {
 if (!slug) return false;
 if (slug === "coaching-transitions" || slug === "coaching-positional-play") return true;
 return rows.length > 0 && rows.every(r => (r.age_group ?? r.ageGroup) === "Not Applicable" && (r.proficiency_level ?? r.proficiency) === "Not Applicable");
}
export function splitCategoryGuidance(text:string | null | undefined):{heading:string;body:string}|null {
 const value=text?.trim(); if(!value) return null;
 const at=value.indexOf("\n");
 return at>0?{heading:value.slice(0,at).trim(),body:value.slice(at+1).trim()}:{heading:"Category Guidance",body:value};
}
