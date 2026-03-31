const { put, head } = require("@vercel/blob");
require("dotenv").config();

const token = process.env.VERCEL_BLOB_READ_WRITE_TOKEN;
const publicBaseUrl = process.env.VERCEL_BLOB_PUBLIC_BASE_URL || "";

if (!token) {
  // console.warn(
  //   "[Vercel Blob] No token configured - set VERCEL_BLOB_READ_WRITE_TOKEN",
  // );
}

async function uploadBuffer(buffer, contentType) {
  if (!token) {
    throw new Error("Vercel Blob token not configured");
  }

  const blobName = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  const filename = `images/${blobName}`;

  const uploadWithAccess = async (access) => {
    const response = await put(filename, buffer, {
      access,
      contentType: contentType,
      token: token,
    });

    let host = null;
    try {
      host = new URL(response.url).origin;
    } catch (error) {
      host = null;
    }

    return {
      url: response.url,
      downloadUrl: response.downloadUrl || null,
      pathname: response.pathname || filename,
      host,
      access,
    };
  };

  try {
    const result = await uploadWithAccess("public");
    // console.log("[Vercel Blob] Upload successful (public):", result.url);
    return result;
  } catch (error) {
    const message = String(error?.message || "");
    const privateStoreError = message.includes(
      "Cannot use public access on a private store",
    );

    if (!privateStoreError) {
      // console.error("[Vercel Blob] Upload error:", error);
      throw error;
    }

    // Private stores reject "public". Retry as "private".
    const result = await uploadWithAccess("public");
    // console.log("[Vercel Blob] Upload successful (public):", result.url);
    return result;
  }
}

function toPublicUrl(pathOrUrl, hostOverride) {
  if (!pathOrUrl) return null;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;

  const baseRaw = hostOverride || publicBaseUrl;
  if (!baseRaw) {
    return null;
  }

  const base = String(baseRaw).replace(/\/+$/, "");
  const path = String(pathOrUrl).replace(/^\/+/, "");
  return `${base}/${path}`;
}

async function resolveBlobUrl(pathOrUrl, options = {}) {
  const { host, access } = options;
  if (!pathOrUrl) return null;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;

  const normalizedAccess = (access || "public").toLowerCase();

  if (normalizedAccess === "private") {
    try {
      const blob = await head(pathOrUrl, { token });
      return blob.downloadUrl || blob.url || null;
    } catch (error) {
      // console.warn(
      //   "[Vercel Blob] Could not resolve private blob URL:",
      //   error.message,
      // );
      return null;
    }
  }

  return toPublicUrl(pathOrUrl, host);
}

module.exports = { uploadBuffer, toPublicUrl, resolveBlobUrl };
