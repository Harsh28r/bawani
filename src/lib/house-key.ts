export const HOUSE_KEY = "bawani-house-9f2c7a1d4e";

export function houseKeyOk(request: Request) {
  return request.headers.get("x-house-key") === HOUSE_KEY;
}

export function houseKeyHeaders() {
  return { "x-house-key": HOUSE_KEY } as const;
}
