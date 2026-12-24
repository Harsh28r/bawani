export type FieldLine = { id: string; name: string; qty: number; price: number; photo?: string };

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
