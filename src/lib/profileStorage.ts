import { UserProfile, QuickProfileData, StyleBrandsData } from "@/types/profile";

const STORAGE_KEY = 'stylesense-profile';

export const saveQuickProfile = (data: QuickProfileData) => {
  const existing = localStorage.getItem(STORAGE_KEY);
  const profile = existing ? JSON.parse(existing) : {};
  const updated = { ...profile, ...data };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
};

export const saveStyleBrands = (data: StyleBrandsData) => {
  const existing = localStorage.getItem(STORAGE_KEY);
  const profile = existing ? JSON.parse(existing) : {};
  const updated = { ...profile, ...data };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
};

export const getProfile = (): Partial<UserProfile> | null => {
  const stored = localStorage.getItem(STORAGE_KEY);
  return stored ? JSON.parse(stored) : null;
};

export const clearProfile = () => {
  localStorage.removeItem(STORAGE_KEY);
};
