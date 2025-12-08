import { z } from "zod";

export const quickProfileSchema = z.object({
  gender: z.enum(['male', 'female']),
  height: z.object({
    feet: z.number().min(4).max(8).optional(),
    inches: z.number().min(0).max(11).optional(),
    cm: z.number().min(1).optional(),
    unit: z.enum(['ft-in', 'cm'])
  }).refine(
    (data) => {
      if (data.unit === 'ft-in') {
        return data.feet !== undefined && data.feet >= 4 && data.feet <= 8;
      }
      return data.cm !== undefined && data.cm >= 1;
    },
    { message: "Height is required" }
  ),
  weight: z.number().min(1, "Weight is required"),
  bodyType: z.enum(['slim', 'athletic', 'average', 'curvy', 'stocky']),
  preferredFit: z.enum(['slim', 'regular', 'relaxed', 'oversized']),
  topWearSize: z.string().min(1, "Top wear size is required"),
  bottomWearSize: z.string().min(1, "Bottom wear size is required")
});

export const styleBrandsSchema = z.object({
  brands: z.array(z.string()).optional(),
  budgetRange: z.string().min(1, "Budget range is required"),
  stylePreferences: z.array(z.string()).optional(),
  materialPreferences: z.array(z.string()).optional()
});

export type QuickProfileFormData = z.infer<typeof quickProfileSchema>;
export type StyleBrandsFormData = z.infer<typeof styleBrandsSchema>;
