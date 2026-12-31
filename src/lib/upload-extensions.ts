/**
 * Extensões que a policy do bucket `personalization-images` aceita no upload direto (EDG-34).
 * Fonte única: a galeria de produtos reexporta desta lista (`image-gallery/types.ts`).
 */
export const UPLOAD_EXTENSIONS = ['jpg', 'jpeg', 'jfif', 'png', 'webp', 'gif', 'avif', 'heic', 'bmp'];
export const IMAGE_UPLOAD_ACCEPT = UPLOAD_EXTENSIONS.map((extension) => `image/${extension}`).join(',');
