"use client";

import Link from "next/link";
import UserAnalytics from "@/components/UserAnalytics";
import { getShareDenials, setSharePermission } from "@/lib/activitySharing";
import { listActivityJsonExportPermissions, setActivityJsonExportPermission } from "@/lib/activityJsonExport";
import { useEffect, useMemo, useRef, useState } from "react";
import AppHeader from "@/components/AppHeader";
import ProtectedPage from "@/components/ProtectedPage";
import RoleBadge from "@/components/RoleBadge";
import {
  clearStoredActivities,
  getStoredActivitiesSummary,
} from "@/lib/activityStorage";
import { supabase } from "@/lib/supabaseClient";
import {
  getCurrentSessionUser,
  getCurrentUserProfile,
  isAdminProfile,
  type UserProfile,
  type UserRole,
} from "@/lib/userProfile";
import {
  getAllUserProfiles,
  updateUserName,
  updateUserRole,
  updateUserNoDetailsPermission,
} from "@/lib/userManagement";
import {
  addDropdownOption,
  deactivateDropdownOption,
  getDropdownFields,
  restoreDropdownOption,
  updateDropdownFieldLabel,
  updateDropdownOptionLabel,
  updateDropdownOptionSortOrder,
} from "@/lib/dropdownService";
import { makeDropdownValue } from "@/lib/dropdownHelpers";
import type { DropdownField, DropdownOption } from "@/lib/dropdownTypes";
import BulkUserImport from "@/components/BulkUserImport";
import { createClub, getClubs, updateUserClub, type Club } from "@/lib/clubs";

type LocalDataSummary = {
  count: number;
  storageSizeKb: number;
};

export default function SettingsPage() {
  const [localDataSummary, setLocalDataSummary] = useState<LocalDataSummary>({
    count: 0,
    storageSizeKb: 0,
  });

  const [profile, setProfile] = useState<UserProfile | undefined>(undefined);
  const [currentUserId, setCurrentUserId] = useState<string | undefined>(
    undefined
  );

  const [userProfiles, setUserProfiles] = useState<UserProfile[]>([]);
  const [shareDeniedUsers, setShareDeniedUsers] = useState<string[]>([]);
  const [sharePermissionsLoaded, setSharePermissionsLoaded] = useState(false);
  const [jsonExportUsers, setJsonExportUsers] = useState<string[]>([]);
  const [jsonPermissionsLoaded, setJsonPermissionsLoaded] = useState(false);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [lastLogins, setLastLogins] = useState<Record<string, string | null>>({});
  const [lastLoginUnavailable, setLastLoginUnavailable] = useState(false);
  const [accountStatuses,setAccountStatuses]=useState<Record<string,"active"|"deactivated">>({});
  const [accountStatusFilter,setAccountStatusFilter]=useState("all");
  const [isChangingAccountStatus,setIsChangingAccountStatus]=useState(false);
  const [lastActivities,setLastActivities]=useState<Record<string,{at:string;area:string}|null>>({});
  const [lastActivityUnavailable,setLastActivityUnavailable]=useState(false);
  const [newUserName, setNewUserName] = useState("");
  const [newUserEmail, setNewUserEmail] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [newUserRole, setNewUserRole] = useState<UserRole>("user");
  const [newUserMustChangePassword, setNewUserMustChangePassword] =
    useState(true);
  const [newUserClubId, setNewUserClubId] = useState("");
  const [clubs, setClubs] = useState<Club[]>([]);
  const [newClubName, setNewClubName] = useState("");
  const [newClubContact, setNewClubContact] = useState("");
  const [isCreatingClub, setIsCreatingClub] = useState(false);
  const [isCreatingUser, setIsCreatingUser] = useState(false);

  const [resetPasswordUserId, setResetPasswordUserId] = useState<
    string | undefined
  >(undefined);
  const [resetPasswordValue, setResetPasswordValue] = useState("");
  const [resetMustChangePassword, setResetMustChangePassword] = useState(true);
  const [isResettingPassword, setIsResettingPassword] = useState(false);

  const [deleteUserId, setDeleteUserId] = useState<string | undefined>(
    undefined
  );
  const [isDeletingUser, setIsDeletingUser] = useState(false);

  const [message, setMessage] = useState("");
  const [userManagementMessage, setUserManagementMessage] = useState("");

  const [dropdownFields, setDropdownFields] = useState<DropdownField[]>([]);
  const [isLoadingDropdowns, setIsLoadingDropdowns] = useState(false);
  const [dropdownMessage, setDropdownMessage] = useState("");
  const [dropdownSavingId, setDropdownSavingId] = useState<
    string | undefined
  >(undefined);
  const [newDropdownOptionLabels, setNewDropdownOptionLabels] = useState<
    Record<string, string>
  >({});
  const [editingDropdownFieldLabels, setEditingDropdownFieldLabels] = useState<
    Record<string, string>
  >({});
  const [editingDropdownOptionLabels, setEditingDropdownOptionLabels] =
    useState<Record<string, string>>({});

  const isAdmin = isAdminProfile(profile);
  const [settingsTab,setSettingsTab] = useState<"settings"|"analytics">("settings");

  const sortedDropdownFields = useMemo(() => {
    return [...dropdownFields].sort((a, b) => a.sort_order - b.sort_order);
  }, [dropdownFields]);

  function refreshLocalDataSummary() {
    setLocalDataSummary(getStoredActivitiesSummary());
  }

  function handleClearLocalData() {
    clearStoredActivities();
    refreshLocalDataSummary();
    setMessage("Local browser data cleared.");
  }

  async function getAccessToken() {
    const { data: sessionData } = await supabase.auth.getSession();
    return sessionData.session?.access_token;
  }

  async function loadUserProfiles() {
    setIsLoadingUsers(true);
    setAccountStatuses({});
    setJsonPermissionsLoaded(false);
    setSharePermissionsLoaded(false);
    setUserManagementMessage("");

    try {
      const profiles = await getAllUserProfiles();
      setUserProfiles(profiles);
      try {
        setJsonExportUsers(await listActivityJsonExportPermissions());
        setJsonPermissionsLoaded(true);
      } catch {
        setJsonExportUsers([]);
        setUserManagementMessage("JSON export permissions unavailable. Confirm SQL migration 16 is installed, then reload users.");
      }

      try {
        setShareDeniedUsers((await getShareDenials()).denied);
        setSharePermissionsLoaded(true);
      } catch { setShareDeniedUsers([]); setUserManagementMessage("Sharing permissions unavailable. Confirm SQL migration 18 is installed."); }
      try {
        const token = await getAccessToken();
        if (!token) throw new Error("Missing session");
        const response = await fetch("/api/admin/user-last-logins", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Unable to retrieve last logins");
        const result = await response.json() as { lastLogins: Record<string, string | null>; lastActivities:Record<string,{at:string;area:string}|null>;lastActivityUnavailable:boolean;accountStatuses:Record<string,"active"|"deactivated"> };
        setLastLogins(result.lastLogins);
        setAccountStatuses(result.accountStatuses ?? {});
        setLastActivities(result.lastActivities ?? {});
        setLastActivityUnavailable(result.lastActivityUnavailable ?? true);
        setLastLoginUnavailable(false);
      } catch {
        setLastLogins({});
        setAccountStatuses({});
        setLastActivities({});
        setLastActivityUnavailable(true);
        setLastLoginUnavailable(true);
      }
    } catch (error) {
      console.error("Unable to load user management list.", error);
      setUserManagementMessage(
        "Unable to load users. Confirm your account is an admin and the profiles RLS policies are correct."
      );
    } finally {
      setIsLoadingUsers(false);
    }
  }

  async function loadClubs() {
    try {
      setClubs(await getClubs());
    } catch (error) {
      console.error("Unable to load clubs.", error);
      setUserManagementMessage("Unable to load clubs.");
    }
  }

  async function handleCreateClub(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isCreatingClub) return;

    const name = newClubName.trim();
    if (!name) {
      setUserManagementMessage("Club Name is required.");
      return;
    }

    setIsCreatingClub(true);
    setUserManagementMessage("");
    try {
      const club = await createClub(name, newClubContact.trim());
      setClubs((current) => [...current, club].sort((a, b) => a.name.localeCompare(b.name)));
      setNewClubName("");
      setNewClubContact("");
      setUserManagementMessage(`${club.name} was added.`);
    } catch (error) {
      setUserManagementMessage(error instanceof Error ? error.message : "Unable to add club.");
    } finally {
      setIsCreatingClub(false);
    }
  }

  async function loadDropdownFields() {
    setIsLoadingDropdowns(true);
    setDropdownMessage("");

    try {
      const fields = await getDropdownFields();

      setDropdownFields(fields);

      const fieldLabelState: Record<string, string> = {};
      const optionLabelState: Record<string, string> = {};

      fields.forEach((field) => {
        fieldLabelState[field.id] = field.label;

        field.dropdown_options.forEach((option) => {
          optionLabelState[option.id] = option.label;
        });
      });

      setEditingDropdownFieldLabels(fieldLabelState);
      setEditingDropdownOptionLabels(optionLabelState);
    } catch (error) {
      console.error("Unable to load dropdown settings.", error);
      setDropdownMessage(
        "Unable to load dropdown settings. Confirm your account is an admin and the dropdown RLS policies are correct."
      );
    } finally {
      setIsLoadingDropdowns(false);
    }
  }

  async function handleSaveDropdownFieldLabel(field: DropdownField) {
    const nextLabel = editingDropdownFieldLabels[field.id]?.trim();

    if (!nextLabel) {
      setDropdownMessage("Dropdown field label cannot be blank.");
      return;
    }

    setDropdownSavingId(field.id);
    setDropdownMessage("");

    try {
      await updateDropdownFieldLabel({
        fieldId: field.id,
        label: nextLabel,
      });

      setDropdownFields((currentFields) =>
        currentFields.map((currentField) =>
          currentField.id === field.id
            ? { ...currentField, label: nextLabel }
            : currentField
        )
      );

      setDropdownMessage("Dropdown field label updated.");
    } catch (error) {
      console.error("Unable to update dropdown field label.", error);
      setDropdownMessage("Unable to update dropdown field label.");
    } finally {
      setDropdownSavingId(undefined);
    }
  }

  async function handleAddDropdownOption(field: DropdownField) {
    const nextLabel = newDropdownOptionLabels[field.id]?.trim();

    if (!nextLabel) {
      setDropdownMessage("Enter an option name first.");
      return;
    }

    const nextValue = makeDropdownValue(nextLabel);

    if (!nextValue) {
      setDropdownMessage("Enter a valid option name.");
      return;
    }

    const options = field.dropdown_options ?? [];

    const existingOption = options.find(
      (option) => option.value === nextValue
    );

    if (existingOption?.active) {
      setDropdownMessage("That option already exists.");
      return;
    }

    if (existingOption && !existingOption.active) {
      setDropdownMessage(
        "That option already exists as inactive. Use Restore instead."
      );
      return;
    }

    const nextSortOrder =
      options.length === 0
        ? 1
        : Math.max(...options.map((option) => option.sort_order)) + 1;

    setDropdownSavingId(field.id);
    setDropdownMessage("");

    try {
      await addDropdownOption({
        fieldId: field.id,
        label: nextLabel,
        value: nextValue,
        sortOrder: nextSortOrder,
      });

      setNewDropdownOptionLabels((current) => ({
        ...current,
        [field.id]: "",
      }));

      await loadDropdownFields();

      setDropdownMessage("Dropdown option added.");
    } catch (error) {
      console.error("Unable to add dropdown option.", error);
      setDropdownMessage("Unable to add dropdown option.");
    } finally {
      setDropdownSavingId(undefined);
    }
  }

  async function handleSaveDropdownOptionLabel(
    fieldId: string,
    option: DropdownOption
  ) {
    const nextLabel = editingDropdownOptionLabels[option.id]?.trim();

    if (!nextLabel) {
      setDropdownMessage("Dropdown option label cannot be blank.");
      return;
    }

    setDropdownSavingId(option.id);
    setDropdownMessage("");

    try {
      await updateDropdownOptionLabel({
        optionId: option.id,
        label: nextLabel,
      });

      setDropdownFields((currentFields) =>
        currentFields.map((field) => {
          if (field.id !== fieldId) {
            return field;
          }

          return {
            ...field,
            dropdown_options: field.dropdown_options.map((currentOption) =>
              currentOption.id === option.id
                ? { ...currentOption, label: nextLabel }
                : currentOption
            ),
          };
        })
      );

      setDropdownMessage("Dropdown option updated.");
    } catch (error) {
      console.error("Unable to update dropdown option.", error);
      setDropdownMessage("Unable to update dropdown option.");
    } finally {
      setDropdownSavingId(undefined);
    }
  }

  async function handleRemoveDropdownOption(
    fieldId: string,
    option: DropdownOption
  ) {
    setDropdownSavingId(option.id);
    setDropdownMessage("");

    try {
      await deactivateDropdownOption(option.id);

      setDropdownFields((currentFields) =>
        currentFields.map((field) => {
          if (field.id !== fieldId) {
            return field;
          }

          return {
            ...field,
            dropdown_options: field.dropdown_options.map((currentOption) =>
              currentOption.id === option.id
                ? { ...currentOption, active: false }
                : currentOption
            ),
          };
        })
      );

      setDropdownMessage(
        "Dropdown option removed from new selections. Existing saved activities will still keep this value."
      );
    } catch (error) {
      console.error("Unable to remove dropdown option.", error);
      setDropdownMessage("Unable to remove dropdown option.");
    } finally {
      setDropdownSavingId(undefined);
    }
  }

  async function handleRestoreDropdownOption(
    fieldId: string,
    option: DropdownOption
  ) {
    setDropdownSavingId(option.id);
    setDropdownMessage("");

    try {
      await restoreDropdownOption(option.id);

      setDropdownFields((currentFields) =>
        currentFields.map((field) => {
          if (field.id !== fieldId) {
            return field;
          }

          return {
            ...field,
            dropdown_options: field.dropdown_options.map((currentOption) =>
              currentOption.id === option.id
                ? { ...currentOption, active: true }
                : currentOption
            ),
          };
        })
      );

      setDropdownMessage("Dropdown option restored.");
    } catch (error) {
      console.error("Unable to restore dropdown option.", error);
      setDropdownMessage("Unable to restore dropdown option.");
    } finally {
      setDropdownSavingId(undefined);
    }
  }

  async function handleMoveDropdownOption(
    fieldId: string,
    option: DropdownOption,
    direction: "up" | "down"
  ) {
    const field = dropdownFields.find(
      (currentField) => currentField.id === fieldId
    );

    if (!field) {
      setDropdownMessage("Dropdown field could not be found.");
      return;
    }

    const activeOptions = field.dropdown_options
      .filter((currentOption) => currentOption.active)
      .sort((a, b) => a.sort_order - b.sort_order);

    const currentIndex = activeOptions.findIndex(
      (currentOption) => currentOption.id === option.id
    );

    if (currentIndex === -1) {
      setDropdownMessage("Dropdown option could not be found.");
      return;
    }

    const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;

    if (targetIndex < 0 || targetIndex >= activeOptions.length) {
      return;
    }

    const targetOption = activeOptions[targetIndex];

    setDropdownSavingId(option.id);
    setDropdownMessage("");

    try {
      await updateDropdownOptionSortOrder({
        optionId: option.id,
        sortOrder: targetOption.sort_order,
      });

      await updateDropdownOptionSortOrder({
        optionId: targetOption.id,
        sortOrder: option.sort_order,
      });

      setDropdownFields((currentFields) =>
        currentFields.map((currentField) => {
          if (currentField.id !== fieldId) {
            return currentField;
          }

          return {
            ...currentField,
            dropdown_options: currentField.dropdown_options.map(
              (currentOption) => {
                if (currentOption.id === option.id) {
                  return {
                    ...currentOption,
                    sort_order: targetOption.sort_order,
                  };
                }

                if (currentOption.id === targetOption.id) {
                  return {
                    ...currentOption,
                    sort_order: option.sort_order,
                  };
                }

                return currentOption;
              }
            ),
          };
        })
      );

      setDropdownMessage("Dropdown option order updated.");
    } catch (error) {
      console.error("Unable to reorder dropdown option.", error);
      setDropdownMessage("Unable to reorder dropdown option.");
    } finally {
      setDropdownSavingId(undefined);
    }
  }

  async function handleCreateUser(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (isCreatingUser) {
      return;
    }

    setUserManagementMessage("");

    const trimmedName = newUserName.trim();
    const trimmedEmail = newUserEmail.trim().toLowerCase();

    if (!trimmedName) {
      setUserManagementMessage("Name is required.");
      return;
    }

    if (!trimmedEmail) {
      setUserManagementMessage("Email is required.");
      return;
    }

    if (!newUserPassword) {
      setUserManagementMessage("Initial password is required.");
      return;
    }

    if (newUserPassword.length < 6) {
      setUserManagementMessage(
        "Initial password must be at least 6 characters."
      );
      return;
    }

    setIsCreatingUser(true);

    try {
      const accessToken = await getAccessToken();

      if (!accessToken) {
        setUserManagementMessage("You must be logged in to create users.");
        setIsCreatingUser(false);
        return;
      }

      const response = await fetch("/api/admin/create-user", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          password: newUserPassword,
          role: newUserRole,
          mustChangePassword: newUserMustChangePassword,
          clubId: newUserClubId || null,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setUserManagementMessage(
          result.error || "The user could not be created."
        );
        setIsCreatingUser(false);
        return;
      }

      setNewUserName("");
      setNewUserEmail("");
      setNewUserPassword("");
      setNewUserRole("user");
      setNewUserClubId("");
      setNewUserMustChangePassword(true);

      setUserManagementMessage(
        `${trimmedName} (${trimmedEmail}) was created as ${newUserRole}.`
      );

      await loadUserProfiles();
    } catch (error) {
      console.error("Unable to create user.", error);
      setUserManagementMessage("Unexpected error while creating user.");
    } finally {
      setIsCreatingUser(false);
    }
  }


  function openResetPassword(userId: string) {
    setDeleteUserId(undefined);
    setResetPasswordUserId(userId);
    setResetPasswordValue("");
    setResetMustChangePassword(true);
    setUserManagementMessage("");
  }

  async function handleResetPassword(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!resetPasswordUserId || isResettingPassword) {
      return;
    }

    setUserManagementMessage("");

    if (resetPasswordUserId === currentUserId) {
      setUserManagementMessage("You cannot reset your own password here.");
      return;
    }

    if (!resetPasswordValue) {
      setUserManagementMessage("New password is required.");
      return;
    }

    if (resetPasswordValue.length < 6) {
      setUserManagementMessage("New password must be at least 6 characters.");
      return;
    }

    setIsResettingPassword(true);

    try {
      const accessToken = await getAccessToken();

      if (!accessToken) {
        setUserManagementMessage("You must be logged in to reset passwords.");
        setIsResettingPassword(false);
        return;
      }

      const response = await fetch("/api/admin/reset-user-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          userId: resetPasswordUserId,
          password: resetPasswordValue,
          mustChangePassword: resetMustChangePassword,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setUserManagementMessage(
          result.error || "The password could not be reset."
        );
        setIsResettingPassword(false);
        return;
      }

      setUserProfiles((currentProfiles) =>
        currentProfiles.map((userProfile) =>
          userProfile.id === resetPasswordUserId
            ? result.profile
            : userProfile
        )
      );

      setResetPasswordUserId(undefined);
      setResetPasswordValue("");
      setResetMustChangePassword(true);
      setUserManagementMessage("Password was reset.");
    } catch (error) {
      console.error("Unable to reset password.", error);
      setUserManagementMessage("Unexpected error while resetting password.");
    } finally {
      setIsResettingPassword(false);
    }
  }

  function openDeleteUser(userId: string) {
    if (profileBusy || draftDirty || resetPasswordUserId || userId===currentUserId) return;
    const target=userProfiles.find(u=>u.id===userId);
    if (!target) return;
    const label=target.name || target.email;
    if (!window.confirm(`Are you sure you want to permanently delete ${label}?`)) return;
    if (!window.confirm(`Are you really sure? Permanently deleting ${label} cannot be undone. Their Auth account, profile and associated records may be removed.`)) return;
    void handleConfirmDeleteUser(userId);
  }

  async function handleConfirmDeleteUser(deleteUserId: string) {
    if (!deleteUserId || isDeletingUser) {
      return;
    }

    setUserManagementMessage("");

    if (deleteUserId === currentUserId) {
      setUserManagementMessage("You cannot delete your own account.");
      return;
    }

    setDeleteUserId(deleteUserId);
    setIsDeletingUser(true);

    try {
      const accessToken = await getAccessToken();

      if (!accessToken) {
        setUserManagementMessage("You must be logged in to delete users.");
        setIsDeletingUser(false);
        return;
      }

      const response = await fetch("/api/admin/delete-user", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          userId: deleteUserId, confirmed:true, finalConfirmed:true,
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setUserManagementMessage(
          result.error || "The user could not be deleted."
        );
        setIsDeletingUser(false);
        return;
      }

      setUserProfiles((currentProfiles) =>
        currentProfiles.filter((userProfile) => userProfile.id !== deleteUserId)
      );

      setDeleteUserId(undefined);
      setUserManagementMessage("User deleted.");
      setSelectedUserId(null);setUserDraft(null);
    } catch (error) {
      console.error("Unable to delete user.", error);
      setUserManagementMessage("Unexpected error while deleting user.");
    } finally {
      setDeleteUserId(undefined);
      setIsDeletingUser(false);
    }
  }

  useEffect(() => {
    refreshLocalDataSummary();

    async function loadProfile() {
      try {
        const currentUser = await getCurrentSessionUser();
        const currentProfile = await getCurrentUserProfile();

        setCurrentUserId(currentUser?.id);
        setProfile(currentProfile);

        if (currentProfile?.role === "admin") {
          await Promise.all([loadUserProfiles(), loadClubs(), loadDropdownFields()]);
        }
      } catch (error) {
        console.error("Unable to load current user profile.", error);
      }
    }

    loadProfile();
  }, []);

  const resetPasswordUser = userProfiles.find(
    (userProfile) => userProfile.id === resetPasswordUserId
  );


  const [userQuery,setUserQuery]=useState("");
  const [userRoleFilter,setUserRoleFilter]=useState("all");
  const [userSort,setUserSort]=useState("name");
  const [selectedUserId,setSelectedUserId]=useState<string | null>(null);
  const [userDraft,setUserDraft]=useState<{name:string;role:UserRole;club:string;search:boolean;json:boolean;share:boolean} | null>(null);
  const [isSavingProfile,setIsSavingProfile]=useState(false);
  const profileDialog=useRef<HTMLDialogElement>(null);
  const selectedUser=userProfiles.find(u=>u.id===selectedUserId);
  function clubLabel(u:UserProfile){return u.club_id ? clubs.find(c=>c.id===u.club_id)?.name || "Unknown club" : "No Club";}
  function loginLabel(id:string){return lastLoginUnavailable || !Object.prototype.hasOwnProperty.call(lastLogins,id) ? "Unavailable" : lastLogins[id]===null ? "Never logged in" : new Date(lastLogins[id]!).toLocaleString(undefined,{year:"numeric",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"});}
  function activityLabel(id:string){const entry=lastActivities[id];return lastActivityUnavailable ? "Unavailable" : entry ? new Date(entry.at).toLocaleString(undefined,{year:"numeric",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"}) : "No activity yet";}
  const visibleUsers=useMemo(()=>userProfiles.filter(u=>(userRoleFilter==="all" || u.role===userRoleFilter) && (accountStatusFilter==="all" || accountStatuses[u.id]===accountStatusFilter) && `${u.name} ${u.email} ${clubLabel(u)}`.toLowerCase().includes(userQuery.trim().toLowerCase())).sort((a,b)=>userSort==="activity" ? (Date.parse(lastActivities[b.id]?.at || "") || 0)-(Date.parse(lastActivities[a.id]?.at || "") || 0) : userSort==="email" ? a.email.localeCompare(b.email) : (a.name || "").localeCompare(b.name || "") || a.email.localeCompare(b.email)),[userProfiles,userRoleFilter,userQuery,userSort,clubs,lastActivities,accountStatuses,accountStatusFilter]);
  const draftDirty=Boolean(selectedUser && userDraft && (userDraft.name.trim()!==(selectedUser.name || "") || userDraft.role!==selectedUser.role || userDraft.club!==(selectedUser.club_id || "") || userDraft.search!==(selectedUser.can_search_without_activity_details===true) || (jsonPermissionsLoaded && userDraft.role!=="admin" && userDraft.json!==jsonExportUsers.includes(selectedUser.id)) || (sharePermissionsLoaded && userDraft.share!==!shareDeniedUsers.includes(selectedUser.id))));
  const profileBusy=isSavingProfile || isResettingPassword || isDeletingUser || isChangingAccountStatus;
  async function changeAccountStatus(user:UserProfile) {
    const status=accountStatuses[user.id];
    if (!status || profileBusy || draftDirty || resetPasswordUserId || user.id===currentUserId) return;
    const deactivate=status==="active";
    if (!window.confirm(deactivate ? `Are you sure you want to deactivate ${user.name || user.email}? Access will be blocked and public share links revoked. Saved content and permissions will be retained.` : `Are you sure you want to reactivate ${user.name || user.email}? Account access will be restored, but revoked share links will remain revoked.`)) return;
    setIsChangingAccountStatus(true);setUserManagementMessage("");
    try {
      const token=await getAccessToken();
      if (!token) throw new Error("Sign in required.");
      const response=await fetch("/api/admin/user-account-status",{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({userId:user.id,action:deactivate?"deactivate":"reactivate",confirmed:true})});
      const result=await response.json();
      if (!response.ok || (result.status!=="active" && result.status!=="deactivated")) throw new Error(result.error || "Unable to change account status.");
      setAccountStatuses(previous=>({...previous,[user.id]:result.status}));
      setUserManagementMessage(deactivate?"User deactivated. Existing public links were revoked.":"User reactivated.");
    } catch(error) {
      setAccountStatuses(previous=>{const next={...previous};delete next[user.id];return next;});
      setUserManagementMessage(`${error instanceof Error ? error.message : "Unable to change account status."} Reload the user list to verify the current status.`);
    } finally {setIsChangingAccountStatus(false);}
  }
  function accountStatusLabel(id:string) {return accountStatuses[id]==="active"?"Active":accountStatuses[id]==="deactivated"?"Deactivated":"Unavailable";}
  useEffect(()=>{const dialog=profileDialog.current;if(selectedUserId && dialog && !dialog.open)dialog.showModal();else if(!selectedUserId && dialog?.open)dialog.close();},[selectedUserId]);
  function openUserProfile(u:UserProfile){setUserManagementMessage("");setResetPasswordUserId(undefined);setDeleteUserId(undefined);setUserDraft({name:u.name || "",role:u.role,club:u.club_id || "",search:u.can_search_without_activity_details===true,json:jsonExportUsers.includes(u.id),share:!shareDeniedUsers.includes(u.id)});setSelectedUserId(u.id);}
  function closeUserProfile(){if(profileBusy)return;if((draftDirty || (resetPasswordUserId && resetPasswordValue)) && !window.confirm("Discard unsaved profile changes?"))return;setSelectedUserId(null);setUserDraft(null);setResetPasswordUserId(undefined);setResetPasswordValue("");setDeleteUserId(undefined);}
  async function saveUserProfile(){
    if(!selectedUser || !userDraft || profileBusy)return;
    const u=selectedUser,d=userDraft,id=u.id;
    if(!d.name.trim()){setUserManagementMessage("Name is required.");return;}
    if(id===currentUserId && d.role!==u.role){setUserManagementMessage("You cannot change your own role.");return;}
    if(sharePermissionsLoaded && !d.share && !shareDeniedUsers.includes(id) && !window.confirm("Disable activity sharing and revoke this user's active links?"))return;
    setIsSavingProfile(true);setUserManagementMessage("");
    const apply=(updated:UserProfile)=>{setUserProfiles(prev=>prev.map(p=>p.id===id?updated:p));if(id===currentUserId)setProfile(updated);};
    const completed:string[]=[];
    try{
      if(d.name.trim()!==(u.name || "")){apply(await updateUserName(id,d.name.trim()));completed.push("name");}
      if(d.club!==(u.club_id || "")){apply(await updateUserClub(id,d.club || null));completed.push("club");}
      if(d.role!==u.role){apply(await updateUserRole(id,d.role));completed.push("role");}
      if(d.search!==(u.can_search_without_activity_details===true)){apply(await updateUserNoDetailsPermission(id,d.search));completed.push("search permission");}
      if(jsonPermissionsLoaded && d.role!=="admin" && d.json!==jsonExportUsers.includes(id)){await setActivityJsonExportPermission(id,d.json);setJsonExportUsers(prev=>d.json?[...new Set([...prev,id])]:prev.filter(x=>x!==id));completed.push("JSON permission");}
      if(sharePermissionsLoaded && d.share!==!shareDeniedUsers.includes(id)){await setSharePermission(id,d.share);setShareDeniedUsers(prev=>d.share?prev.filter(x=>x!==id):[...new Set([...prev,id])]);completed.push("sharing permission");}
      setUserManagementMessage(`${u.email} profile saved.`);setSelectedUserId(null);setUserDraft(null);setResetPasswordUserId(undefined);setResetPasswordValue("");setDeleteUserId(undefined);
    }catch(error){setUserManagementMessage(`${completed.length ? `Saved: ${completed.join(", ")}. Remaining changes were not saved. ` : "Unable to save profile. "}${error instanceof Error ? error.message : typeof error==="object" && error && "message" in error ? String(error.message) : "Please retry."}`);}
    finally{setIsSavingProfile(false);}
  }

  return (
    <ProtectedPage>
      <main className="min-h-screen bg-slate-100 text-slate-900">
        <AppHeader />

        <section className="mx-auto max-w-6xl px-8 py-10">
          <div className="mb-6">
            <h2 className="text-2xl font-bold">Settings</h2>
            <p className="mt-2 text-slate-600">
              Manage your account, users, dropdown fields, and temporary browser
              data.
            </p>
          </div>

          {isAdmin && <nav className="mb-4 flex gap-2" aria-label="Settings tabs"><button className={`rounded-lg px-4 py-2 font-semibold ${settingsTab === "settings" ? "bg-[#0d2140] text-white" : "bg-white"}`} onClick={()=>setSettingsTab("settings")}>Settings</button><button className={`rounded-lg px-4 py-2 font-semibold ${settingsTab === "analytics" ? "bg-[#0d2140] text-white" : "bg-white"}`} onClick={()=>setSettingsTab("analytics")}>User Analytics</button></nav>}
          {isAdmin && settingsTab === "analytics" ? <UserAnalytics/> : <div className="grid gap-6">
            {isAdmin && <section className="rounded-xl bg-white p-6 shadow-sm"><h3 className="text-xl font-bold">Curriculum Administration</h3><p className="my-2 text-sm text-slate-600">Manage curricula, competencies and official activities.</p><Link className="inline-block rounded-lg bg-[#0d2140] px-4 py-2 font-semibold text-white" href="/settings/curricula">Manage Curricula</Link></section>}
            <section className="rounded-xl bg-white p-6 shadow-sm">
              <h3 className="text-xl font-bold">Account</h3>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="text-sm font-semibold text-slate-700">
                    Email
                  </div>
                  <div className="mt-2 text-base font-bold">
                    {profile?.email || "Loading..."}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="text-sm font-semibold text-slate-700">
                    Role
                  </div>
                  <div className="mt-2 flex items-center gap-2">
                    <RoleBadge role={profile?.role} />
                    {!profile?.role && (
                      <span className="text-sm text-slate-500">Loading...</span>
                    )}
                  </div>
                </div>
              </div>
            </section>

            <section className="rounded-xl bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="text-xl font-bold">User Management</h3>
                  <p className="mt-2 text-sm text-slate-600">
                    Admins can create users, reset passwords, delete users, and
                    assign roles.
                  </p>
                </div>

                {isAdmin && (
                  <div className="flex flex-wrap gap-3">
                    <Link
                      href="/settings/login-audit"
                      className="rounded-lg bg-[#0d2140] px-4 py-2 font-semibold text-white transition hover:bg-[#15345f]"
                    >
                      Login Audit
                    </Link>

                    <button
                      type="button"
                      onClick={loadUserProfiles}
                      disabled={isLoadingUsers}
                      className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isLoadingUsers ? "Refreshing..." : "Refresh Users"}
                    </button>
                  </div>
                )}
              </div>

              {!profile ? (
                <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                  Loading user access...
                </div>
              ) : !isAdmin ? (
                <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                  User management is available to admins only.
                </div>
              ) : (
                <>
                  <form
                    onSubmit={handleCreateUser}
                    className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4"
                  >
                    <h4 className="font-bold">Add User</h4>

                    <div className="mt-4 grid gap-4 md:grid-cols-[1fr_1.2fr_1fr_0.7fr_1fr_auto]">
                      <label className="grid gap-1">
                        <span className="text-sm font-semibold">Name</span>
                        <input
                          type="text"
                          value={newUserName}
                          onChange={(event) =>
                            setNewUserName(event.target.value)
                          }
                          disabled={isCreatingUser}
                          className="rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"
                          placeholder="Coach Name"
                        />
                      </label>

                      <label className="grid gap-1">
                        <span className="text-sm font-semibold">Email</span>
                        <input
                          type="email"
                          value={newUserEmail}
                          onChange={(event) =>
                            setNewUserEmail(event.target.value)
                          }
                          disabled={isCreatingUser}
                          className="rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"
                          placeholder="coach@example.com"
                        />
                      </label>

                      <label className="grid gap-1">
                        <span className="text-sm font-semibold">
                          Initial Password
                        </span>
                        <input
                          type="text"
                          value={newUserPassword}
                          onChange={(event) =>
                            setNewUserPassword(event.target.value)
                          }
                          disabled={isCreatingUser}
                          className="rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"
                          placeholder="Minimum 6 characters"
                        />
                      </label>

                      <label className="grid gap-1">
                        <span className="text-sm font-semibold">Role</span>
                        <select
                          value={newUserRole}
                          onChange={(event) =>
                            setNewUserRole(event.target.value as UserRole)
                          }
                          disabled={isCreatingUser}
                          className="rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"
                        >
                          <option value="user">user</option>
                          <option value="admin">admin</option>
                        </select>
                      </label>

                      <label className="grid gap-1">
                        <span className="text-sm font-semibold">Club</span>
                        <select
                          value={newUserClubId}
                          onChange={(event) => setNewUserClubId(event.target.value)}
                          disabled={isCreatingUser}
                          className="rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"
                        >
                          <option value="">No Club</option>
                          {clubs.map((club) => (
                            <option key={club.id} value={club.id}>{club.name}</option>
                          ))}
                        </select>
                      </label>

                      <div className="flex items-end">
                        <button
                          type="submit"
                          disabled={isCreatingUser}
                          className="w-full rounded-lg bg-[#0d2140] px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isCreatingUser ? "Adding..." : "Add User"}
                        </button>
                      </div>
                    </div>

                    <label className="mt-4 flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        checked={newUserMustChangePassword}
                        onChange={(event) =>
                          setNewUserMustChangePassword(event.target.checked)
                        }
                        disabled={isCreatingUser}
                        className="mt-1"
                      />

                      <span>
                        <span className="font-semibold">
                          Require password reset on next login
                        </span>
                        <span className="block text-slate-500">
                          The user must create a new password before accessing
                          the app.
                        </span>
                      </span>
                    </label>
                  </form>

                  <form
                    onSubmit={handleCreateClub}
                    className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4"
                  >
                    <h4 className="font-bold">Add Club</h4>
                    <div className="mt-4 grid gap-4 md:grid-cols-[1fr_1fr_auto]">
                      <label className="grid gap-1">
                        <span className="text-sm font-semibold">Club Name</span>
                        <input
                          value={newClubName}
                          onChange={(event) => setNewClubName(event.target.value)}
                          disabled={isCreatingClub}
                          className="rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"
                          placeholder="Club Name"
                        />
                      </label>
                      <label className="grid gap-1">
                        <span className="text-sm font-semibold">Club Contact</span>
                        <input
                          value={newClubContact}
                          onChange={(event) => setNewClubContact(event.target.value)}
                          disabled={isCreatingClub}
                          className="rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"
                          placeholder="Name, email, phone, or notes"
                        />
                      </label>
                      <div className="flex items-end">
                        <button
                          type="submit"
                          disabled={isCreatingClub}
                          className="w-full rounded-lg bg-[#0d2140] px-4 py-2 font-semibold text-white disabled:opacity-60"
                        >
                          {isCreatingClub ? "Adding..." : "Add Club"}
                        </button>
                      </div>
                    </div>
                  </form>

                  <BulkUserImport onImportComplete={loadUserProfiles} />

                  {userManagementMessage && (
                    <div className="mt-5 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700">
                      {userManagementMessage}
                    </div>
                  )}

                  <div className="mt-5 flex flex-wrap items-end gap-3">
                    <label className="grid flex-1 gap-1 text-sm font-medium">Search users<input value={userQuery} onChange={e=>setUserQuery(e.target.value)} placeholder="Name, email or club" className="min-w-0 rounded-lg border border-slate-300 px-3 py-2" /></label>
                    <label className="grid gap-1 text-sm font-medium">Role<select value={userRoleFilter} onChange={e=>setUserRoleFilter(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2"><option value="all">All roles</option><option value="admin">Admin</option><option value="user">User</option></select></label>
                    <label className="grid gap-1 text-sm font-medium">Status<select value={accountStatusFilter} onChange={e=>setAccountStatusFilter(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2"><option value="all">All statuses</option><option value="active">Active</option><option value="deactivated">Deactivated</option></select></label>
                    <label className="grid gap-1 text-sm font-medium">Sort<select value={userSort} onChange={e=>setUserSort(e.target.value)} className="rounded-lg border border-slate-300 px-3 py-2"><option value="name">Name</option><option value="email">Email</option><option value="activity">Last activity (newest)</option></select></label>
                  </div>
                  <p className="mt-3 text-xs text-slate-500">{visibleUsers.length} of {userProfiles.length} users · Click a row to manage the profile.</p>
                  <div className="mt-2 max-h-[65vh] overflow-auto rounded-lg border border-slate-200">
                    <div className="sticky top-0 z-10 hidden grid-cols-[minmax(0,1.2fr)_minmax(0,1.7fr)_70px_minmax(0,1fr)_90px_90px_minmax(0,1fr)_16px] gap-3 bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 lg:grid">
                      <div>Name</div><div>Email</div><div>Role</div><div>Club</div><div>Password</div><div>Status</div><div>Last Activity</div><div />
                    </div>
                    {isLoadingUsers ? <p className="p-4 text-sm text-slate-500">Loading users...</p> : visibleUsers.length===0 ? <p className="p-4 text-sm text-slate-500">No users found.</p> : visibleUsers.map(user => (
                      <button key={user.id} type="button" onClick={()=>openUserProfile(user)} className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 border-t border-slate-200 px-3 py-3 text-left text-sm hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1.7fr)_70px_minmax(0,1fr)_90px_90px_minmax(0,1fr)_16px]" aria-label={`Manage ${user.name || user.email}`}>
                        <span className="min-w-0 break-words font-semibold">{user.name || "Unnamed user"}{user.id===currentUserId && <span className="block text-[10px] font-normal text-slate-500">Current user</span>}</span>
                        <span className="col-start-1 row-start-2 min-w-0 text-xs text-slate-600 [overflow-wrap:anywhere] lg:col-auto lg:row-auto">{user.email}</span>
                        <span className="col-start-2 row-start-1 lg:col-auto lg:row-auto"><RoleBadge role={user.role}/></span>
                        <span className="min-w-0 break-words text-xs">{clubLabel(user)}</span>
                        <span className={`text-xs font-semibold ${user.must_change_password ? "text-red-700" : "text-emerald-700"}`}>{user.must_change_password ? "Required" : "Complete"}</span>
                        <span className={`text-xs font-semibold ${accountStatuses[user.id]==="active"?"text-emerald-700":accountStatuses[user.id]==="deactivated"?"text-amber-800":"text-slate-500"}`}>{accountStatusLabel(user.id)}</span>
                        <span className="min-w-0 break-words text-xs text-slate-600">{activityLabel(user.id)}</span>
                        <span className="justify-self-end text-lg text-slate-500" aria-hidden="true">›</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
            </section>

            <section className="rounded-xl bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="text-xl font-bold">Dropdown Fields</h3>
                  <p className="mt-2 text-sm text-slate-600">
                    Manage the dropdown values used for importing, searching,
                    and organizing activities. Removing an option makes it
                    inactive instead of deleting it, so older saved activities
                    keep their original metadata.
                  </p>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={loadDropdownFields}
                    disabled={isLoadingDropdowns}
                    className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isLoadingDropdowns
                      ? "Refreshing..."
                      : "Refresh Dropdowns"}
                  </button>
                )}
              </div>

              {!profile ? (
                <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                  Loading user access...
                </div>
              ) : !isAdmin ? (
                <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                  Dropdown field management is available to admins only.
                </div>
              ) : (
                <>
                  {dropdownMessage && (
                    <div className="mt-5 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700">
                      {dropdownMessage}
                    </div>
                  )}

                  {isLoadingDropdowns ? (
                    <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-500">
                      Loading dropdown fields...
                    </div>
                  ) : sortedDropdownFields.length === 0 ? (
                    <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                      No dropdown fields found. Add the starter dropdown fields
                      in Supabase first.
                    </div>
                  ) : (
                    <div className="mt-5 grid gap-5">
                      {sortedDropdownFields.map((field) => {
                        const activeOptions = field.dropdown_options
                          .filter((option) => option.active)
                          .sort((a, b) => a.sort_order - b.sort_order);

                        const inactiveOptions = field.dropdown_options
                          .filter((option) => !option.active)
                          .sort((a, b) => a.sort_order - b.sort_order);

                        return (
                          <div
                            key={field.id}
                            className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                          >
                            <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                              <div className="grid flex-1 gap-1">
                                <span className="text-sm font-semibold text-slate-700">
                                  Dropdown Field Label
                                </span>
                                <input
                                  value={
                                    editingDropdownFieldLabels[field.id] ??
                                    field.label
                                  }
                                  onChange={(event) =>
                                    setEditingDropdownFieldLabels((current) => ({
                                      ...current,
                                      [field.id]: event.target.value,
                                    }))
                                  }
                                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-base font-bold text-slate-900"
                                />
                                <span className="text-xs text-slate-500">
                                  Field key: {field.field_key}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  handleSaveDropdownFieldLabel(field)
                                }
                                disabled={dropdownSavingId === field.id}
                                className="rounded-lg bg-[#0d2140] px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                              >
                                {dropdownSavingId === field.id
                                  ? "Saving..."
                                  : "Save Field"}
                              </button>
                            </div>

                            <div className="mt-5 rounded-lg border border-slate-200 bg-white p-4">
                              <h4 className="font-bold">Add Option</h4>

                              <div className="mt-3 grid gap-3 md:grid-cols-[1fr_auto]">
                                <input
                                  value={newDropdownOptionLabels[field.id] ?? ""}
                                  onChange={(event) =>
                                    setNewDropdownOptionLabels((current) => ({
                                      ...current,
                                      [field.id]: event.target.value,
                                    }))
                                  }
                                  placeholder={`Add option for ${field.label}`}
                                  className="rounded-lg border border-slate-300 px-3 py-2"
                                />

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleAddDropdownOption(field)
                                  }
                                  disabled={dropdownSavingId === field.id}
                                  className="rounded-lg bg-[#0d2140] px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                                >
                                  {dropdownSavingId === field.id
                                    ? "Adding..."
                                    : "Add Option"}
                                </button>
                              </div>
                            </div>

                            <div className="mt-5">
                              <h4 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                                Active Options
                              </h4>

                              {activeOptions.length === 0 ? (
                                <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-500">
                                  No active options.
                                </div>
                              ) : (
                                <div className="mt-3 grid gap-3">
                                  {activeOptions.map((option, optionIndex) => (
                                    <div
                                      key={option.id}
                                      className="grid gap-3 rounded-lg border border-slate-200 bg-white p-3 md:grid-cols-[1fr_auto]"
                                    >
                                      <div>
                                        <input
                                          value={
                                            editingDropdownOptionLabels[
                                              option.id
                                            ] ?? option.label
                                          }
                                          onChange={(event) =>
                                            setEditingDropdownOptionLabels(
                                              (current) => ({
                                                ...current,
                                                [option.id]:
                                                  event.target.value,
                                              })
                                            )
                                          }
                                          className="w-full rounded-lg border border-slate-300 px-3 py-2"
                                        />
                                        <div className="mt-1 text-xs text-slate-500">
                                          Saved value: {option.value}
                                        </div>
                                      </div>

                                      <div className="flex flex-wrap items-start gap-2">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleMoveDropdownOption(
                                              field.id,
                                              option,
                                              "up"
                                            )
                                          }
                                          disabled={
                                            dropdownSavingId === option.id ||
                                            optionIndex === 0
                                          }
                                          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                                        >
                                          ↑ Up
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleMoveDropdownOption(
                                              field.id,
                                              option,
                                              "down"
                                            )
                                          }
                                          disabled={
                                            dropdownSavingId === option.id ||
                                            optionIndex ===
                                              activeOptions.length - 1
                                          }
                                          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
                                        >
                                          ↓ Down
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleSaveDropdownOptionLabel(
                                              field.id,
                                              option
                                            )
                                          }
                                          disabled={
                                            dropdownSavingId === option.id
                                          }
                                          className="rounded-lg bg-blue-600 px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                                        >
                                          {dropdownSavingId === option.id
                                            ? "Saving..."
                                            : "Save"}
                                        </button>

                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleRemoveDropdownOption(
                                              field.id,
                                              option
                                            )
                                          }
                                          disabled={
                                            dropdownSavingId === option.id
                                          }
                                          className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
                                        >
                                          Remove
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>

                            <div className="mt-5">
                              <h4 className="text-sm font-bold uppercase tracking-wide text-slate-500">
                                Inactive Options
                              </h4>

                              {inactiveOptions.length === 0 ? (
                                <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3 text-sm text-slate-500">
                                  No inactive options.
                                </div>
                              ) : (
                                <div className="mt-3 grid gap-3">
                                  {inactiveOptions.map((option) => (
                                    <div
                                      key={option.id}
                                      className="grid gap-3 rounded-lg border border-slate-200 bg-white p-3 md:grid-cols-[1fr_auto]"
                                    >
                                      <div>
                                        <div className="font-semibold text-slate-800">
                                          {option.label}
                                        </div>
                                        <div className="mt-1 text-xs text-slate-500">
                                          Saved value: {option.value}
                                        </div>
                                      </div>

                                      <div>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleRestoreDropdownOption(
                                              field.id,
                                              option
                                            )
                                          }
                                          disabled={
                                            dropdownSavingId === option.id
                                          }
                                          className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                                        >
                                          {dropdownSavingId === option.id
                                            ? "Restoring..."
                                            : "Restore"}
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              )}
            </section>

            <section className="rounded-xl bg-white p-6 shadow-sm">
              <h3 className="text-xl font-bold">Local Browser Data</h3>

              <p className="mt-2 text-sm text-slate-600">
                Supabase is now the main storage location. Local browser data is
                only kept as a temporary fallback during development.
              </p>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="text-sm font-semibold text-slate-700">
                    Local Activities
                  </div>
                  <div className="mt-2 text-2xl font-bold">
                    {localDataSummary.count}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="text-sm font-semibold text-slate-700">
                    Approx. Local Storage Size
                  </div>
                  <div className="mt-2 text-2xl font-bold">
                    {localDataSummary.storageSizeKb} KB
                  </div>
                </div>
              </div>

              {message && (
                <div className="mt-5 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-700">
                  {message}
                </div>
              )}

              <div className="mt-6 flex flex-wrap justify-end gap-3">
                <button
                  type="button"
                  onClick={refreshLocalDataSummary}
                  className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700"
                >
                  Refresh
                </button>

                <button
                  type="button"
                  onClick={handleClearLocalData}
                  className="rounded-lg border border-red-300 px-4 py-2 font-semibold text-red-700"
                >
                  Clear Local Data
                </button>
              </div>
            </section>
          </div>}
        </section>
        <dialog ref={profileDialog} aria-labelledby="user-profile-title" onCancel={e=>{e.preventDefault();closeUserProfile();}} className="m-auto max-h-[92dvh] w-[calc(100%-2rem)] max-w-xl overflow-hidden rounded-xl border border-slate-200 p-0 text-slate-900 shadow-2xl backdrop:bg-slate-900/50">
          {selectedUser && userDraft && <div className="flex max-h-[92dvh] flex-col">
            <header className="flex shrink-0 items-center justify-between gap-3 bg-[#0d2140] px-5 py-3 text-white"><h2 id="user-profile-title" className="font-bold">User Profile</h2><button type="button" onClick={closeUserProfile} disabled={profileBusy} aria-label="Close user profile" className="rounded px-2 text-xl disabled:opacity-50">×</button></header>
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
              <div><h3 className="break-words text-lg font-bold">{selectedUser.name || selectedUser.email}</h3><p className="break-all text-sm text-slate-600">{selectedUser.email}</p><p className="mt-1 text-xs text-slate-500">Last activity: {activityLabel(selectedUser.id)}{!lastActivityUnavailable && lastActivities[selectedUser.id] && ` · ${lastActivities[selectedUser.id]?.area}`}</p><p className="mt-1 text-xs text-slate-500">Last login: {loginLabel(selectedUser.id)}{selectedUser.id===currentUserId ? " · Current user" : ""}</p></div>
              {userManagementMessage && <p role="status" className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">{userManagementMessage}</p>}
              <fieldset disabled={profileBusy || Boolean(resetPasswordUserId || deleteUserId)} className="space-y-4 disabled:opacity-70">
                <section className="space-y-3 border-t pt-3"><h4 className="font-bold text-[#0d2140]">Account Information</h4>
                  <label className="grid gap-1 text-sm font-medium">Full Name<input value={userDraft.name} onChange={e=>setUserDraft({...userDraft,name:e.target.value})} className="rounded-lg border border-slate-300 px-3 py-2"/></label>
                  <div className="grid gap-3 sm:grid-cols-2"><label className="grid gap-1 text-sm font-medium">Role<select value={userDraft.role} disabled={selectedUser.id===currentUserId} onChange={e=>setUserDraft({...userDraft,role:e.target.value as UserRole})} className="rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"><option value="user">user</option><option value="admin">admin</option></select>{selectedUser.id===currentUserId && <span className="text-xs text-slate-500">Self-change disabled</span>}</label>
                  <label className="grid gap-1 text-sm font-medium">Club<select value={userDraft.club} onChange={e=>setUserDraft({...userDraft,club:e.target.value})} className="min-w-0 rounded-lg border border-slate-300 px-3 py-2"><option value="">No Club</option>{userDraft.club && !clubs.some(c=>c.id===userDraft.club) && <option value={userDraft.club}>Unknown club</option>}{clubs.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label></div>
                </section>
                <section className="space-y-3 border-t pt-3"><h4 className="font-bold text-[#0d2140]">User Permissions</h4>
                  <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={userDraft.search} onChange={e=>setUserDraft({...userDraft,search:e.target.checked})} className="mt-1 h-4 w-4"/><span>Can Search Activities Without Details</span></label>
                  <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={userDraft.role==="admin" || userDraft.json} disabled={userDraft.role==="admin" || !jsonPermissionsLoaded} onChange={e=>setUserDraft({...userDraft,json:e.target.checked})} className="mt-1 h-4 w-4"/><span>Can Export Activities as JSON{userDraft.role==="admin" ? " (Admin)" : ""}{!jsonPermissionsLoaded && <span className="block text-xs text-slate-500">Permission unavailable</span>}</span></label>
                  <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={sharePermissionsLoaded && userDraft.share} disabled={!sharePermissionsLoaded} onChange={e=>setUserDraft({...userDraft,share:e.target.checked})} className="mt-1 h-4 w-4"/><span>Can Share Activities Publicly{!sharePermissionsLoaded && <span className="block text-xs text-slate-500">Permission unavailable</span>}</span></label>
                </section>
              </fieldset>
              <section className="border-t pt-3"><h4 className="font-bold text-[#0d2140]">Password Management</h4><div className="mt-2 flex items-center justify-between gap-3"><span className={`text-sm font-semibold ${selectedUser.must_change_password ? "text-red-700":"text-emerald-700"}`}>{selectedUser.must_change_password ? "Required":"Complete"}</span><button type="button" disabled={profileBusy || selectedUser.id===currentUserId || draftDirty || Boolean(deleteUserId)} onClick={()=>openResetPassword(selectedUser.id)} className="rounded-lg border border-amber-300 px-3 py-2 text-sm font-semibold text-amber-700 disabled:opacity-50">Reset Password</button></div>
              {resetPasswordUserId === selectedUser.id &&
                                resetPasswordUser && (
                                  <form
                                    onSubmit={handleResetPassword}
                                    className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-4"
                                  >
                                    <div className="flex flex-wrap items-start justify-between gap-4">
                                      <div>
                                        <h4 className="font-bold text-amber-900">
                                          Reset Password
                                        </h4>
                                        <p className="mt-1 text-sm text-amber-800">
                                          Reset password for {resetPasswordUser.email}.
                                        </p>
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() =>
                                          setResetPasswordUserId(undefined)
                                        }
                                        disabled={isResettingPassword}
                                        className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-semibold text-amber-800"
                                      >
                                        Cancel
                                      </button>
                                    </div>

                                    <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto]">
                                      <label className="grid gap-1">
                                        <span className="text-sm font-semibold text-amber-900">
                                          New Temporary Password
                                        </span>
                                        <input
                                          type="text"
                                          value={resetPasswordValue}
                                          onChange={(event) =>
                                            setResetPasswordValue(
                                              event.target.value
                                            )
                                          }
                                          disabled={isResettingPassword}
                                          className="rounded-lg border border-amber-300 px-3 py-2 disabled:bg-slate-100"
                                          placeholder="Minimum 6 characters"
                                          autoFocus
                                        />
                                      </label>

                                      <div className="flex items-end">
                                        <button
                                          type="submit"
                                          disabled={isResettingPassword}
                                          className="w-full rounded-lg bg-amber-700 px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                                        >
                                          {isResettingPassword
                                            ? "Resetting..."
                                            : "Reset Password"}
                                        </button>
                                      </div>
                                    </div>

                                    <label className="mt-4 flex items-start gap-3 text-sm text-amber-900">
                                      <input
                                        type="checkbox"
                                        checked={resetMustChangePassword}
                                        onChange={(event) =>
                                          setResetMustChangePassword(
                                            event.target.checked
                                          )
                                        }
                                        disabled={isResettingPassword}
                                        className="mt-1"
                                      />
                                      <span>
                                        Require this user to reset password on
                                        next login
                                      </span>
                                    </label>
                                  </form>
                                )}
              </section>
              <section className="border-t pt-3 space-y-3">
                <h4 className="font-bold text-[#0d2140]">Account Management</h4>
                <div className="flex items-center justify-between gap-3"><span className="text-sm font-medium">Account Status</span><span className={`rounded-full px-2 py-1 text-xs font-semibold ${accountStatuses[selectedUser.id]==="active"?"bg-emerald-100 text-emerald-800":accountStatuses[selectedUser.id]==="deactivated"?"bg-amber-100 text-amber-900":"bg-slate-100 text-slate-600"}`}>{accountStatusLabel(selectedUser.id)}</span></div>
                <div className="flex items-center justify-between gap-3"><div><h4 className="font-semibold text-sm">{accountStatuses[selectedUser.id]==="deactivated"?"Reactivate User":"Deactivate User"}</h4><p className="text-xs text-slate-500">{accountStatuses[selectedUser.id]==="deactivated"?"Restore access; previously revoked links stay revoked.":"Block access and revoke public links, retaining saved data and permissions."}</p></div><button type="button" disabled={profileBusy || selectedUser.id===currentUserId || draftDirty || Boolean(resetPasswordUserId) || !accountStatuses[selectedUser.id]} onClick={()=>void changeAccountStatus(selectedUser)} className="shrink-0 rounded-lg border border-amber-300 px-3 py-2 text-sm font-semibold text-amber-800 disabled:opacity-50">{isChangingAccountStatus?"Updating...":accountStatuses[selectedUser.id]==="deactivated"?"Reactivate User":"Deactivate User"}</button></div>
                <div className="flex items-center justify-between gap-3 border-t pt-3"><div><h4 className="font-bold text-red-700">Permanently Delete User</h4><p className="text-xs text-slate-500">Remove the account permanently. This cannot be undone.</p></div><button type="button" disabled={profileBusy || selectedUser.id===currentUserId || draftDirty || Boolean(resetPasswordUserId)} onClick={()=>openDeleteUser(selectedUser.id)} className="shrink-0 rounded-lg border border-red-300 px-3 py-2 text-sm font-semibold text-red-700 disabled:opacity-50">{isDeletingUser?"Deleting...":"Delete User"}</button></div>
              </section>
              {draftDirty && <p className="text-xs text-slate-500">Save or cancel profile changes before resetting a password or changing account status.</p>}
            </div>
            <footer className="flex shrink-0 justify-end gap-2 border-t bg-slate-50 px-5 py-3"><button type="button" onClick={closeUserProfile} disabled={profileBusy} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-50">Cancel</button><button type="button" onClick={()=>void saveUserProfile()} disabled={profileBusy || !draftDirty || Boolean(resetPasswordUserId || deleteUserId)} className="rounded-lg bg-[#0d2140] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{isSavingProfile ? "Saving...":"Save Changes"}</button></footer>
          </div>}
        </dialog>
      </main>
    </ProtectedPage>
  );
}