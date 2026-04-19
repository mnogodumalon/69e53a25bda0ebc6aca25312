// AUTOMATICALLY GENERATED TYPES - DO NOT EDIT

export type LookupValue = { key: string; label: string };
export type GeoLocation = { lat: number; long: number; info?: string };

export interface Personen {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    vorname?: string;
    nachname?: string;
    email?: string;
    telefon?: string;
    rolle?: LookupValue;
    notizen?: string;
  };
}

export interface Terminbuchung {
  record_id: string;
  createdat: string;
  updatedat: string | null;
  fields: {
    interessent_vorname?: string;
    interessent_nachname?: string;
    interessent_email?: string;
    interessent_telefon?: string;
    wunschdatum?: string; // Format: YYYY-MM-DD oder ISO String
    dauer?: LookupValue;
    strasse?: string;
    hausnummer?: string;
    plz?: string;
    stadt?: string;
    ort_geo?: GeoLocation; // { lat, long, info }
    betreff?: string;
    nachricht?: string;
  };
}

export const APP_IDS = {
  PERSONEN: '69e538f22fc2f46198ec38d1',
  TERMINBUCHUNG: '69e538f73a954e92ac9608a5',
} as const;


export const LOOKUP_OPTIONS: Record<string, Record<string, {key: string, label: string}[]>> = {
  'personen': {
    rolle: [{ key: "aussendienst", label: "Außendienstmitarbeiter" }, { key: "vertrieb", label: "Vertrieb" }, { key: "techniker", label: "Techniker" }, { key: "berater", label: "Berater" }, { key: "verwaltung", label: "Verwaltung" }, { key: "sonstiges", label: "Sonstiges" }],
  },
  'terminbuchung': {
    dauer: [{ key: "min_30", label: "30 Minuten" }, { key: "min_45", label: "45 Minuten" }, { key: "std_1", label: "1 Stunde" }, { key: "std_1_5", label: "1,5 Stunden" }, { key: "std_2", label: "2 Stunden" }, { key: "mehr_als_2_std", label: "Mehr als 2 Stunden" }],
  },
};

export const FIELD_TYPES: Record<string, Record<string, string>> = {
  'personen': {
    'vorname': 'string/text',
    'nachname': 'string/text',
    'email': 'string/email',
    'telefon': 'string/tel',
    'rolle': 'lookup/select',
    'notizen': 'string/textarea',
  },
  'terminbuchung': {
    'interessent_vorname': 'string/text',
    'interessent_nachname': 'string/text',
    'interessent_email': 'string/email',
    'interessent_telefon': 'string/tel',
    'wunschdatum': 'date/datetimeminute',
    'dauer': 'lookup/select',
    'strasse': 'string/text',
    'hausnummer': 'string/text',
    'plz': 'string/text',
    'stadt': 'string/text',
    'ort_geo': 'geo',
    'betreff': 'string/text',
    'nachricht': 'string/textarea',
  },
};

type StripLookup<T> = {
  [K in keyof T]: T[K] extends LookupValue | undefined ? string | LookupValue | undefined
    : T[K] extends LookupValue[] | undefined ? string[] | LookupValue[] | undefined
    : T[K];
};

// Helper Types for creating new records (lookup fields as plain strings for API)
export type CreatePersonen = StripLookup<Personen['fields']>;
export type CreateTerminbuchung = StripLookup<Terminbuchung['fields']>;