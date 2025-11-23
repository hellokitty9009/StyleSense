import { z } from "zod";

export const quickProfileSchema = z.object({
  gender: z.enum(['men', 'women']),
  height: z.object({
    value: z.number().min(1, "Height is required"),
    unit: z.enum(['ft', 'cm'])
  }),
  weight: z.number().optional(),
  bodyType: z.enum(['slim', 'athletic', 'average', 'curvy', 'stocky']),
  preferredFit: z.enum(['slim', 'regular', 'relaxed', 'oversized']),
  topWearSize: z.string().min(1, "Top wear size is required"),
  topWearMeasurement: z.object({
    value: z.number().optional(),
    unit: z.enum(['in', 'cm'])
  }).optional(),
  bottomWearSize: z.string().min(1, "Bottom wear size is required"),
  bottomWearMeasurement: z.object({
    value: z.number().optional(),
    unit: z.enum(['in', 'cm'])
  }).optional()
});

export const styleBrandsSchema = z.object({
  brands: z.array(z.string()).min(1, "Select at least one brand"),
  budgetRange: z.string().min(1, "Budget range is required"),
  stylePreferences: z.array(z.string()).optional()
});

export type QuickProfileFormData = z.infer<typeof quickProfileSchema>;
export type StyleBrandsFormData = z.infer<typeof styleBrandsSchema>;
