import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { env } from "@/lib/env";

function getClient(): S3Client | null {
  if (!env.r2AccountId || !env.r2AccessKeyId || !env.r2SecretAccessKey || !env.r2Bucket) {
    return null;
  }

  return new S3Client({
    region: env.r2Region,
    endpoint: `https://${env.r2AccountId}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: env.r2AccessKeyId,
      secretAccessKey: env.r2SecretAccessKey,
    },
  });
}

export async function putObject(key: string, body: string | Uint8Array, contentType: string): Promise<boolean> {
  const client = getClient();
  if (!client || !env.r2Bucket) return false;
  await client.send(
    new PutObjectCommand({
      Bucket: env.r2Bucket,
      Key: key,
      Body: body,
      ContentType: contentType,
    }),
  );
  return true;
}

export async function getSignedDownloadUrl(key: string): Promise<string | null> {
  if (env.r2PublicBaseUrl) {
    return `${env.r2PublicBaseUrl.replace(/\/$/, "")}/${key}`;
  }

  const client = getClient();
  if (!client || !env.r2Bucket) return null;
  return getSignedUrl(
    client,
    new GetObjectCommand({
      Bucket: env.r2Bucket,
      Key: key,
    }),
    { expiresIn: 60 * 15 },
  );
}
