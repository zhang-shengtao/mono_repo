import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from "node:crypto";
import OSS from "ali-oss";
import COS from "cos-nodejs-sdk-v5";
import { S3Client, PutObjectCommand, DeleteObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { StorageForm } from "@atoms/shared";
import { AppError } from "@/core/app_error";
import type { storageConfigs } from "@/db/files";

type Credentials = Pick<StorageForm, "accessKey" | "secret">;
type Config = typeof storageConfigs.$inferSelect;
function masterKey() {
  const key = process.env.STORAGE_ENCRYPTION_KEY ?? "";
  if (!/^[0-9a-f]{64}$/i.test(key)) throw new AppError(503, "请先配置服务端 STORAGE_ENCRYPTION_KEY（64 位十六进制）");
  return Buffer.from(key, "hex");
}
export function encrypt(credentials: Credentials) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", masterKey(), iv);
  const data = Buffer.concat([cipher.update(JSON.stringify(credentials)), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]).toString("base64");
}
export function decrypt(config: Config): Credentials {
  const data = Buffer.from(config.credentials, "base64");
  const decipher = createDecipheriv("aes-256-gcm", masterKey(), data.subarray(0, 12));
  decipher.setAuthTag(data.subarray(12, 28));
  return JSON.parse(Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString());
}

export function permanentUrl(signedUrl: string) {
  const url = new URL(signedUrl);
  url.search = "";
  return url.href;
}

interface Store {
  put(key: string, data: Buffer, mime: string): Promise<unknown>;
  remove(key: string): Promise<unknown>;
  url(key: string, disposition?: string): Promise<string>;
}
export function connect(config: Config): Store {
  const { accessKey, secret } = decrypt(config);
  const { bucket, region, endpoint } = config;
  if (config.provider === "oss") {
    const c = new OSS({ bucket, region, accessKeyId: accessKey, accessKeySecret: secret, secure: true, authorizationV4: true });
    return {
      put: (key, data, mime) => c.put(key, data, { mime, headers: { "x-oss-object-acl": "private" } }),
      remove: (key) => c.delete(key),
      url: (key, disposition) => c.signatureUrlV4("GET", 300, disposition ? { queries: { "response-content-disposition": disposition } } : undefined, key),
    };
  }
  if (config.provider === "cos") {
    const c = new COS({ SecretId: accessKey, SecretKey: secret, Protocol: "https:" });
    const base = { Bucket: bucket, Region: region };
    return {
      put: (key, data, mime) => c.putObject({ ...base, Key: key, Body: data, ContentType: mime, ACL: "private" }),
      remove: (key) => c.deleteObject({ ...base, Key: key }),
      url: (key, disposition) =>
        new Promise((resolve, reject) => {
          const Query = disposition ? { "response-content-disposition": disposition } : undefined;
          c.getObjectUrl({ ...base, Key: key, Sign: true, Expires: 300, Query }, (err, data) => (err ? reject(err) : resolve(data.Url)));
        }),
    };
  }
  const c = new S3Client({ region, endpoint: endpoint || undefined, forcePathStyle: config.provider === "minio", credentials: { accessKeyId: accessKey, secretAccessKey: secret } });
  return {
    put: (Key, Body, ContentType) => c.send(new PutObjectCommand({ Bucket: bucket, Key, Body, ContentType })),
    remove: (Key) => c.send(new DeleteObjectCommand({ Bucket: bucket, Key })),
    url: (Key, ResponseContentDisposition) => getSignedUrl(c, new GetObjectCommand({ Bucket: bucket, Key, ResponseContentDisposition }), { expiresIn: 300 }),
  };
}
export async function testStorage(config: Config) {
  const store = connect(config);
  const key = "connection-test/" + randomUUID();
  try {
    await store.put(key, Buffer.alloc(0), "application/octet-stream");
    await store.remove(key);
  } catch {
    throw new AppError(502, "存储测试失败，请检查桶、密钥、地域及写入和删除权限");
  }
}
