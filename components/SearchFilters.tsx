"use client";

import { useEffect, useState } from "react";
import {
  getActivityFormDropdownOptions,
  type ActivityFormDropdownOptions,
} from "@/lib/dropdownService";
import type {
  SearchFilterValues,
  SearchSortValue,
} from "@/components/SearchPageClient";


const defaultDropdownOptions: ActivityFormDropdownOptions = {
  fieldLocationOptions: [],
  gamePhaseOptions: [],
  categoryOptions: [],
};

type SearchFiltersProps = {
  filters: SearchFilterValues;
  onFiltersChange: (filters: SearchFilterValues) => void;
  myActivitiesOnly: boolean;
  hasActivityDetailsOnly?: boolean;
  noActivityDetailsOnly?: boolean;
  onNoActivityDetailsOnlyChange?: (value: boolean) => void;
  onHasActivityDetailsOnlyChange?: (value: boolean) => void;
  onMyActivitiesOnlyChange: (myActivitiesOnly: boolean) => void;
  sortValue: SearchSortValue;
  onSortValueChange: (sortValue: SearchSortValue) => void;
  onSearch: () => void;
  onClearFilters: () => void;
  searchMessage: string;
};

import {getCurriculumAssociations, type CurriculumAssociation} from "@/lib/curriculumDatabase";
import {isCategoryOnlyCurriculum} from "@/lib/curriculumLayout";

export default function SearchFilters({
  filters,
  onFiltersChange,
  myActivitiesOnly,
  hasActivityDetailsOnly,
  noActivityDetailsOnly,
  onNoActivityDetailsOnlyChange,
  onHasActivityDetailsOnlyChange,
  onMyActivitiesOnlyChange,
  sortValue,
  onSortValueChange,
  onSearch,
  onClearFilters,
  searchMessage,
}: SearchFiltersProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [curriculumOpen, setCurriculumOpen] = useState(false);
  const [dropdownOptions, setDropdownOptions] = useState<ActivityFormDropdownOptions>(
    defaultDropdownOptions
  );

  useEffect(() => {
    let isMounted = true;

    async function loadDropdownOptions() {
      const options = await getActivityFormDropdownOptions();

      if (isMounted) {
        setDropdownOptions(options);
      }
    }

    loadDropdownOptions();

    return () => {
      isMounted = false;
    };
  }, []);

  const [curriculumRows,setCurriculumRows]=useState<CurriculumAssociation[]>([]);
  const [curriculumError,setCurriculumError]=useState(false);
  useEffect(()=>{let active=true; getCurriculumAssociations().then(rows=>{if(active)setCurriculumRows(rows)}).catch(()=>{if(active)setCurriculumError(true)});return()=>{active=false}},[]);
  const flatCurriculum=isCategoryOnlyCurriculum(filters.curriculum||"",curriculumRows.filter(r=>r.curriculum===filters.curriculum));
  const curriculumFields = [
    ["curriculum","Curriculum"], ["ageGroup","Age Group"], ["proficiency","Proficiency"], ["competencyArea","Competency Area"], ["competency","Competency"]
  ] as const;
  const { fieldLocationOptions, gamePhaseOptions, categoryOptions } =
    dropdownOptions;

  // Count active criteria even when the corresponding section is collapsed.
  const advancedFilterCount = [
    filters.fieldLocation,
    filters.positionsInvolved,
    filters.numberOfPlayers,
    filters.activityDetails,
  ].filter(value => Boolean(value?.trim())).length
    + Number(myActivitiesOnly)
    + Number(Boolean(onHasActivityDetailsOnlyChange && hasActivityDetailsOnly))
    + Number(Boolean(onNoActivityDetailsOnlyChange && noActivityDetailsOnly));
  const curriculumFilterCount = [
    filters.activitySource,
    ...curriculumFields.map(([key]) => filters[key]),
  ].filter(value => Boolean(value?.trim())).length;

  function updateFilter(field: keyof SearchFilterValues, value: string) {
    onFiltersChange({
      ...filters,
      [field]: value,
      ...(field==="curriculum"&&value!==filters.curriculum?{ageGroup:"",proficiency:"",competencyArea:"",competency:""}:{}),
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSearch();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="min-w-0 rounded-xl bg-white p-4 sm:p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-xl font-bold">Filters</h2>
          <p className="mt-2 text-sm text-slate-600">
            Enter search criteria, then click Search to view matching
            activities.
          </p>
        </div>


      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        <label className="grid min-w-0 gap-2">
          <span className="text-sm font-semibold text-slate-700">
            Activity Name
          </span>
          <input
            value={filters.activityName}
            onChange={(event) =>
              updateFilter("activityName", event.target.value)
            }
            placeholder="Search by name"
            className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
          />
        </label>

        <label className="grid min-w-0 gap-2">
          <span className="text-sm font-semibold text-slate-700">
            Game Phase
          </span>
          <select
            value={filters.gamePhase}
            onChange={(event) => updateFilter("gamePhase", event.target.value)}
            className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
          >
            <option value="">Any game phase</option>
            {gamePhaseOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>

        <label className="grid min-w-0 gap-2">
          <span className="text-sm font-semibold text-slate-700">Category</span>
          <select
            value={filters.category}
            onChange={(event) => updateFilter("category", event.target.value)}
            className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
          >
            <option value="">Any category</option>
            {categoryOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-expanded={advancedOpen}
          aria-controls="advanced-search-panel"
          onClick={() => setAdvancedOpen(open => !open)}
          className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-semibold text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-500 ${advancedOpen ? "border-slate-400 bg-slate-100" : "border-slate-300 bg-white hover:bg-slate-50"}`}
        >
          <span aria-hidden="true" className="text-xs">{advancedOpen ? "▼" : "▶"}</span>
          Advanced Search{advancedFilterCount > 0 ? ` (${advancedFilterCount})` : ""}
        </button>
        <button
          type="button"
          aria-expanded={curriculumOpen}
          aria-controls="curriculum-search-panel"
          onClick={() => setCurriculumOpen(open => !open)}
          className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-semibold text-slate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-slate-500 ${curriculumOpen ? "border-slate-400 bg-slate-100" : "border-slate-300 bg-white hover:bg-slate-50"}`}
        >
          <span aria-hidden="true" className="text-xs">{curriculumOpen ? "▼" : "▶"}</span>
          Curriculum Search{curriculumFilterCount > 0 ? ` (${curriculumFilterCount})` : ""}
        </button>
      </div>

      <div id="advanced-search-panel" hidden={!advancedOpen} className="mt-3 rounded-lg bg-slate-50 p-3">
        <h3 className="text-sm font-semibold text-slate-700">Advanced Search</h3>
        <div className="mt-3 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <label className="grid min-w-0 gap-2">
            <span className="text-sm font-semibold text-slate-700">
              Field Location
            </span>
            <select
              value={filters.fieldLocation}
              onChange={(event) =>
                updateFilter("fieldLocation", event.target.value)
              }
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
            >
              <option value="">Any field location</option>
              {fieldLocationOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>

          <label className="grid min-w-0 gap-2">
            <span className="text-sm font-semibold text-slate-700">
              Positions Involved
            </span>
            <input
              value={filters.positionsInvolved}
              onChange={(event) =>
                updateFilter("positionsInvolved", event.target.value)
              }
              placeholder="Example: 6, 8, 10"
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
            />
          </label>

          <label className="grid min-w-0 gap-2">
            <span className="text-sm font-semibold text-slate-700">
              Number of Players
            </span>
            <input
              type="text"
              value={filters.numberOfPlayers}
              onChange={(event) =>
                updateFilter("numberOfPlayers", event.target.value)
              }
              placeholder="Example: 8, 6-10, 8+, <12"
              className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
            />
          </label>
        </div>
        <label className="mt-4 grid gap-2">
          <span className="text-sm font-semibold text-slate-700">
            Activity Details
          </span>
          <input
            value={filters.activityDetails}
            onChange={(event) =>
              updateFilter("activityDetails", event.target.value)
            }
            placeholder="Search activity details"
            className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
          />
        </label>

        <div className="mt-4 grid min-w-0 grid-cols-2 items-start gap-2 sm:flex sm:flex-wrap sm:gap-3">
            <label className="flex min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-2 py-2 text-xs font-semibold text-slate-700 sm:px-4 sm:text-sm col-start-1 row-start-1">
              <input
                type="checkbox"
                checked={myActivitiesOnly}
                onChange={(event) =>
                  onMyActivitiesOnlyChange(event.target.checked)
                }
                className="h-4 w-4 shrink-0"
              />
              My Activities Only
            </label>
            {onHasActivityDetailsOnlyChange && (
              <label className="flex min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-2 py-2 text-xs font-semibold text-slate-700 sm:px-4 sm:text-sm col-start-2 row-start-1">
                <input
                  type="checkbox"
                  checked={hasActivityDetailsOnly ?? false}
                  onChange={(event) =>
                    onHasActivityDetailsOnlyChange(event.target.checked)
                  }
                  className="h-4 w-4 shrink-0"
                />
                Has Activity Details
              </label>
            )}
            {onNoActivityDetailsOnlyChange && (
              <label className="flex min-w-0 cursor-pointer items-center gap-2 rounded-lg border border-slate-300 px-2 py-2 text-xs font-semibold text-slate-700 sm:px-4 sm:text-sm col-start-2 row-start-2">
                <input
                  type="checkbox"
                  checked={noActivityDetailsOnly ?? false}
                  onChange={(event) => onNoActivityDetailsOnlyChange(event.target.checked)}
                  className="h-4 w-4 shrink-0"
                />
                No Activity Details
              </label>
            )}
          </div>


      </div>

      <div id="curriculum-search-panel" hidden={!curriculumOpen} className="mt-3 rounded-lg bg-slate-50 p-3">
        <h3 className="text-sm font-semibold text-slate-700">Curriculum Search</h3>
        {curriculumError && <p role="alert" className="text-sm text-red-700">Unable to load curriculum filter options. Refresh to retry.</p>}
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <label className="grid gap-1 text-sm">Activity Source<select className="rounded border p-2" value={filters.activitySource||""} onChange={e=>updateFilter("activitySource",e.target.value)}><option value="">All Activities</option><option value="curriculum">Curriculum Activities</option><option value="regular">Non-Curriculum Activities</option></select></label>
          {curriculumFields.filter(([key])=>!flatCurriculum||!["ageGroup","proficiency","competency"].includes(key)).map(([key,label])=><label className="grid gap-1 text-sm" key={key}>{flatCurriculum&&key==="competencyArea"?"Category":label}<select className="min-w-0 rounded border p-2" value={filters[key]||""} onChange={e=>updateFilter(key,e.target.value)}><option value="">All</option>{[...new Set(curriculumRows.filter(row=>!filters.curriculum||key==="curriculum"||row.curriculum===filters.curriculum).map(row=>row[key]).filter(value=>value!=="Not Applicable"))].sort().map(value=><option key={value} value={value}>{key==="curriculum"?curriculumRows.find(row=>row.curriculum===value)?.curriculumName:value}</option>)}</select></label>)}
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <label className="grid w-full min-w-0 gap-2 sm:w-64">
          <span className="text-sm font-semibold text-slate-700">Sort By</span>
          <select
            value={sortValue}
            onChange={(event) =>
              onSortValueChange(event.target.value as SearchSortValue)
            }
            className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-slate-900"
          >
            <option value="activityNameAsc">Activity Name A-Z</option>
            <option value="activityNameDesc">Activity Name Z-A</option>
            <option value="newestFirst">Newest First</option>
            <option value="oldestFirst">Oldest First</option>
            <option value="recentlyUpdated">Recently Updated</option>
            <option value="oldestUpdated">Oldest Updated</option>
            <option value="playersLowToHigh">Players Low to High</option>
            <option value="playersHighToLow">Players High to Low</option>
          </select>
        </label>

        <div className="ml-auto flex flex-wrap gap-3">
          <button
            type="button"
            onClick={onClearFilters}
            className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
          >
            Clear Filters
          </button>

          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-5 py-2 font-semibold text-white"
          >
            Search
          </button>
        </div>
      </div>

      {searchMessage && (
        <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
          {searchMessage}
        </div>
      )}
    </form>
  );
}