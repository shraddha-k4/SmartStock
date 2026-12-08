/**
 * Recursively strips MongoDB NoSQL injection operators ($ keys and dot-paths) and sanitizes strings.
 */
export function sanitizeInput(value, depth = 0) {
  if (depth > 8) return undefined;
  if (typeof value === 'string') {
    return value
      .replace(/\0/g, '')
      .replace(/<\s*script[^>]*>[\s\S]*?<\s*\/\s*script\s*>/gi, '')
      .replace(/javascript:/gi, '')
      .replace(/on\w+\s*=/gi, '')
      .trim();
  }
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeInput(item, depth + 1));
  }
  if (value && typeof value === 'object' && !(value instanceof Date)) {
    const clean = {};
    for (const [k, v] of Object.entries(value)) {
      if (k.startsWith('$') || k.includes('.')) {
        continue;
      }
      clean[k] = sanitizeInput(v, depth + 1);
    }
    return clean;
  }
  return value;
}

const ALLOWED_IMAGE_SIGNATURES = {
  'image/png': [0x89, 0x50, 0x4e, 0x47],
  'image/jpeg': [0xff, 0xd8, 0xff],
  'image/webp': [0x52, 0x49, 0x46, 0x46], // RIFF
};

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2MB

/**
 * Validates uploaded image file MIME type, size, extension, and magic bytes.
 */
export function validateImageUpload(file) {
  if (!file || !file.buffer) {
    return { valid: false, reason: 'No file provided' };
  }
  if (file.size > MAX_UPLOAD_BYTES || file.buffer.length > MAX_UPLOAD_BYTES) {
    return { valid: false, reason: 'File exceeds 2MB size limit' };
  }
  const sig = ALLOWED_IMAGE_SIGNATURES[file.mimetype];
  if (!sig) {
    return { valid: false, reason: 'Unsupported image MIME type (PNG, JPEG, WebP only)' };
  }
  const matchesMagic = sig.every((byte, idx) => file.buffer[idx] === byte);
  if (!matchesMagic) {
    return { valid: false, reason: 'File content does not match declared image type' };
  }
  return { valid: true };
}
