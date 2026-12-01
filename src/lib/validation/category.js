import { isValidUuid } from "./expense.js";

const HEX_COLOR_REGEX = /^#[0-9a-f]{6}$/i;

export const ALLOWED_CATEGORY_ICONS = [
  "utensils",
  "coffee",
  "car",
  "fuel",
  "bus",
  "shopping-bag",
  "zap",
  "heart-pulse",
  "film",
  "book-open",
  "user",
  "plane",
  "users",
  "tag",
  "home",
  "smartphone",
];

export function validateCategoryCreate(input) {
  const errors = {};

  if (!input || typeof input !== "object") {
    return { valid: false, errors: { body: "Invalid request payload." }, data: null };
  }

  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!name || name.length > 60) {
    errors.name = "Category name is required (1 to 60 characters).";
  }

  const icon =
    typeof input.icon === "string" && input.icon.trim()
      ? input.icon.trim().slice(0, 40)
      : "tag";

  const color =
    typeof input.color === "string" && HEX_COLOR_REGEX.test(input.color.trim())
      ? input.color.trim().toUpperCase()
      : "#2563EB";

  const parentId =
    input.parent_id === null ||
    input.parent_id === undefined ||
    input.parent_id === ""
      ? null
      : String(input.parent_id).trim();
  if (parentId !== null && !isValidUuid(parentId)) {
    errors.parent_id = "Parent category ID must be a valid UUID.";
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, data: null };
  }

  return {
    valid: true,
    errors: {},
    data: {
      name,
      icon,
      color,
      parent_id: parentId,
      is_default: false,
    },
  };
}

export function validateCategoryUpdate(input) {
  const errors = {};
  const updates = {};

  if (!input || typeof input !== "object") {
    return { valid: false, errors: { body: "Invalid update payload." }, data: null };
  }

  if ("name" in input) {
    const name = typeof input.name === "string" ? input.name.trim() : "";
    if (!name || name.length > 60) {
      errors.name = "Category name is required (1 to 60 characters).";
    } else {
      updates.name = name;
    }
  }

  if ("icon" in input) {
    const icon = typeof input.icon === "string" ? input.icon.trim() : "";
    if (!icon || icon.length > 40) {
      errors.icon = "Invalid icon name.";
    } else {
      updates.icon = icon;
    }
  }

  if ("color" in input) {
    const color = typeof input.color === "string" ? input.color.trim() : "";
    if (!HEX_COLOR_REGEX.test(color)) {
      errors.color = "Color must be a 6-digit hex code (e.g. #2563EB).";
    } else {
      updates.color = color.toUpperCase();
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors, data: null };
  }

  if (Object.keys(updates).length === 0) {
    return {
      valid: false,
      errors: { body: "At least one field is required to update." },
      data: null,
    };
  }

  return { valid: true, errors: {}, data: updates };
}
