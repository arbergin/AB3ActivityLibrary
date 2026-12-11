"use client";

import Link from "next/link";
import UserAnalytics from "@/components/UserAnalytics";
import { getShareDenials, setSharePermission } from "@/lib/activitySharing";
import { listActivityJsonExportPermissions, setActivityJsonExportPermission } from "@/lib/activityJsonExport";
import { useEffect, useMemo, useState } from "react";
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
  const [updatingSharePermission, setUpdatingSharePermission] = useState<string|null>(null);
  const [jsonExportUsers, setJsonExportUsers] = useState<string[]>([]);
  const [jsonPermissionsLoaded, setJsonPermissionsLoaded] = useState(false);
  const [updatingJsonPermission, setUpdatingJsonPermission] = useState<string | null>(null);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [lastLogins, setLastLogins] = useState<Record<string, string | null>>({});
  const [lastLoginUnavailable, setLastLoginUnavailable] = useState(false);
  const [isUpdatingPermissionUserId, setIsUpdatingPermissionUserId] = useState<string | undefined>(undefined);
  const [isUpdatingRoleUserId, setIsUpdatingRoleUserId] = useState<
    string | undefined
  >(undefined);
  const [editingUserNames, setEditingUserNames] = useState<Record<string, string>>(
    {}
  );
  const [isUpdatingNameUserId, setIsUpdatingNameUserId] = useState<
    string | undefined
  >(undefined);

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
  const [isUpdatingClubUserId, setIsUpdatingClubUserId] = useState<string | undefined>(undefined);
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
      const nextEditingNames: Record<string, string> = {};
      profiles.forEach((userProfile) => {
        nextEditingNames[userProfile.id] = userProfile.name || "";
      });
      setEditingUserNames(nextEditingNames);
      try {
        const token = await getAccessToken();
        if (!token) throw new Error("Missing session");
        const response = await fetch("/api/admin/user-last-logins", {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Unable to retrieve last logins");
        const result = await response.json() as { lastLogins: Record<string, string | null> };
        setLastLogins(result.lastLogins);
        setLastLoginUnavailable(false);
      } catch {
        setLastLogins({});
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

  async function handleClubChange(userId: string, clubId: string) {
    setIsUpdatingClubUserId(userId);
    setUserManagementMessage("");
    try {
      const updatedProfile = await updateUserClub(userId, clubId || null);
      setUserProfiles((current) => current.map((profile) =>
        profile.id === userId ? updatedProfile : profile
      ));
      setUserManagementMessage("User club assignment updated.");
    } catch (error) {
      setUserManagementMessage(error instanceof Error ? error.message : "Unable to assign club.");
    } finally {
      setIsUpdatingClubUserId(undefined);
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


  function handleUserNameInputChange(userId: string, nextName: string) {
    setEditingUserNames((currentNames) => ({
      ...currentNames,
      [userId]: nextName,
    }));
  }

  async function handleSaveUserName(userProfile: UserProfile) {
    setUserManagementMessage("");

    const trimmedName = (editingUserNames[userProfile.id] || "").trim();

    if (!trimmedName) {
      setUserManagementMessage("Name is required.");
      return;
    }

    if (trimmedName === (userProfile.name || "")) {
      setUserManagementMessage("Name is already up to date.");
      return;
    }

    setIsUpdatingNameUserId(userProfile.id);

    try {
      const updatedProfile = await updateUserName(userProfile.id, trimmedName);

      setUserProfiles((currentProfiles) =>
        currentProfiles.map((currentProfile) =>
          currentProfile.id === userProfile.id ? updatedProfile : currentProfile
        )
      );

      setEditingUserNames((currentNames) => ({
        ...currentNames,
        [updatedProfile.id]: updatedProfile.name || "",
      }));

      setUserManagementMessage(`${updatedProfile.email} name was updated.`);
    } catch (error) {
      console.error("Unable to update user name.", error);
      setUserManagementMessage(
        error instanceof Error
          ? error.message
          : "Unable to update this user name. Confirm your account is an admin."
      );
    } finally {
      setIsUpdatingNameUserId(undefined);
    }
  }

  async function handleRoleChange(userId: string, nextRole: UserRole) {
    setUserManagementMessage("");

    if (userId === currentUserId) {
      setUserManagementMessage(
        "You cannot change your own role here. This prevents accidentally removing your own admin access."
      );
      return;
    }

    setIsUpdatingRoleUserId(userId);

    try {
      const updatedProfile = await updateUserRole(userId, nextRole);

      setUserProfiles((currentProfiles) =>
        currentProfiles.map((userProfile) =>
          userProfile.id === userId ? updatedProfile : userProfile
        )
      );

      setUserManagementMessage(
        `${updatedProfile.email} was updated to ${updatedProfile.role}.`
      );
    } catch (error) {
      console.error("Unable to update role.", error);
      setUserManagementMessage(
        "Unable to update this user role. Confirm your account is an admin."
      );
    } finally {
      setIsUpdatingRoleUserId(undefined);
    }
  }

  async function handleSharePermissionChange(userId:string, allowed:boolean) {
    if(!allowed && !window.confirm("Disable activity sharing and revoke this user's active links?"))return;
    setUpdatingSharePermission(userId);
    try { await setSharePermission(userId,allowed); setShareDeniedUsers(current=>allowed?current.filter(id=>id!==userId):[...new Set([...current,userId])]); setUserManagementMessage(allowed?"Activity sharing enabled.":"Activity sharing disabled; active links revoked."); }
    catch(error){setUserManagementMessage(error instanceof Error?error.message:"Unable to update sharing permission.");}
    finally{setUpdatingSharePermission(null);}
  }

  async function handleJsonExportPermissionChange(userId: string, allowed: boolean) {
    if (updatingJsonPermission || !jsonPermissionsLoaded) return;
    setUpdatingJsonPermission(userId);
    setUserManagementMessage("");
    try {
      await setActivityJsonExportPermission(userId, allowed);
      setJsonExportUsers(current => allowed ? [...new Set([...current, userId])] : current.filter(id => id !== userId));
      setUserManagementMessage(`JSON export ${allowed ? "enabled" : "disabled"}.`);
    } catch (error) {
      setUserManagementMessage(error instanceof Error ? error.message : "Unable to update JSON export permission.");
    } finally {
      setUpdatingJsonPermission(null);
    }
  }

  async function handleNoDetailsPermissionChange(userId: string, allowed: boolean) {
    setIsUpdatingPermissionUserId(userId);
    setUserManagementMessage("");
    try {
      const updated = await updateUserNoDetailsPermission(userId, allowed);
      setUserProfiles((current) => current.map((user) => user.id === userId ? updated : user));
      if (userId === currentUserId) setProfile(updated);
      setUserManagementMessage(`No Activity Details search ${allowed ? "enabled" : "disabled"} for ${updated.email}.`);
    } catch (error) {
      setUserManagementMessage(error instanceof Error ? error.message : "Unable to update search permission.");
    } finally {
      setIsUpdatingPermissionUserId(undefined);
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
    setResetPasswordUserId(undefined);
    setDeleteUserId(userId);
    setUserManagementMessage("");
  }

  async function handleConfirmDeleteUser() {
    if (!deleteUserId || isDeletingUser) {
      return;
    }

    setUserManagementMessage("");

    if (deleteUserId === currentUserId) {
      setUserManagementMessage("You cannot delete your own account.");
      return;
    }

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
          userId: deleteUserId,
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
    } catch (error) {
      console.error("Unable to delete user.", error);
      setUserManagementMessage("Unexpected error while deleting user.");
    } finally {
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

  const deleteUser = userProfiles.find(
    (userProfile) => userProfile.id === deleteUserId
  );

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

                  {deleteUser && (
                    <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-4">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <h4 className="font-bold text-red-900">
                            Delete User
                          </h4>
                          <p className="mt-1 text-sm text-red-800">
                            Delete {deleteUser.name || deleteUser.email}? This removes their Auth
                            account and profile row.
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => setDeleteUserId(undefined)}
                          className="rounded-lg border border-red-300 bg-white px-3 py-2 text-sm font-semibold text-red-800"
                        >
                          Cancel
                        </button>
                      </div>

                      <div className="mt-4 flex justify-end">
                        <button
                          type="button"
                          onClick={handleConfirmDeleteUser}
                          disabled={isDeletingUser}
                          className="rounded-lg bg-red-700 px-4 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {isDeletingUser ? "Deleting..." : "Delete User"}
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="relative mt-5 overflow-visible rounded-lg border border-slate-200">
                    <div className="hidden 2xl:grid 2xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1.65fr)_minmax(0,1.05fr)_minmax(0,1.15fr)_minmax(0,0.95fr)_minmax(0,0.55fr)_minmax(0,0.8fr)] gap-3 bg-slate-100 px-4 py-3 text-sm font-semibold text-slate-700">
                      <div>Name / Edit</div>
                      <div>Email / Role</div>
                      <div>Club</div>
                      <div>Change Role</div>
                      <div>Password</div>
                      <div>Actions</div>
                      <div>Last Login</div>
                    </div>

                    {isLoadingUsers ? (
                      <div className="px-4 py-6 text-sm text-slate-500">
                        Loading users...
                      </div>
                    ) : userProfiles.length === 0 ? (
                      <div className="px-4 py-6 text-sm text-slate-500">
                        No users found.
                      </div>
                    ) : (
                      userProfiles.map((userProfile) => {
                        const isCurrentUser = userProfile.id === currentUserId;
                        const isUpdating =
                          isUpdatingRoleUserId === userProfile.id;

                        return (
                          <div
                            key={userProfile.id}
                            className="relative grid grid-cols-1 gap-3 sm:grid-cols-2 2xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1.65fr)_minmax(0,1.05fr)_minmax(0,1.15fr)_minmax(0,0.95fr)_minmax(0,0.55fr)_minmax(0,0.8fr)] items-center border-t border-slate-200 px-4 py-4 text-sm"
                          >
                            <div className="grid min-w-0 gap-2">
                              <div className="flex min-w-0 flex-col items-start gap-2">
                                <input
                                  type="text"
                                  value={
                                    editingUserNames[userProfile.id] ??
                                    userProfile.name ??
                                    ""
                                  }
                                  onChange={(event) =>
                                    handleUserNameInputChange(
                                      userProfile.id,
                                      event.target.value
                                    )
                                  }
                                  disabled={
                                    isUpdatingNameUserId === userProfile.id
                                  }
                                  className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"
                                  placeholder="User name"
                                />

                                <button
                                  type="button"
                                  onClick={() => handleSaveUserName(userProfile)}
                                  disabled={
                                    isUpdatingNameUserId === userProfile.id ||
                                    (editingUserNames[userProfile.id] || "").trim() ===
                                      (userProfile.name || "")
                                  }
                                  className="rounded-md border border-blue-300 px-2.5 py-1.5 text-xs font-semibold text-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                  {isUpdatingNameUserId === userProfile.id
                                    ? "Saving..."
                                    : "Save"}
                                </button>
                              </div>

                              {isCurrentUser && (
                                <div className="text-xs font-semibold text-slate-500">
                                  Current logged-in user
                                </div>
                              )}
                            </div>

                            <div className="grid min-w-0 gap-2 text-slate-700">
                              <div className="min-w-0 [overflow-wrap:anywhere]">{userProfile.email}</div>
                              <div><RoleBadge role={userProfile.role} /></div>
                            </div>

                            <div className="min-w-0">
                              <select
                                value={userProfile.club_id || ""}
                                onChange={(event) => handleClubChange(userProfile.id, event.target.value)}
                                disabled={isUpdatingClubUserId === userProfile.id}
                                className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100"
                              >
                                <option value="">No Club</option>
                                {clubs.map((club) => (
                                  <option key={club.id} value={club.id}>{club.name}</option>
                                ))}
                              </select>
                            </div>

                            <div className="min-w-0">
                              <select
                                value={userProfile.role}
                                disabled={isCurrentUser || isUpdating}
                                onChange={(event) =>
                                  handleRoleChange(
                                    userProfile.id,
                                    event.target.value as UserRole
                                  )
                                }
                                className="w-full min-w-0 rounded-lg border border-slate-300 px-3 py-2 disabled:bg-slate-100 disabled:text-slate-500"
                              >
                                <option value="user">user</option>
                                <option value="admin">admin</option>
                              </select>

                              {isCurrentUser && (
                                <div className="mt-1 text-xs text-slate-500">
                                  Self-change disabled
                                </div>
                              )}
                              <label className="mt-3 flex items-start gap-2 text-xs text-slate-700">
                                <input
                                  type="checkbox"
                                  className="mt-0.5 h-4 w-4 shrink-0"
                                  checked={userProfile.can_search_without_activity_details === true}
                                  disabled={isUpdatingPermissionUserId === userProfile.id}
                                  onChange={(event) => handleNoDetailsPermissionChange(userProfile.id, event.target.checked)}
                                />
                                <span>Can Search Activities Without Details</span>
                              </label>
                              <label className="mt-2 flex items-start gap-2 text-xs text-slate-700">
                                <input
                                  type="checkbox"
                                  className="mt-0.5 h-4 w-4 shrink-0"
                                  checked={userProfile.role === "admin" || jsonExportUsers.includes(userProfile.id)}
                                  disabled={userProfile.role === "admin" || !jsonPermissionsLoaded || updatingJsonPermission !== null}
                                  onChange={(event) => void handleJsonExportPermissionChange(userProfile.id, event.target.checked)}
                                />
                                <span>Can Export Activities as JSON{userProfile.role === "admin" ? " (Admin)" : ""}</span>
                              </label>
                              <label className="mt-2 flex items-start gap-2 text-xs text-slate-700">
                                <input type="checkbox" className="mt-0.5 h-4 w-4 shrink-0" checked={sharePermissionsLoaded && !shareDeniedUsers.includes(userProfile.id)} disabled={!sharePermissionsLoaded || updatingSharePermission !== null} onChange={event=>void handleSharePermissionChange(userProfile.id,event.target.checked)}/>
                                <span>Can Share Activities Publicly</span>
                              </label>
                            </div>

                            <div className="relative grid min-w-0 justify-items-start gap-2">
                              {userProfile.must_change_password ? (
                                <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-red-700">
                                  Required
                                </span>
                              ) : (
                                <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-emerald-700">
                                  Complete
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={() => openResetPassword(userProfile.id)}
                                disabled={isCurrentUser}
                                className="rounded-md border border-amber-300 px-2.5 py-1.5 text-xs font-semibold text-amber-700 disabled:opacity-50"
                              >
                                Reset Password
                              </button>

                              {resetPasswordUserId === userProfile.id &&
                                resetPasswordUser && (
                                  <form
                                    onSubmit={handleResetPassword}
                                    className="absolute bottom-full right-0 z-50 mb-2 w-[min(72rem,calc(100vw-4rem))] rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-xl"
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
                                        className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-sm font-semibold text-amber-800"
                                      >
                                        Cancel
                                      </button>
                                    </div>

                                    <div className="mt-4 grid gap-4 md:grid-cols-[1fr_auto]">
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
                            </div>

                            <div className="flex min-w-0 flex-wrap gap-2">
                              <button
                                type="button"
                                onClick={() => openDeleteUser(userProfile.id)}
                                disabled={isCurrentUser}
                                className="rounded-md border border-red-300 px-2.5 py-1.5 text-xs font-semibold text-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                              >
                                Delete
                              </button>
                            </div>

                            <div className="min-w-0 break-words text-slate-600">
                              {lastLoginUnavailable || !Object.prototype.hasOwnProperty.call(lastLogins, userProfile.id)
                                ? "Unavailable"
                                : lastLogins[userProfile.id] === null
                                  ? "Never logged in"
                                  : new Date(lastLogins[userProfile.id]!).toLocaleString(undefined, {
                                      year: "numeric", month: "short", day: "numeric",
                                      hour: "numeric", minute: "2-digit",
                                    })}
                            </div>
                          </div>
                        );
                      })
                    )}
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
      </main>
    </ProtectedPage>
  );
}