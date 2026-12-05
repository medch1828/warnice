// Shared by server and browser code: labels and enums used across the site.

export const CATEGORIES = ["MEAT", "FRUIT", "VEGETABLE"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  MEAT: "Meat",
  FRUIT: "Fruits",
  VEGETABLE: "Vegetables",
};

export const UNIT_LABELS = ["cartons", "crates", "pallets", "bags"] as const;

export const ROOMS_RANGES = [
  { value: "1-2", label: "1–2 rooms" },
  { value: "3-5", label: "3–5 rooms" },
  { value: "6-10", label: "6–10 rooms" },
  { value: "11+", label: "More than 10 rooms" },
] as const;

export const PRODUCT_TYPES = [
  { value: "MEAT", label: "Meat" },
  { value: "FRUIT", label: "Fruits" },
  { value: "VEGETABLE", label: "Vegetables" },
  { value: "DAIRY", label: "Dairy" },
  { value: "SEAFOOD", label: "Fish & seafood" },
  { value: "PHARMA", label: "Pharmaceuticals" },
  { value: "OTHER", label: "Other" },
] as const;

export type RiskLevel = "HIGH" | "MEDIUM" | "LOW";
export type Period = "24h" | "7d";
