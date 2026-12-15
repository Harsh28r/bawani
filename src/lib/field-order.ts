export type FieldLine = { id: string; name: string; qty: number; price: number };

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
};
