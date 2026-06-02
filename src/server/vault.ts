import "server-only";

import crypto from "crypto";
import { promises as fs } from "fs";
import path from "path";

type EncryptedVault = {
  version: 1;
  algorithm: "aes-256-gcm";
  createdAt: string;
  sourceDocumentId: string;
  iv: string;
  tag: string;
  ciphertext: string;
};

function getVaultKey() {
  const raw = process.env.NTRANET_VAULT_KEY;

  if (!raw) {
    throw new Error("NTRANET_VAULT_KEY is not configured.");
  }

  const key = Buffer.from(raw, "base64url");

  if (key.length !== 32) {
    throw new Error("NTRANET_VAULT_KEY must be a base64url 32-byte key.");
  }

  return key;
}

export async function readConfidentialDocument() {
  const filePath = path.join(
    process.cwd(),
    "src",
    "data",
    "ncs-confidential.enc.json",
  );
  const encrypted = JSON.parse(
    await fs.readFile(filePath, "utf8"),
  ) as EncryptedVault;
  const decipher = crypto.createDecipheriv(
    encrypted.algorithm,
    getVaultKey(),
    Buffer.from(encrypted.iv, "base64url"),
  );

  decipher.setAuthTag(Buffer.from(encrypted.tag, "base64url"));

  return Buffer.concat([
    decipher.update(Buffer.from(encrypted.ciphertext, "base64url")),
    decipher.final(),
  ]).toString("utf8");
}
