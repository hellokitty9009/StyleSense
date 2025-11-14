export interface UserProfile {
  id?: string;
  user_id?: string;
  gender: 'men' | 'women' | 'unisex';
  height: {
    value: number;
    unit: 'ft' | 'cm';
  };
  weight?: number;
  bodyType: 'slim' | 'athletic' | 'average' | 'curvy' | 'stocky';
  preferredFit: 'slim' | 'regular' | 'relaxed' | 'oversized';
  usualSize: string;
  brands: string[];
  budgetRange: string;
  stylePreferences?: string[];
}

export interface QuickProfileData {
  gender: 'men' | 'women' | 'unisex';
  height: {
    value: number;
    unit: 'ft' | 'cm';
  };
  weight?: number;
  bodyType: 'slim' | 'athletic' | 'average' | 'curvy' | 'stocky';
  preferredFit: 'slim' | 'regular' | 'relaxed' | 'oversized';
  usualSize: string;
}

export interface StyleBrandsData {
  brands: string[];
  budgetRange: string;
  stylePreferences?: string[];
}
