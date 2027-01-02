import { createSign } from "crypto";
import fs from "fs";
import path from "path";
import { approvePushTokens, deskPushTokens, dropPushToken, phonePushTokens } from "./push-disk";
import type { FieldOrder } from "./field-order";
import { findLoginById } from "./login-disk";
import { stockNote, type StockLine } from "./order-stock";

type ServiceAccount = {
  project_id: string;
  client_email: string;
  private_key: string;
};

function parseAccount(raw: string): ServiceAccount | null {
  try {
    const parsed = JSON.parse(raw) as ServiceAccount;
    if (!parsed.project_id || !parsed.client_email || !parsed.private_key) return null;
    return parsed;
  } catch {
    return null;
  }
}

function serviceAccount(): ServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (raw) return parseAccount(raw);
  const file = process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim() || path.join(process.cwd(), "firebase-service-account.json");
  try {
    return parseAccount(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

async function accessToken(account: ServiceAccount) {
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const claim = Buffer.from(
    JSON.stringify({
      iss: account.client_email,
      scope: "https://www.googleapis.com/auth/firebase.messaging",
      aud: "https://oauth2.googleapis.com/token",
      iat: now,
      exp: now + 3600,
    }),
  ).toString("base64url");
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claim}`);
  const jwt = `${header}.${claim}.${signer.sign(account.private_key, "base64url")}`;
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }),
  });
  const body = (await response.json()) as { access_token?: string };
  if (!response.ok || !body.access_token) throw new Error("Could not sign in to Firebase.");
  return body.access_token;
}

async function sendPush(tokens: string[], title: string, body: string, orderId: string) {
  const account = serviceAccount();
  if (!account || tokens.length === 0) return;
  const bearer = await accessToken(account);
  await Promise.all(
    tokens.map(async (token) => {
      const response = await fetch(`https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${bearer}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          message: {
            token,
            notification: { title, body },
            data: {
              title,
              body,
              message: body,
              channelId: "orders",
              orderId,
            },
            android: {
              priority: "HIGH",
              notification: {
                channelId: "orders",
                sound: "default",
                defaultSound: true,
              },
            },
          },
        }),
      });
      if (response.status === 404 || response.status === 400) {
        const detail = (await response.json().catch(() => null)) as { error?: { status?: string } } | null;
        if (detail?.error?.status === "NOT_FOUND" || detail?.error?.status === "INVALID_ARGUMENT") {
          await dropPushToken(token);
        }
      }
    }),
  );
}

export async function notifyDeskOrder(order: FieldOrder, lines?: StockLine[]) {
  const place = order.place || order.shop;
  const stock = lines ? stockNote(lines) : "";
  const title = `Order to approve · ${order.buyer}`;
  const body = `${order.salesName}${place ? ` · ${place}` : ""} · ₹${order.total.toLocaleString("en-IN")}${stock ? ` · ${stock}` : ""}`;
  await sendPush(await approvePushTokens(), title, body, order.id);
}

export async function notifyOrderDecision(order: FieldOrder, decision: "placed" | "rejected", lines?: StockLine[]) {
  const stock = lines ? stockNote(lines) : "";
  const title = decision === "placed" ? `Order approved · ${order.code}` : `Order not sent · ${order.code}`;
  const body = `${order.buyer}${stock ? ` · ${stock}` : ""}`;
  const writer = await findLoginById(order.salesId);
  if (writer?.person.phone) await sendPush(await phonePushTokens(writer.person.phone), title, body, order.id);
  if (decision === "placed") await sendPush(await deskPushTokens(), `Ready to pack · ${order.code}`, body, order.id);
}
