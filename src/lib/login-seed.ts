export type LoginRecord = {
  id: string;
  name: string;
  role: "super" | "admin" | "sales";
  area: string;
  pin: string;
};

export const seedLogins: LoginRecord[] = [
  { id: "super", name: "Ananya Shah", role: "super", area: "All territories", pin: "0001" },
  { id: "admin", name: "Rohan Mehta", role: "admin", area: "Catalog desk", pin: "0002" },
  { id: "meera", name: "Meera Joshi", role: "sales", area: "Bombay Market", pin: "1011" },
  { id: "kabir", name: "Kabir Shah", role: "sales", area: "Ring Road", pin: "2018" },
  { id: "aisha", name: "Aisha Patel", role: "sales", area: "Sahara Darwaja", pin: "1820" },
  { id: "dev", name: "Dev Sharma", role: "sales", area: "Varachha", pin: "4190" },
  { id: "zara", name: "Zara Khan", role: "sales", area: "Adajan", pin: "5210" },
  { id: "arjun", name: "Arjun Desai", role: "sales", area: "Piplod", pin: "6340" },
  { id: "noor", name: "Noor Begum", role: "sales", area: "Textile Market", pin: "7421" },
  { id: "vikram", name: "Vikram Iyer", role: "sales", area: "Udhna", pin: "8102" },
  { id: "leela", name: "Leela Nair", role: "sales", area: "Athwa", pin: "2918" },
  { id: "farhan", name: "Farhan Qureshi", role: "sales", area: "Katargam", pin: "1028" },
];
