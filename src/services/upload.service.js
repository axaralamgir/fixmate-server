import { env } from "../config/env.js";
import { ApiError } from "../utils/ApiError.js";

const IMGBB_ENDPOINT = "https://api.imgbb.com/1/upload";

/**
 * Send the validated image buffer to ImgBB with the server-only API key.
 * The key never reaches the browser and only safe display fields are returned.
 */
export async function uploadImageToImgbb(file) {
  if (!env.imgbbApiKey) {
    throw new ApiError(500, "Image uploads are not configured on the server.");
  }

  const form = new FormData();
  form.append("key", env.imgbbApiKey);
  form.append("image", file.buffer.toString("base64"));

  let response;
  try {
    response = await fetch(IMGBB_ENDPOINT, {
      method: "POST",
      body: form,
      signal: AbortSignal.timeout(15000),
    });
  } catch (error) {
    throw new ApiError(502, `Image upload failed: ${error.message}`);
  }

  const payload = await response.json().catch(() => ({}));

  if (!response.ok || !payload?.success || !payload?.data?.url) {
    const reason =
      payload?.error?.message || payload?.status_txt || "ImgBB rejected the image.";
    throw new ApiError(502, reason);
  }

  const { data } = payload;

  return {
    url: data.url,
    displayUrl: data.display_url || data.url,
    id: data.id || null,
    width: data.width || null,
    height: data.height || null,
    size: data.size || null,
  };
}
