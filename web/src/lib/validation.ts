import { z } from "zod";
import { locales } from "./i18n";

const locale = z.enum(locales).default("fr");

export const quoteKinds = ["QUOTE", "AUDIT", "VISIT", "INSTALL"] as const;
export const quoteStatuses = ["NEW", "CONTACTED", "DONE"] as const;

export const quoteSchema = z.object({
  name: z.string().trim().min(2, "Au moins 2 caractères.").max(120),
  location: z.string().trim().min(2, "Au moins 2 caractères.").max(160),
  space: z.string().trim().min(2, "Au moins 2 caractères.").max(300),
  contact: z.string().trim().min(5, "Téléphone ou e-mail valide requis.").max(160),
  kind: z.enum(quoteKinds).default("QUOTE"),
  planSlug: z.enum(["purchase", "care"]).optional(),
  locale,
});
export type QuoteInput = z.input<typeof quoteSchema>;

export const quoteStatusSchema = z.object({ status: z.enum(quoteStatuses) });

export const guideSchema = z.object({
  email: z.email("Adresse e-mail invalide.").trim().toLowerCase().max(200),
  locale,
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Au moins 2 caractères.").max(80),
  email: z.email("Adresse e-mail invalide.").trim().toLowerCase().max(200),
  password: z.string().min(8, "8 caractères minimum.").max(200),
});

export const loginSchema = z.object({
  email: z.email("Adresse e-mail invalide.").trim().toLowerCase(),
  password: z.string().min(1, "Mot de passe requis."),
});

export const readingSchema = z.object({
  temperature: z.number().min(-60).max(60),
  humidity: z.number().min(0).max(100),
  doorClosed: z.boolean().optional(),
  noseStatus: z.enum(["OK", "ODOR"]).optional(),
});

export const localeQuery = z.object({ locale });
