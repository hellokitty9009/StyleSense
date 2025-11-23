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
  topWearMeasurement?: {
    value: number;
    unit: 'in' | 'cm';
  };
  bottomWearSize: string;
  bottomWearMeasurement?: {
    value: number;
    unit: 'in' | 'cm';
  };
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
  topWearMeasurement?: {
    value: number;
    unit: 'in' | 'cm';
  };
  bottomWearSize: string;
  bottomWearMeasurement?: {
    value: number;
    unit: 'in' | 'cm';
  };
}

export interface StyleBrandsData {
  brands: string[];
  budgetRange: string;
  stylePreferences?: string[];
}
