export async function uploadToCloudinary(file: File, cloudName: string): Promise<string> {
  const timestamp = Math.round(Date.now() / 1000);
  const folder = "portfolio/files";

  const signResponse = await fetch("/api/cloudinary-signature", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ paramsToSign: { folder, timestamp } }),
  });
  if (!signResponse.ok) throw new Error("Could not sign the upload request.");

  const { signature, api_key } = (await signResponse.json()) as {
    signature: string;
    api_key: string;
  };

  const form = new FormData();
  form.append("file", file);
  form.append("api_key", api_key);
  form.append("timestamp", String(timestamp));
  form.append("signature", signature);
  form.append("folder", folder);

  const uploadResponse = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
    { method: "POST", body: form }
  );
  if (!uploadResponse.ok) {
    const detail = await uploadResponse.text().catch(() => "");
    throw new Error(detail || "Upload failed. Check the file size and try again.");
  }

  const data = (await uploadResponse.json()) as { secure_url?: string };
  if (!data.secure_url) throw new Error("Upload did not return a file URL.");
  return data.secure_url;
}
