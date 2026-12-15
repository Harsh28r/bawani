import { NextResponse } from "next/server";
import { APP_VERSION, APK_URL } from "@/lib/release";

export const dynamic = "force-dynamic";

const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

export function OPTIONS() {
  return new NextResponse(null, { headers });
}

export async function GET() {
  return NextResponse.json(
    {
      version: APP_VERSION,
      apk: APK_URL,
      web: process.env.VERCEL_GIT_COMMIT_SHA ?? "",
    },
    { headers },
  );
}
