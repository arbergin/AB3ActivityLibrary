"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import AddToSessionButton from "@/components/AddToSessionButton";
import {getCurriculumAssociations, type CurriculumAssociation} from "@/lib/curriculumDatabase";
import ActivityDownloadButton from "@/components/ActivityDownloadButton";
import { getActivityCreatorFrameCount } from "@/lib/activityCreatorFrames";
import {
  deleteSupabaseActivity,
  duplicateSupabaseActivity,
  getSupabaseActivities,
  updateSupabaseActivityPreviewMetadata,
} from "@/lib/supabaseActivities";
import type { Activity } from "@/types/activity";
import { canManageActivity } from "@/lib/activityPermissions";
import {
  getCurrentUserProfile,
  getUserDisplayName,
  type UserProfile,
} from "@/lib/userProfile";
import { supabase } from "@/lib/supabaseClient";
import ActivityDetailsMarkdown from "@/components/ActivityDetailsMarkdown";
import InlineActivityMetadataFields, {
  activityToInlineMetadataDraft,
  isValidInlineMetadataDraft,
  type InlineMetadataDraft,
} from "@/components/InlineActivityMetadataFields";
import type {
  SearchFilterValues,
  SearchSortValue,
} from "@/components/SearchPageClient";

type SearchResultsPanelProps = {
  myActivitiesOnly: boolean;
  hasActivityDetailsOnly: boolean;
  noActivityDetailsOnly?: boolean;
  filters: SearchFilterValues;
  sortValue: SearchSortValue;
  hasSearched: boolean;
  refreshKey: number;
};

type ActivityWithSource = Activity & {
  source: "supabase";
};

const SEARCH_SELECTED_ACTIVITY_KEY = "ab3-search-selected-activity-id";

function safeLower(value?: string | number | null) {
  return String(value ?? "").toLowerCase();
}

function activityNameMatches(value: string, searchText: string) {
  const cleanSearchText = searchText.trim().toLowerCase();

  if (!cleanSearchText) {
    return true;
  }

  const cleanValue = value.toLowerCase();

  // Normal search behavior stays the same when there is no wildcard.
  // Example: "passing" matches "Short Passing Pattern".
  if (!cleanSearchText.includes("*")) {
    return cleanValue.includes(cleanSearchText);
  }

  // Wildcard behavior.
  // Examples:
  // "passing*" matches names that start with passing.
  // "*passing*" matches names containing passing.
  // "1v1*wide" matches names that start with 1v1 and later contain wide.
  const escapedPattern = cleanSearchText
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");

  const regex = new RegExp(`^${escapedPattern}$`, "i");

  return regex.test(cleanValue);
}

function numberOfPlayersMatchesFilter(
  activityPlayerCount: number | "",
  filterValue: string
) {
  const cleanedFilter = filterValue.trim().toLowerCase();

  if (!cleanedFilter) return true;
  if (activityPlayerCount === "") return false;

  const playerCount = Number(activityPlayerCount);

  if (Number.isNaN(playerCount)) return false;

  if (cleanedFilter.endsWith("+")) {
    const minimum = Number(cleanedFilter.replace("+", ""));
    if (Number.isNaN(minimum)) return false;
    return playerCount >= minimum;
  }

  if (cleanedFilter.startsWith(">=")) {
    const minimum = Number(cleanedFilter.replace(">=", ""));
    if (Number.isNaN(minimum)) return false;
    return playerCount >= minimum;
  }

  if (cleanedFilter.startsWith(">")) {
    const minimum = Number(cleanedFilter.replace(">", ""));
    if (Number.isNaN(minimum)) return false;
    return playerCount > minimum;
  }

  if (cleanedFilter.startsWith("<=")) {
    const maximum = Number(cleanedFilter.replace("<=", ""));
    if (Number.isNaN(maximum)) return false;
    return playerCount <= maximum;
  }

  if (cleanedFilter.startsWith("<")) {
    const maximum = Number(cleanedFilter.replace("<", ""));
    if (Number.isNaN(maximum)) return false;
    return playerCount < maximum;
  }

  const rangeParts = cleanedFilter.includes(" to ")
    ? cleanedFilter.split(" to ")
    : cleanedFilter.split("-");

  if (rangeParts.length === 2) {
    const minimum = Number(rangeParts[0].trim());
    const maximum = Number(rangeParts[1].trim());

    if (Number.isNaN(minimum) || Number.isNaN(maximum)) return false;

    return playerCount >= minimum && playerCount <= maximum;
  }

  const exactNumber = Number(cleanedFilter);

  if (Number.isNaN(exactNumber)) return false;

  return playerCount === exactNumber;
}

function getCreatedAtTime(activity: Activity) {
  if (!activity.createdAt) return 0;

  const createdAtTime = new Date(activity.createdAt).getTime();

  if (Number.isNaN(createdAtTime)) return 0;

  return createdAtTime;
}

function getUpdatedAtTime(activity: Activity) {
  if (!activity.updatedAt) return 0;

  const updatedAtTime = new Date(activity.updatedAt).getTime();

  if (Number.isNaN(updatedAtTime)) return 0;

  return updatedAtTime;
}

function getPlayerCountForSort(activity: Activity) {
  if (activity.numberOfPlayers === "") return 0;
  return Number(activity.numberOfPlayers);
}

function formatActivityVisibility(value?: Activity["visibility"]) {
  if (value === "club") return "My Club";
  if (value === "everyone") return "Everyone";
  return "Private";
}

function formatDate(dateValue?: string) {
  if (!dateValue) return "—";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) return "—";

  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// Use the original creator platform, rather than the preview file extension.
// iOS activities remain iOS-origin even after being edited on the website.
function getActivityOriginLabel(activity: Activity): string {
  if (activity.creatorState && "sourcePlatform" in activity.creatorState) {
    if (activity.creatorState.sourcePlatform === "ios") {
      return "Imported from: AB3 Activity Planner";
    }
    if (activity.creatorState.sourcePlatform === "web") {
      return "Activity Creator";
    }
  }

  if (activity.activitySource === "import") {
    return "Imported from: Web";
  }
  if (activity.activitySource === "create" || activity.creatorState) {
    return "Activity Creator";
  }
  // Legacy records with a filename but no source metadata were web imports
  // according to the existing import fallback. Their exact origin is unknown.
  return "Source unavailable";
}

function PreviewFallback() {
  return (
    <div className="flex min-h-64 w-full items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
      <div>
        Preview unavailable
        <div className="mt-2 text-xs">
          The activity record exists, but the preview file could not be loaded.
        </div>
      </div>
    </div>
  );
}

export default function SearchResultsPanel({
  myActivitiesOnly,
  hasActivityDetailsOnly,
  noActivityDetailsOnly = false,
  filters,
  sortValue,
  hasSearched,
  refreshKey,
}: SearchResultsPanelProps) {
  const router = useRouter();
  const [curriculumRows,setCurriculumRows]=useState<CurriculumAssociation[]>([]);
  const [curriculumError,setCurriculumError]=useState(false);
  const [activities, setActivities] = useState<ActivityWithSource[]>([]);
  const [selectedActivity, setSelectedActivity] = useState<
    ActivityWithSource | undefined
  >(undefined);
  const [downloadMessage, setDownloadMessage] = useState("");
  const [actionMessage, setActionMessage] = useState("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isCreatingCopy, setIsCreatingCopy] = useState(false);
  const [isLoadingActivities, setIsLoadingActivities] = useState(true);
  const [selectedPreviewFailed, setSelectedPreviewFailed] = useState(false);
  const [currentProfile, setCurrentProfile] = useState<UserProfile | null>(null);
  const [currentUserEmail, setCurrentUserEmail] = useState("");
  const [currentUserId, setCurrentUserId] = useState("");
  const [creatorDisplayName, setCreatorDisplayName] = useState("—");
  const [metadataDraft, setMetadataDraft] = useState<InlineMetadataDraft | null>(null);
  const [isSavingMetadata, setIsSavingMetadata] = useState(false);
  const [metadataMessage, setMetadataMessage] = useState("");
  const [restoredSelectedActivityId, setRestoredSelectedActivityId] = useState<
    string | null
  >(null);
  const activityRowRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const hasUnsavedMetadataChanges = useMemo(() => {
    if (!selectedActivity || !metadataDraft) {
      return false;
    }

    return (
      JSON.stringify(metadataDraft) !==
      JSON.stringify(activityToInlineMetadataDraft(selectedActivity))
    );
  }, [metadataDraft, selectedActivity]);

  function confirmDiscardMetadataChanges() {
    if (!hasUnsavedMetadataChanges) {
      return true;
    }

    return window.confirm(
      "You have unsaved metadata changes. Leave without saving?"
    );
  }

  useEffect(() => {
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      if (!hasUnsavedMetadataChanges) {
        return;
      }

      event.preventDefault();
      event.returnValue = "";
    }

    function handleLinkClick(event: MouseEvent) {
      if (!hasUnsavedMetadataChanges) {
        return;
      }

      const target = event.target;

      if (!(target instanceof Element)) {
        return;
      }

      const link = target.closest("a[href]");

      if (!(link instanceof HTMLAnchorElement)) {
        return;
      }

      const href = link.getAttribute("href");

      if (!href || href === "#" || link.target === "_blank" || link.download) {
        return;
      }

      if (!confirmDiscardMetadataChanges()) {
        event.preventDefault();
        event.stopPropagation();
      }
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    document.addEventListener("click", handleLinkClick, true);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      document.removeEventListener("click", handleLinkClick, true);
    };
  }, [hasUnsavedMetadataChanges]);


  const loadActivities = useCallback(async () => {
    setIsLoadingActivities(true);

    try {
      const supabaseActivities = await getSupabaseActivities();

      const supabaseActivitiesWithSource: ActivityWithSource[] =
        supabaseActivities.map((activity) => ({
          ...activity,
          source: "supabase",
        }));

      setActivities(supabaseActivitiesWithSource);
      try {setCurriculumRows(await getCurriculumAssociations());setCurriculumError(false);} catch {setCurriculumRows([]);setCurriculumError(true);}
      setActionMessage("");
    } catch (error) {
      console.error("Unable to load activities from Supabase.", error);
      setActivities([]);
      setActionMessage(
        "Supabase activities could not be loaded. Refresh the page and try again."
      );
    } finally {
      setIsLoadingActivities(false);
    }
  }, []);

  const searchableActivities = useMemo(() => {
    const visibleActivitiesOnly = activities.filter(
      (activity) => !activity.hidden
    );

    if (!myActivitiesOnly) {
      return visibleActivitiesOnly;
    }

    return visibleActivitiesOnly.filter((activity) => {
      const createdBy = safeLower(activity.createdBy);

      return (
        Boolean(createdBy) &&
        (createdBy === currentUserEmail || createdBy === currentUserId)
      );
    });
  }, [
    activities,
    myActivitiesOnly,
    currentUserEmail,
    currentUserId,
  ]);

  const filteredActivities = useMemo(() => {
    if (!hasSearched) return [];

    return searchableActivities.filter((activity) => {
      if(filters.activitySource==="curriculum" && !activity.isCurriculumActivity)return false;
      if(filters.activitySource==="regular" && activity.isCurriculumActivity)return false;
      const keys=["curriculum","ageGroup","proficiency","competencyArea","competency"] as const;
      if(keys.some(key=>filters[key]) && !curriculumRows.some(row=>row.activityId===activity.id && keys.every(key=>!filters[key]||row[key]===filters[key])))return false;
      const activityNameMatchesFilter = activityNameMatches(
        activity.activityName ?? "",
        filters.activityName
      );

      const fieldLocationMatches =
        !filters.fieldLocation ||
        activity.fieldLocation === filters.fieldLocation;

      const gamePhaseMatches =
        !filters.gamePhase || activity.gamePhase === filters.gamePhase;

      const categoryMatches =
        !filters.category || activity.category === filters.category;

      const positionsMatch = safeLower(activity.positionsInvolved).includes(
        filters.positionsInvolved.toLowerCase().trim()
      );

      const numberOfPlayersMatches = numberOfPlayersMatchesFilter(
        activity.numberOfPlayers,
        filters.numberOfPlayers
      );

      const populatedDetails = Boolean(activity.activityDetails?.trim());
      const hasDetailsMatch = !hasActivityDetailsOnly || populatedDetails;
      const noDetailsMatch = !noActivityDetailsOnly || !populatedDetails;

      const detailsMatch = safeLower(activity.activityDetails).includes(
        filters.activityDetails.toLowerCase().trim()
      );

      return (
        activityNameMatchesFilter &&
        fieldLocationMatches &&
        gamePhaseMatches &&
        categoryMatches &&
        positionsMatch &&
        numberOfPlayersMatches &&
        hasDetailsMatch &&
        noDetailsMatch &&
        detailsMatch
      );
    });
  }, [hasSearched, searchableActivities, filters, hasActivityDetailsOnly, noActivityDetailsOnly, curriculumRows]);

  const visibleActivities = useMemo(() => {
    return [...filteredActivities].sort((activityA, activityB) => {
      if (sortValue === "activityNameAsc") {
        return activityA.activityName.localeCompare(activityB.activityName);
      }

      if (sortValue === "activityNameDesc") {
        return activityB.activityName.localeCompare(activityA.activityName);
      }

      if (sortValue === "newestFirst") {
        return getCreatedAtTime(activityB) - getCreatedAtTime(activityA);
      }

      if (sortValue === "oldestFirst") {
        return getCreatedAtTime(activityA) - getCreatedAtTime(activityB);
      }

      if (sortValue === "recentlyUpdated") {
        return getUpdatedAtTime(activityB) - getUpdatedAtTime(activityA);
      }

      if (sortValue === "oldestUpdated") {
        return getUpdatedAtTime(activityA) - getUpdatedAtTime(activityB);
      }

      if (sortValue === "playersLowToHigh") {
        return (
          getPlayerCountForSort(activityA) - getPlayerCountForSort(activityB)
        );
      }

      if (sortValue === "playersHighToLow") {
        return (
          getPlayerCountForSort(activityB) - getPlayerCountForSort(activityA)
        );
      }

      return 0;
    });
  }, [filteredActivities, sortValue]);

  const resultsCountText = hasSearched
    ? `Showing ${visibleActivities.length} of ${searchableActivities.length} ${
        searchableActivities.length === 1 ? "activity" : "activities"
      }`
    : "No search run yet";

  useEffect(() => {
    const savedSelectedActivityId = window.sessionStorage.getItem(
      SEARCH_SELECTED_ACTIVITY_KEY
    );

    setRestoredSelectedActivityId(savedSelectedActivityId);
  }, []);

  useEffect(() => {
    loadActivities();
  }, [loadActivities, refreshKey]);

  useEffect(() => {
    let isMounted = true;

    async function loadCurrentUser() {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!isMounted) {
        return;
      }

      setCurrentUserEmail(safeLower(user?.email));
      setCurrentUserId(safeLower(user?.id));
    }

    loadCurrentUser();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    async function loadCurrentProfile() {
      try {
        const profile = await getCurrentUserProfile();
        if (isMounted) {
          setCurrentProfile(profile ?? null);
        }
      } catch (error) {
        console.error("Unable to load current user permissions.", error);
        if (isMounted) {
          setCurrentProfile(null);
        }
      }
    }

    loadCurrentProfile();

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    function handleWindowFocus() {
      loadActivities();
    }

    function handlePageShow() {
      loadActivities();
    }

    window.addEventListener("focus", handleWindowFocus);
    window.addEventListener("pageshow", handlePageShow);

    return () => {
      window.removeEventListener("focus", handleWindowFocus);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, [loadActivities]);

  useEffect(() => {
    if (!hasSearched) {
      setSelectedActivity(undefined);
      setDownloadMessage("");
      setShowDeleteConfirm(false);
      setSelectedPreviewFailed(false);
      return;
    }

    if (visibleActivities.length === 0) {
      setSelectedActivity(undefined);
      setDownloadMessage("");
      setShowDeleteConfirm(false);
      setSelectedPreviewFailed(false);
      return;
    }

    const selectedActivityIsVisible = visibleActivities.some(
      (activity) => activity.id === selectedActivity?.id
    );

    if (!selectedActivityIsVisible) {
      const restoredActivity = restoredSelectedActivityId
        ? visibleActivities.find(
            (activity) => activity.id === restoredSelectedActivityId
          )
        : undefined;

      setSelectedActivity(restoredActivity ?? visibleActivities[0]);
      setDownloadMessage("");
      setShowDeleteConfirm(false);
      setSelectedPreviewFailed(false);
    }
  }, [
    hasSearched,
    visibleActivities,
    selectedActivity?.id,
    restoredSelectedActivityId,
  ]);

  useEffect(() => {
    if (selectedActivity?.id) {
      window.sessionStorage.setItem(
        SEARCH_SELECTED_ACTIVITY_KEY,
        selectedActivity.id
      );
      return;
    }

    if (!hasSearched) {
      window.sessionStorage.removeItem(SEARCH_SELECTED_ACTIVITY_KEY);
    }
  }, [hasSearched, selectedActivity?.id]);

  useEffect(() => {
    setSelectedPreviewFailed(false);
  }, [selectedActivity?.id, selectedActivity?.previewDataUrl]);

  useEffect(() => {
    setMetadataDraft(
      selectedActivity
        ? activityToInlineMetadataDraft(selectedActivity)
        : null
    );
    setMetadataMessage("");
  }, [selectedActivity?.id]);

  useEffect(() => {
    let isMounted = true;

    async function loadCreatorDisplayName() {
      const displayName = await getUserDisplayName(selectedActivity?.createdBy);

      if (isMounted) {
        setCreatorDisplayName(displayName);
      }
    }

    loadCreatorDisplayName();

    return () => {
      isMounted = false;
    };
  }, [selectedActivity?.createdBy]);

  useEffect(() => {
    function isTypingTarget(target: EventTarget | null) {
      if (!(target instanceof HTMLElement)) {
        return false;
      }

      return Boolean(
        target.closest(
          'input, textarea, select, button, [contenteditable="true"], [role="textbox"]'
        )
      );
    }

    function handleArrowNavigation(event: KeyboardEvent) {
      if (
        !selectedActivity ||
        visibleActivities.length === 0 ||
        isTypingTarget(event.target)
      ) {
        return;
      }

      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") {
        return;
      }

      const currentIndex = visibleActivities.findIndex(
        (activity) => activity.id === selectedActivity.id
      );

      if (currentIndex === -1) {
        return;
      }

      const nextIndex =
        event.key === "ArrowDown"
          ? Math.min(currentIndex + 1, visibleActivities.length - 1)
          : Math.max(currentIndex - 1, 0);

      if (nextIndex === currentIndex) {
        event.preventDefault();
        return;
      }

      event.preventDefault();

      const nextActivity = visibleActivities[nextIndex];

      setSelectedActivity(nextActivity);
      setSelectedPreviewFailed(false);
      setDownloadMessage("");
      setActionMessage("");
      setShowDeleteConfirm(false);

      window.requestAnimationFrame(() => {
        activityRowRefs.current[nextActivity.id]?.scrollIntoView({
          block: "nearest",
          inline: "nearest",
          behavior: "smooth",
        });
      });
    }

    window.addEventListener("keydown", handleArrowNavigation);

    return () => {
      window.removeEventListener("keydown", handleArrowNavigation);
    };
  }, [selectedActivity, visibleActivities]);

  function handleSelectActivity(activity: ActivityWithSource) {
    if (
      activity.id !== selectedActivity?.id &&
      !confirmDiscardMetadataChanges()
    ) {
      return;
    }

    setSelectedActivity(activity);
    setSelectedPreviewFailed(false);
    setDownloadMessage("");
    setActionMessage("");
    setShowDeleteConfirm(false);
  }


  async function handleSaveMetadata() {
    if (
      !selectedActivity ||
      !metadataDraft ||
      isSavingMetadata ||
      !canManageSelectedActivity
    ) {
      return;
    }

    setMetadataMessage("");
    setActionMessage("");
    setDownloadMessage("");

    if (!isValidInlineMetadataDraft(metadataDraft)) {
      setMetadataMessage(
        "Number of Players must be blank or a whole number greater than 0."
      );
      return;
    }

    setIsSavingMetadata(true);

    try {
      const updatedActivity = await updateSupabaseActivityPreviewMetadata(
        selectedActivity.id,
        {
          fieldLocation: metadataDraft.fieldLocation,
          gamePhase: metadataDraft.gamePhase,
          category: metadataDraft.category,
          numberOfPlayers: metadataDraft.numberOfPlayers.trim()
            ? Number(metadataDraft.numberOfPlayers)
            : "",
          positionsInvolved: metadataDraft.positionsInvolved,
          visibility: metadataDraft.visibility,
        }
      );

      const updatedWithSource: ActivityWithSource = {
        ...updatedActivity,
        source: "supabase",
      };

      setActivities((currentActivities) =>
        currentActivities.map((activity) =>
          activity.id === updatedActivity.id ? updatedWithSource : activity
        )
      );
      setSelectedActivity(updatedWithSource);
      setMetadataDraft(activityToInlineMetadataDraft(updatedActivity));
      setMetadataMessage("Metadata saved.");
      router.refresh();
    } catch (error) {
      console.error("Unable to save activity metadata.", error);
      setMetadataMessage(
        error instanceof Error
          ? error.message
          : "Metadata could not be saved."
      );
    } finally {
      setIsSavingMetadata(false);
    }
  }


  async function handleCreateCopy() {
    if (!confirmDiscardMetadataChanges()) {
      return;
    }

    if (!selectedActivity || isCreatingCopy) return;

    setDownloadMessage("");
    setActionMessage("");
    setShowDeleteConfirm(false);
    setIsCreatingCopy(true);

    try {
      if (selectedActivity.isCurriculumActivity) { router.push(`/create/curriculum/${selectedActivity.id}`); return; }
      const copiedActivity = await duplicateSupabaseActivity(selectedActivity.id);
      router.push(`/activity/${copiedActivity.id}/edit`);
    } catch (error) {
      console.error("Supabase activity copy failed.", error);
      setActionMessage("This activity could not be copied. Please try again.");
      setIsCreatingCopy(false);
    }
  }

  function handleDeleteClick() {
    setDownloadMessage("");
    setActionMessage("");

    if (!selectedActivity) return;

    setShowDeleteConfirm(true);
  }

  async function handleConfirmDelete() {
    if (!selectedActivity) return;

    const activityToDelete = selectedActivity;

    try {
      await deleteSupabaseActivity(activityToDelete.id);

      setSelectedActivity(undefined);
      setShowDeleteConfirm(false);
      setDownloadMessage("");
      await loadActivities();
      setActionMessage("Activity deleted.");
      router.refresh();
    } catch (error) {
      console.error("Supabase delete failed.", error);
      setActionMessage("This activity could not be deleted from Supabase.");
      setShowDeleteConfirm(false);
    }
  }

  const canManageSelectedActivity = canManageActivity(
    selectedActivity,
    currentProfile
  );

  return (
    <div className="grid w-full min-w-0 max-w-full grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
      <section className="w-full min-w-0 max-w-full rounded-xl bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-xl font-bold">Results</h2>
            <p className="mt-2 text-sm text-slate-600">
              Enter search criteria above, then click Search to view matching
              activities.
            </p>
          </div>

          <div className="rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-700">
            {isLoadingActivities ? "Loading activities..." : resultsCountText}
          </div>
        </div>

        {actionMessage && (
          <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-700">
            {actionMessage}
          </div>
        )}

        <div className="mt-6 min-w-0 overflow-clip rounded-lg border border-slate-200">
          <div className="grid grid-cols-[minmax(0,1.05fr)_minmax(0,1.2fr)_minmax(0,.85fr)] sticky top-[73px] z-20 gap-2 bg-slate-100 px-2 py-3 text-xs font-semibold text-slate-700 shadow-sm 2xl:hidden">
            <div>Activity</div><div className="min-w-0 break-words">Category / Phase</div><div>Created</div>
          </div>
          <div className="hidden grid-cols-[minmax(0,1.4fr)_minmax(0,.85fr)_minmax(0,.9fr)_minmax(0,.9fr)_minmax(0,.85fr)_auto] sticky top-[73px] z-20 bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-700 shadow-sm 2xl:grid 2xl:gap-2">
            <div>Activity</div>
            <div>Location</div>
            <div>Phase</div>
            <div>Category</div>
            <div>Created</div>
            <div>Actions</div>
          </div>

          {isLoadingActivities ? (
            <div className="px-4 py-8 text-sm text-slate-500">
              Loading activities...
            </div>
          ) : !hasSearched ? (
            <div className="px-4 py-8 text-sm text-slate-500">
              No results yet. Enter at least one search criteria and click
              Search.
            </div>
          ) : visibleActivities.length === 0 ? (
            <div className="px-4 py-6 text-sm text-slate-500">
              No activities match the current filters.
            </div>
          ) : (
            visibleActivities.map((activity) => {
              const isSelected = activity.id === selectedActivity?.id;

              return (
                <div
                  key={activity.id}
                  ref={(element) => {
                    activityRowRefs.current[activity.id] = element;
                  }}
                  tabIndex={-1}
                  onClick={() => handleSelectActivity(activity)}
                  className={`cursor-pointer scroll-mt-[132px] border-t border-slate-200 grid grid-cols-[minmax(0,1.05fr)_minmax(0,1.2fr)_minmax(0,.85fr)] items-start gap-2 px-2 py-3 text-xs [overflow-wrap:anywhere] 2xl:grid-cols-[minmax(0,1.4fr)_minmax(0,.85fr)_minmax(0,.9fr)_minmax(0,.9fr)_minmax(0,.85fr)_auto] 2xl:items-center 2xl:px-4 2xl:py-4 2xl:text-sm ${
                    isSelected ? "bg-slate-100" : "bg-white hover:bg-slate-50"
                  }`}
                >
                  <div className="min-w-0">
                    <div className="break-words font-semibold text-slate-800">
                      {activity.activityName}
                      {activity.isCurriculumActivity && <span className="ml-1 text-xs text-slate-500">Curriculum</span>}
                    </div>

                    <div className="mt-1 min-w-0 text-xs text-slate-500">
                      {getActivityOriginLabel(activity).startsWith("Imported from: ") ? (
                        <>
                          <div>Imported from:</div>
                          <div className="break-words">
                            {getActivityOriginLabel(activity).slice("Imported from: ".length)}
                          </div>
                        </>
                      ) : (
                        <div className="break-words">{getActivityOriginLabel(activity)}</div>
                      )}
                    </div>

                    {activity.hidden && (
                      <div className="mt-1 text-xs font-semibold text-amber-600">
                        Hidden — admin only
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 text-slate-600 2xl:hidden">
                    <div>{activity.category || "—"}</div>
                    <div className="mt-2 border-t border-slate-200 pt-2">{activity.gamePhase || "—"}</div>
                    <div className="mt-2 text-xs text-slate-500">Location: {activity.fieldLocation || "—"}</div>
                  </div>
                  <div className="hidden min-w-0 text-slate-600 2xl:block">{activity.fieldLocation || "—"}</div>
                  <div className="hidden min-w-0 text-slate-600 2xl:block">{activity.gamePhase || "—"}</div>
                  <div className="hidden min-w-0 text-slate-600 2xl:block">{activity.category || "—"}</div>
                  <div className="min-w-0 text-slate-600">
                    {formatDate(activity.createdAt)}
                    <div className="mt-2 2xl:hidden">
                      <Link href={`/activity/${activity.id}`} onClick={(event) => event.stopPropagation()} className="inline-flex rounded-md bg-slate-900 px-2 py-1.5 text-xs font-semibold text-white">Open</Link>
                    </div>
                  </div>
                  <div className="hidden 2xl:flex">
                    <Link href={`/activity/${activity.id}`} onClick={(event) => event.stopPropagation()} className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white">Open</Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      <section className="w-full min-w-0 max-w-full rounded-xl bg-white p-4 shadow-sm sm:p-6 xl:sticky xl:top-24 xl:max-h-[calc(100vh-7rem)] xl:self-start xl:overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-slate-900">Activity Detail</h2>
          {curriculumError && <p role="alert" className="text-xs text-red-700">Curriculum associations unavailable; refresh to retry filters.</p>}

          {selectedActivity && (
            <div className="ab3-detail-actions grid w-full min-w-0 max-w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap sm:items-center sm:justify-end">
              <ActivityDownloadButton
                    activity={selectedActivity}
                    onMessage={setDownloadMessage}
                  />

              {selectedActivity.isCurriculumActivity && <AddToSessionButton activityId={selectedActivity.id} onMessage={setActionMessage}/>}
              <button
                type="button"
                onClick={handleCreateCopy}
                disabled={isCreatingCopy}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isCreatingCopy ? "Creating Copy..." : "Create Copy"}
              </button>

              {canManageSelectedActivity && (
                <>
                  <Link
                    href={`/activity/${selectedActivity.id}/edit`}
                    className="rounded-lg border border-[#0d2140] bg-white px-3 py-1.5 text-sm font-semibold text-[#0d2140]"
                  >
                    {selectedActivity.creatorState ? "Edit" : "Edit Metadata"}
                  </Link>

                  <button
                    type="button"
                    onClick={handleDeleteClick}
                    className="rounded-lg border border-red-300 px-3 py-1.5 text-sm font-semibold text-red-700"
                  >
                    Delete
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {showDeleteConfirm && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <div className="font-semibold">
              Delete this activity permanently?
            </div>
            <div className="mt-1">
              This removes the activity and its uploaded file from Supabase.
            </div>

            <div className="mt-4 flex flex-wrap justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowDeleteConfirm(false)}
                className="rounded-lg border border-red-300 bg-white px-4 py-2 font-semibold text-red-700"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleConfirmDelete}
                className="rounded-lg bg-red-700 px-4 py-2 font-semibold text-white"
              >
                Delete Activity
              </button>
            </div>
          </div>
        )}

        {!selectedActivity ? (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">
            Search for an activity, then select a result to see activity
            details.
          </div>
        ) : (
          <>
            <div className="mt-4 flex w-full max-w-full min-h-64 min-w-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-4 text-center text-sm text-slate-500">
              {selectedPreviewFailed ? (
                <PreviewFallback />
              ) : selectedActivity.previewDataUrl &&
                selectedActivity.fileType === "application/pdf" ? (
                <iframe
                  src={selectedActivity.previewDataUrl}
                  title={`${selectedActivity.activityName} PDF preview`}
                  className="h-80 w-full min-w-0 max-w-full rounded-lg border border-slate-200"
                  onError={() => setSelectedPreviewFailed(true)}
                />
              ) : selectedActivity.previewDataUrl ? (
                <img
                  src={selectedActivity.previewDataUrl}
                  alt={`${selectedActivity.activityName} preview`}
                  className="max-h-80 w-full min-w-0 max-w-full rounded-lg object-contain"
                  onError={() => setSelectedPreviewFailed(true)}
                />
              ) : (
                <PreviewFallback />
              )}
            </div>

            <div className="mt-6 grid w-full min-w-0 max-w-full grid-cols-1 gap-3 text-sm">
              <div className="min-w-0">
                <div className="font-semibold text-slate-700">
                  Activity Name
                </div>
                <div className="break-words text-slate-600">
                  {selectedActivity.activityName}
                </div>
                <div className="mt-2">
                  <div className="flex flex-wrap gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
{getActivityOriginLabel(selectedActivity)}
                    </span>
                    {selectedActivity.creatorState && (
                      <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">
                        {getActivityCreatorFrameCount(selectedActivity.creatorState)} {getActivityCreatorFrameCount(selectedActivity.creatorState) === 1 ? "tab" : "tabs"}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {metadataDraft && (
                <InlineActivityMetadataFields
                  activity={selectedActivity}
                  canEdit={canManageSelectedActivity}
                  draft={metadataDraft}
                  onDraftChange={setMetadataDraft}
                  disabled={isSavingMetadata}
                />
              )}

              <div>
                <div className="font-semibold text-slate-700">
                  Activity Details
                </div>
                <ActivityDetailsMarkdown
                  value={selectedActivity.activityDetails}
                  className="text-slate-600"
                />
              </div>

              <div className="grid min-w-0 gap-3 sm:grid-cols-2">
                <div>
                  <div className="font-semibold text-slate-700">
                    Created Date
                  </div>
                  <div className="text-slate-600">
                    {formatDate(selectedActivity.createdAt)}
                  </div>
                </div>

                <div>
                  <div className="font-semibold text-slate-700">
                    Last Updated
                  </div>
                  <div className="text-slate-600">
                    {formatDate(selectedActivity.updatedAt)}
                  </div>
                </div>
              </div>

              <div>
                <div className="font-semibold text-slate-700">
                  Created By
                </div>
                <div className="break-words text-slate-600">
                  {creatorDisplayName}
                </div>
              </div>
            </div>

            {canManageSelectedActivity && (
              <div className="mt-5 flex justify-end">
                <button
                  type="button"
                  onClick={handleSaveMetadata}
                  disabled={isSavingMetadata || !metadataDraft}
                  className="rounded-lg bg-[#0d2140] px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSavingMetadata ? "Saving..." : "Save"}
                </button>
              </div>
            )}

            {downloadMessage && (
              <div className="mt-4 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700">
                {downloadMessage}
              </div>
            )}

            {metadataMessage && (
              <div className={`mt-4 rounded-lg border p-3 text-sm ${
                metadataMessage === "Metadata saved."
                  ? "border-blue-200 bg-blue-50 text-blue-700"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}>
                {metadataMessage}
              </div>
            )}

          </>
        )}
      </section>
    </div>
  );
}