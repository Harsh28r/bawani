export type LoginRole = "super" | "admin" | "sales" | "user";

export type LoginRecord = {
  id: string;
  name: string;
  role: LoginRole;
  phone: string;
  area: string;
  pin: string;
  perms?: string[];
  permV?: number;
};

export function phoneDigits(phone: string) {
  return phone.replace(/\D/g, "");
}

/** Indian mobile: 10 digits, with spaces, dashes, +91, 91, or a leading 0. */
export function phoneTen(phone: string) {
  let digits = phoneDigits(phone);
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  else if (digits.length === 13 && digits.startsWith("091")) digits = digits.slice(3);
  if (!/^[6-9]\d{9}$/.test(digits)) return null;
  return digits;
}

export function phoneShow(phone: string) {
  const ten = phoneTen(phone);
  if (!ten) return phone.trim();
  return `${ten.slice(0, 5)} ${ten.slice(5)}`;
}

export function pinFour(pin: string) {
  const digits = pin.replace(/\D/g, "");
  return /^\d{4}$/.test(digits) ? digits : null;
}

export const seedLogins: LoginRecord[] = [
  { id: "super", name: "Ananya Shah", role: "super", phone: "98250 10001", area: "All territories", pin: "0001" },
  { id: "admin", name: "Rohan Mehta", role: "admin", phone: "98250 10002", area: "Catalog desk", pin: "0002" },
  { id: "meera", name: "Meera Joshi", role: "sales", phone: "98250 11011", area: "Bombay Market", pin: "1011" },
  { id: "kabir", name: "Kabir Shah", role: "sales", phone: "98791 22018", area: "Ring Road", pin: "2018" },
  { id: "aisha", name: "Aisha Patel", role: "sales", phone: "99044 31820", area: "Sahara Darwaja", pin: "1820" },
  { id: "dev", name: "Dev Sharma", role: "sales", phone: "98241 44190", area: "Varachha", pin: "4190" },
  { id: "zara", name: "Zara Khan", role: "sales", phone: "97129 55210", area: "Adajan", pin: "5210" },
  { id: "arjun", name: "Arjun Desai", role: "sales", phone: "98253 66340", area: "Piplod", pin: "6340" },
  { id: "noor", name: "Noor Begum", role: "sales", phone: "98980 77421", area: "Textile Market", pin: "7421" },
  { id: "vikram", name: "Vikram Iyer", role: "sales", phone: "98765 88102", area: "Udhna", pin: "8102" },
  { id: "leela", name: "Leela Nair", role: "sales", phone: "98240 22918", area: "Athwa", pin: "2918" },
  { id: "farhan", name: "Farhan Qureshi", role: "sales", phone: "99099 31028", area: "Katargam", pin: "1028" },
  { id: "customer", name: "Walk-in Customer", role: "user", phone: "98765 00001", area: "Surat", pin: "0001" },
];
