import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

function region() {
  return process.env.AWS_REGION || "ap-south-1";
}

function bucketName() {
  return process.env.AWS_S3_BUCKET_NAME || "";
}

/** True when cloth uploads should go to S3 instead of Vercel Blob. */
export function s3Ready() {
  return Boolean(bucketName() && process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY);
}

let client: S3Client | null = null;

function s3() {
  if (!client) {
    client = new S3Client({
      region: region(),
      credentials: {
        accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
        secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
      },
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
    });
  }
  return client;
}

export function clothObjectUrl(key: string) {
  return `https://${bucketName()}.s3.${region()}.amazonaws.com/${key}`;
}

export async function uploadCloth(key: string, body: Buffer, contentType: string) {
  const bucket = bucketName();
  if (!bucket) throw new Error("S3 bucket not configured. Set AWS_S3_BUCKET_NAME.");
  await s3().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable",
      ServerSideEncryption: "AES256",
    }),
  );
  return clothObjectUrl(key);
}
