/**
 * Mockup Storage Utilities
 * 
 * Handles uploading logos and mockup assets to the storage bucket
 * instead of storing base64 in the database.
 */

import { supabase } from "@/integrations/supabase/client";
import { createPrivateStorageReference } from '@/lib/private-storage';

function valueOr<T>(value: T | null | undefined | false | "", fallback: T): T {
  return value ? value as T : fallback;
}

function decodeBase64Image(base64Data: string): { blob: Blob; extension: string; mimeType: string } | null {
  const base64Content = base64Data.split(",")[1];
  if (!base64Content) return null;

  const mimeType = valueOr(base64Data.match(/data:([^;]+);/)?.[1], "image/png");
  const extension = valueOr(mimeType.split("/")[1], "png");
  const byteArray = Uint8Array.from(atob(base64Content), (character) => character.charCodeAt(0));
  return { blob: new Blob([byteArray], { type: mimeType }), extension, mimeType };
}

/** Formatos que a policy de `mockup-art-files` aceita no upload direto (EDG-34). */
const DIRECT_UPLOAD_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

/** SVG, GIF, BMP ou AVIF viram PNG no navegador, para o logo não se perder. */
function toUploadableDataUrl(dataUrl: string): Promise<string> {
  const mimeType = dataUrl.match(/data:([^;]+);/)?.[1];
  if (!mimeType || DIRECT_UPLOAD_TYPES.includes(mimeType)) return Promise.resolve(dataUrl);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || 1024;
      canvas.height = img.naturalHeight || 1024;
      const context = canvas.getContext('2d');
      if (!context) return reject(new Error('Canvas indisponível'));
      context.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = () => reject(new Error('Falha ao converter o logo para PNG'));
    img.src = dataUrl;
  });
}

/**
 * Upload a base64 image to the mockup-art-files bucket.
 * Retorna uma referência estável; a interface assina o objeto na leitura.
 */
export async function uploadLogoToStorage(
  userId: string,
  base64Data: string,
  fileName?: string
): Promise<string | null> {
  try {
    const decoded = decodeBase64Image(await toUploadableDataUrl(base64Data));
    if (!decoded) return null;
    const { blob, extension, mimeType } = decoded;

    // Generate unique file path: userId/logos/timestamp-name.ext
    const safeName = valueOr(fileName, "logo").replace(/[^a-zA-Z0-9-_]/g, "_");
    const filePath = `${userId}/logos/${Date.now()}-${safeName}.${extension}`;

    const { error: uploadError } = await supabase.storage
      .from("mockup-art-files")
      .upload(filePath, blob, {
        contentType: mimeType,
        upsert: false,
      });

    if (uploadError) {
      console.error("[mockup-storage] Upload error:", uploadError);
      return null;
    }

    return createPrivateStorageReference("mockup-art-files", filePath);
  } catch (err) {
    console.error("[mockup-storage] Exception during upload:", err);
    return null;
  }
}

/**
 * Download an image from a URL as a blob and trigger browser download.
 * Works for cross-origin URLs by fetching the image first.
 */
export async function downloadImageFromUrl(
  url: string,
  fileName: string
): Promise<void> {
  try {
    const response = await fetch(url, { cache: "no-store" });
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = blobUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // Cleanup blob URL after short delay
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  } catch (err) {
    console.error("[mockup-storage] Download error:", err);
    // Fallback: open in new tab
    window.open(url, "_blank");
  }
}

/**
 * Download an image URL wrapped inside a single-page PDF.
 */
export async function downloadImageAsPdfFromUrl(
  url: string,
  fileName: string
): Promise<void> {
  try {
    const [{ jsPDF }, response] = await Promise.all([
      import("jspdf"),
      fetch(url, { cache: "no-store" }),
    ]);

    if (!response.ok) {
      throw new Error(`Falha ao baixar imagem (${response.status})`);
    }

    const blob = await response.blob();
    const dataUrl = await blobToDataUrl(blob);
    const imageInfo = await getImageInfo(dataUrl);

    const orientation = imageInfo.width > imageInfo.height ? "landscape" : "portrait";
    const pdf = new jsPDF({ orientation, unit: "mm", format: "a4" });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    const imageRatio = imageInfo.width / imageInfo.height;
    const pageRatio = pageWidth / pageHeight;

    let renderWidth = pageWidth;
    let renderHeight = pageHeight;
    let offsetX = 0;
    let offsetY = 0;

    if (imageRatio > pageRatio) {
      renderHeight = pageWidth / imageRatio;
      offsetY = (pageHeight - renderHeight) / 2;
    } else {
      renderWidth = pageHeight * imageRatio;
      offsetX = (pageWidth - renderWidth) / 2;
    }

    const imageFormat = blob.type.includes("png") ? "PNG" : "JPEG";
    pdf.addImage(dataUrl, imageFormat, offsetX, offsetY, renderWidth, renderHeight, undefined, "FAST");

    const pdfFileName = fileName.toLowerCase().endsWith(".pdf") ? fileName : `${fileName}.pdf`;
    pdf.save(pdfFileName);
  } catch (err) {
    console.error("[mockup-storage] PDF download error:", err);
    window.open(url, "_blank");
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Falha ao converter blob para data URL"));
    reader.readAsDataURL(blob);
  });
}

function getImageInfo(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("Falha ao carregar imagem para PDF"));
    img.src = src;
  });
}
