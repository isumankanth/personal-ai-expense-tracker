"use client";

import Link from "next/link";
import { useState, useMemo } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  FolderPlus,
  AlertCircle,
  Loader2,
  LogIn,
  Check,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
import { useExpenses } from "@/hooks/use-expenses";
import { DEFAULT_CATEGORIES } from "@/lib/constants/categories";
import { ALLOWED_CATEGORY_ICONS } from "@/lib/validation/category";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

const PRESET_COLORS = [
  "#2563EB",
  "#EA580C",
  "#16A34A",
  "#7C3AED",
  "#0891B2",
  "#DC2626",
  "#DB2777",
  "#0D9488",
  "#4F46E5",
  "#64748B",
];

export function CategoriesManager() {
  const { user, loading: authLoading } = useAuth();
  const {
    categories,
    loading,
    createCategory,
    updateCategory,
    deleteCategory,
  } = useExpenses();

  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("#2563EB");
  const [newIcon, setNewIcon] = useState("tag");
  const [newParentId, setNewParentId] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState({ name: "", color: "#2563EB", icon: "tag" });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [reassignmentState, setReassignmentState] = useState(null);
  const [reassignToId, setReassignToId] = useState("");
  const [deleting, setDeleting] = useState(false);

  const rootCategories = useMemo(
    () => categories.filter((cat) => !cat.parent_id),
    [categories]
  );

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError("");
    if (!newName.trim()) {
      setFormError("Please enter a category name.");
      return;
    }

    setSubmitting(true);
    try {
      await createCategory({
        name: newName.trim(),
        color: newColor,
        icon: newIcon,
        parent_id: newParentId || null,
      });
      setNewName("");
      setNewParentId("");
    } catch (err) {
      setFormError(err.message || "Failed to create category.");
    } finally {
      setSubmitting(false);
    }
  };

  const startEdit = (cat) => {
    setEditingId(cat.id);
    setEditForm({
      name: cat.name,
      color: cat.color || "#2563EB",
      icon: cat.icon || "tag",
    });
    setFormError("");
  };

  const handleSaveEdit = async (id) => {
    if (!editForm.name.trim()) {
      setFormError("Category name cannot be empty.");
      return;
    }
    setSubmitting(true);
    setFormError("");
    try {
      await updateCategory(id, {
        name: editForm.name.trim(),
        color: editForm.color,
        icon: editForm.icon,
      });
      setEditingId(null);
    } catch (err) {
      setFormError(err.message || "Failed to update category.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async (reassignId = null) => {
    if (!deleteTarget) return;
    setDeleting(true);
    setFormError("");
    try {
      await deleteCategory(deleteTarget.id, reassignId);
      setDeleteTarget(null);
      setReassignmentState(null);
      setReassignToId("");
    } catch (err) {
      if (err.requiresReassignment) {
        const candidates = categories.filter(
          (c) => c.id !== deleteTarget.id && c.parent_id !== deleteTarget.id
        );
        setReassignmentState({
          referenceCount: err.referenceCount,
          candidates,
        });
        setReassignToId(candidates[0]?.id || "");
      } else {
        setFormError(err.message || "Failed to delete category.");
      }
    } finally {
      setDeleting(false);
    }
  };

  if (!authLoading && !user) {
    return (
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl bg-[#EFF6FF] border border-[#BFDBFE] p-4">
          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-[#0F172A]">
              Sign in to customize categories &amp; subcategories
            </p>
            <p className="text-xs text-[#475569]">
              Below is the default category template provisioned automatically for your account.
            </p>
          </div>
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8] shrink-0"
          >
            <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
            Sign in
          </Link>
        </div>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Default Expense Categories</CardTitle>
              <CardDescription>10 structured personal finance categories</CardDescription>
            </div>
            <Badge tone="primary">{DEFAULT_CATEGORIES.length} Default</Badge>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {DEFAULT_CATEGORIES.map((category) => (
                <div
                  key={category.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-2.5"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: category.color }}
                      aria-hidden="true"
                    />
                    <h3 className="text-sm font-semibold text-[#0F172A]">
                      {category.name}
                    </h3>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {category.subcategories.map((sub) => (
                      <span
                        key={sub}
                        className="text-[11px] px-2 py-0.5 rounded-md bg-white border border-[#E2E8F0] text-[#475569]"
                      >
                        {sub}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {formError && (
        <div
          className="flex items-center gap-2 p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#DC2626]"
          role="alert"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Add Category or Subcategory</CardTitle>
            <CardDescription>
              Create custom categories, assign colors/icons, or add subcategories under existing groups
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4">
              <label
                htmlFor="cat-name-input"
                className="block text-xs font-medium text-[#0F172A] mb-1"
              >
                Name *
              </label>
              <input
                id="cat-name-input"
                type="text"
                required
                placeholder="e.g., Coffee, Subscriptions"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-sm text-[#0F172A] bg-white"
              />
            </div>

            <div className="sm:col-span-3">
              <label
                htmlFor="cat-parent-select"
                className="block text-xs font-medium text-[#0F172A] mb-1"
              >
                Parent Category (optional)
              </label>
              <select
                id="cat-parent-select"
                value={newParentId}
                onChange={(e) => setNewParentId(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A]"
              >
                <option value="">Top-level Category</option>
                {rootCategories.map((root) => (
                  <option key={root.id} value={root.id}>
                    Subcategory of {root.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="cat-icon-select"
                className="block text-xs font-medium text-[#0F172A] mb-1"
              >
                Icon
              </label>
              <select
                id="cat-icon-select"
                value={newIcon}
                onChange={(e) => setNewIcon(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white px-2.5 text-sm text-[#0F172A]"
              >
                {ALLOWED_CATEGORY_ICONS.map((iconName) => (
                  <option key={iconName} value={iconName}>
                    {iconName}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-1">
              <label
                htmlFor="cat-color-input"
                className="block text-xs font-medium text-[#0F172A] mb-1"
              >
                Color
              </label>
              <input
                id="cat-color-input"
                type="color"
                value={newColor}
                onChange={(e) => setNewColor(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#E2E8F0] p-1 bg-white cursor-pointer"
              />
            </div>

            <div className="sm:col-span-2">
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Plus className="w-4 h-4" aria-hidden="true" />
                )}
                Add
              </Button>
            </div>
          </form>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-[#64748B] mr-1">Quick colors:</span>
            {PRESET_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setNewColor(hex)}
                className={`w-5 h-5 rounded-full border cursor-pointer ${
                  newColor.toUpperCase() === hex ? "ring-2 ring-[#2563EB] ring-offset-1" : ""
                }`}
                style={{ backgroundColor: hex }}
                aria-label={`Select color ${hex}`}
              />
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div>
            <CardTitle>Your Categories</CardTitle>
            <CardDescription>
              {rootCategories.length} categories and{" "}
              {categories.length - rootCategories.length} subcategories
            </CardDescription>
          </div>
        </CardHeader>

        <CardContent>
          {loading && categories.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="h-32 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {rootCategories.map((root) => {
                const subcats = categories.filter((c) => c.parent_id === root.id);
                const isEditingRoot = editingId === root.id;

                return (
                  <div
                    key={root.id}
                    className="rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3"
                  >
                    {isEditingRoot ? (
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="color"
                          value={editForm.color}
                          onChange={(e) =>
                            setEditForm((prev) => ({ ...prev, color: e.target.value }))
                          }
                          className="w-8 h-8 rounded-lg border border-[#E2E8F0] p-0.5 bg-white"
                          aria-label="Category color"
                        />
                        <input
                          type="text"
                          value={editForm.name}
                          onChange={(e) =>
                            setEditForm((prev) => ({ ...prev, name: e.target.value }))
                          }
                          className="flex-1 min-w-[120px] h-8 rounded-lg border border-[#E2E8F0] px-2.5 text-sm bg-white"
                        />
                        <select
                          value={editForm.icon}
                          onChange={(e) =>
                            setEditForm((prev) => ({ ...prev, icon: e.target.value }))
                          }
                          className="h-8 rounded-lg border border-[#E2E8F0] bg-white px-2 text-xs"
                        >
                          {ALLOWED_CATEGORY_ICONS.map((iconName) => (
                            <option key={iconName} value={iconName}>
                              {iconName}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => handleSaveEdit(root.id)}
                          className="w-8 h-8 rounded-lg bg-[#16A34A] text-white flex items-center justify-center cursor-pointer"
                          aria-label="Save category changes"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] text-[#64748B] flex items-center justify-center cursor-pointer"
                          aria-label="Cancel editing"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-3.5 h-3.5 rounded-full shrink-0"
                            style={{ backgroundColor: root.color }}
                            aria-hidden="true"
                          />
                          <h3 className="text-sm font-semibold text-[#0F172A] truncate">
                            {root.name}
                          </h3>
                          <Badge tone="neutral">{root.icon}</Badge>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setNewParentId(root.id)}
                            className="w-7 h-7 rounded-lg hover:bg-white text-[#64748B] hover:text-[#2563EB] flex items-center justify-center cursor-pointer"
                            title="Add subcategory"
                            aria-label={`Add subcategory to ${root.name}`}
                          >
                            <FolderPlus className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => startEdit(root)}
                            className="w-7 h-7 rounded-lg hover:bg-white text-[#64748B] hover:text-[#0F172A] flex items-center justify-center cursor-pointer"
                            title="Rename or customize"
                            aria-label={`Edit ${root.name}`}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteTarget(root);
                              setReassignmentState(null);
                            }}
                            className="w-7 h-7 rounded-lg hover:bg-white text-[#64748B] hover:text-[#DC2626] flex items-center justify-center cursor-pointer"
                            title="Delete category"
                            aria-label={`Delete ${root.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5">
                      {subcats.length === 0 ? (
                        <span className="text-xs text-[#64748B]">No subcategories</span>
                      ) : (
                        subcats.map((sub) =>
                          editingId === sub.id ? (
                            <div
                              key={sub.id}
                              className="flex items-center gap-1 bg-white border border-[#2563EB] rounded-lg px-1.5 py-1"
                            >
                              <input
                                type="text"
                                value={editForm.name}
                                onChange={(e) =>
                                  setEditForm((prev) => ({
                                    ...prev,
                                    name: e.target.value,
                                  }))
                                }
                                className="w-28 text-xs focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleSaveEdit(sub.id)}
                                className="text-[#16A34A] cursor-pointer"
                                aria-label="Save subcategory"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                className="text-[#64748B] cursor-pointer"
                                aria-label="Cancel subcategory edit"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <span
                              key={sub.id}
                              className="inline-flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[#334155]"
                            >
                              <span>{sub.name}</span>
                              <button
                                type="button"
                                onClick={() => startEdit(sub)}
                                className="text-[#94A3B8] hover:text-[#0F172A] cursor-pointer"
                                aria-label={`Edit ${sub.name}`}
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteTarget(sub);
                                  setReassignmentState(null);
                                }}
                                className="text-[#94A3B8] hover:text-[#DC2626] cursor-pointer"
                                aria-label={`Delete ${sub.name}`}
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          )
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-category-title"
        >
          <Card className="w-full max-w-md p-5 space-y-4">
            <h2 id="delete-category-title" className="text-base font-semibold text-[#0F172A]">
              Delete &ldquo;{deleteTarget.name}&rdquo;?
            </h2>

            {reassignmentState ? (
              <div className="space-y-3">
                <p className="text-xs sm:text-sm text-[#475569]">
                  This category is referenced by{" "}
                  <strong className="text-[#0F172A]">
                    {reassignmentState.referenceCount}
                  </strong>{" "}
                  existing transaction(s). Choose a replacement category to reassign
                  them before deleting:
                </p>
                <select
                  value={reassignToId}
                  onChange={(e) => setReassignToId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-[#E2E8F0] bg-white px-3 text-sm text-[#0F172A]"
                >
                  {reassignmentState.candidates.map((cand) => (
                    <option key={cand.id} value={cand.id}>
                      {cand.name}
                    </option>
                  ))}
                </select>
                <div className="flex items-center justify-end gap-2 pt-1">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setDeleteTarget(null);
                      setReassignmentState(null);
                    }}
                    disabled={deleting}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => handleConfirmDelete(reassignToId)}
                    disabled={deleting || !reassignToId}
                  >
                    {deleting ? "Reassigning..." : "Reassign & Delete"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs sm:text-sm text-[#64748B]">
                  Unused categories are removed immediately. If any transactions use
                  this category, you will be asked to reassign them first.
                </p>
                <div className="flex items-center justify-end gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => setDeleteTarget(null)}
                    disabled={deleting}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => handleConfirmDelete(null)}
                    disabled={deleting}
                  >
                    {deleting ? "Deleting..." : "Delete Category"}
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
