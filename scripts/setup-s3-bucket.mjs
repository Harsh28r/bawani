import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  CreateBucketCommand,
  DeleteObjectCommand,
  PutBucketCorsCommand,
  PutBucketEncryptionCommand,
  PutBucketPolicyCommand,
  PutObjectCommand,
  PutPublicAccessBlockCommand,
  S3Client,
} from "@aws-sdk/client-s3";

function loadEnvFile(file) {
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (process.env[key] == null) process.env[key] = val;
  }
}

loadEnvFile(resolve(process.cwd(), ".env"));
loadEnvFile(resolve(process.cwd(), ".env.local"));

const bucket = process.env.AWS_S3_BUCKET_NAME || "";
const region = process.env.AWS_REGION || "ap-south-1";

if (!/^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/.test(bucket) || bucket.includes("..") || bucket.includes("--x-s3")) {
  console.error("Set AWS_S3_BUCKET_NAME to a new standard bucket name. This script will not touch an S3 Express bucket.");
  process.exit(1);
}
if (process.env.AWS_S3_BUCKET_TYPE === "express") {
  console.error("Refusing AWS_S3_BUCKET_TYPE=express. Cloth photos use a standard bucket.");
  process.exit(1);
}
if (!process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
  console.error("Set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY.");
  process.exit(1);
}

const client = new S3Client({
  region,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
  requestChecksumCalculation: "WHEN_REQUIRED",
  responseChecksumValidation: "WHEN_REQUIRED",
});

async function createBucket() {
  const input = { Bucket: bucket };
  if (region !== "us-east-1") {
    input.CreateBucketConfiguration = { LocationConstraint: region };
  }
  try {
    await client.send(new CreateBucketCommand(input));
    console.log(`created bucket ${bucket} in ${region}`);
  } catch (error) {
    if (error?.name === "BucketAlreadyOwnedByYou") {
      console.log(`bucket ${bucket} already exists in this account`);
      return;
    }
    throw error;
  }
}

await createBucket();

await client.send(
  new PutPublicAccessBlockCommand({
    Bucket: bucket,
    PublicAccessBlockConfiguration: {
      BlockPublicAcls: true,
      IgnorePublicAcls: true,
      BlockPublicPolicy: false,
      RestrictPublicBuckets: false,
    },
  }),
);

await client.send(
  new PutBucketPolicyCommand({
    Bucket: bucket,
    Policy: JSON.stringify({
      Version: "2012-10-17",
      Statement: [
        {
          Sid: "PublicReadCloth",
          Effect: "Allow",
          Principal: "*",
          Action: "s3:GetObject",
          Resource: `arn:aws:s3:::${bucket}/cloth/*`,
        },
      ],
    }),
  }),
);

await client.send(
  new PutBucketCorsCommand({
    Bucket: bucket,
    CORSConfiguration: {
      CORSRules: [
        {
          AllowedHeaders: ["*"],
          AllowedMethods: ["GET", "HEAD"],
          AllowedOrigins: ["*"],
          MaxAgeSeconds: 3000,
        },
      ],
    },
  }),
);

await client.send(
  new PutBucketEncryptionCommand({
    Bucket: bucket,
    ServerSideEncryptionConfiguration: {
      Rules: [{ ApplyServerSideEncryptionByDefault: { SSEAlgorithm: "AES256" } }],
    },
  }),
);

const key = "cloth/health.txt";
await client.send(
  new PutObjectCommand({
    Bucket: bucket,
    Key: key,
    Body: Buffer.from("ok"),
    ContentType: "text/plain",
    ServerSideEncryption: "AES256",
  }),
);

const url = `https://${bucket}.s3.${region}.amazonaws.com/${key}`;
const probe = await fetch(url);
const bytes = probe.ok ? (await probe.arrayBuffer()).byteLength : 0;
await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));

console.log(`public read ${probe.status} (${bytes} bytes) ${url}`);
if (!probe.ok) process.exit(2);
console.log(`cloth photos: https://${bucket}.s3.${region}.amazonaws.com/cloth/<id>.jpg`);
