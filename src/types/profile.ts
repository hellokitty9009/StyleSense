export interface UserProfile {
  id?: string;
  user_id?: string;
  gender: 'male' | 'female';
  height: {
    feet?: number;
    inches?: number;
    cm?: number;
    unit: 'ft-in' | 'cm';
  };
  weight: number;
  bodyType: 'slim' | 'athletic' | 'average' | 'curvy' | 'stocky';
  preferredFit: 'slim' | 'regular' | 'relaxed' | 'oversized';
  topWearSize: string;
  bottomWearSize: string;
  brands?: string[];
  budgetRange: string;
  stylePreferences?: string[];
  materialPreferences?: string[];
}

export interface QuickProfileData {
  gender: 'male' | 'female';
  height: {
    feet?: number;
    inches?: number;
    cm?: number;
    unit: 'ft-in' | 'cm';
  };
  weight: number;
  bodyType: 'slim' | 'athletic' | 'average' | 'curvy' | 'stocky';
  preferredFit: 'slim' | 'regular' | 'relaxed' | 'oversized';
  topWearSize: string;
  bottomWearSize: string;
}

export interface StyleBrandsData {
  brands?: string[];
  budgetRange: string;
  stylePreferences?: string[];
  materialPreferences?: string[];
}
