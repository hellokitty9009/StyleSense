export interface UserProfile {
  id?: string;
  user_id?: string;
  gender: 'men' | 'women';
  height: {
    value: number;
    unit: 'ft' | 'cm';
  };
  weight?: number;
  bodyType: 'slim' | 'athletic' | 'average' | 'curvy' | 'stocky';
  preferredFit: 'slim' | 'regular' | 'relaxed' | 'oversized';
  topWearSize: string;
  bottomWearSize: string;
  brands: string[];
  budgetRange: string;
  stylePreferences?: string[];
}

export interface QuickProfileData {
  gender: 'men' | 'women';
  height: {
    value: number;
    unit: 'ft' | 'cm';
  };
  weight?: number;
  bodyType: 'slim' | 'athletic' | 'average' | 'curvy' | 'stocky';
  preferredFit: 'slim' | 'regular' | 'relaxed' | 'oversized';
  topWearSize: string;
  bottomWearSize: string;
}

export interface StyleBrandsData {
  brands: string[];
  budgetRange: string;
  stylePreferences?: string[];
}
