export type FieldLine = { id: string; name: string; qty: number; price: number; photo?: string; have?: number; short?: number };

export type FieldStep = { status: string; by: string; at: string };

export type FieldOrder = {
  id: string;
  code: string;
  at: string;
  salesId: string;
  salesName: string;
  shop: string;
  buyer: string;
  address: string;
  pin: string;
  place: string;
  note: string;
  lines: FieldLine[];
  total: number;
  lat: number;
  lng: number;
  status?: string;
  activity?: FieldStep[];
};
