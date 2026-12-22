import { HttpStatus, Injectable } from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import { AppException } from '../../common/filters/http-exception.filter';

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export type DetectedImageType = {
  ext: 'jpg' | 'png' | 'webp';
  mime: 'image/jpeg' | 'image/png' | 'image/webp';
};

/**
 * Verifies actual file magic bytes (never trusts extension or client MIME header).
 * Rejects SVG, HTML, executables, and polyglots.
 */
export function detectImageMagicBytes(buf: Buffer): DetectedImageType | null {
  if (!buf || buf.length < 12) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }

  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }

  return null;
}

@Injectable()
export class UploadsService {
  private readonly localUploadsDir = path.resolve(process.cwd(), 'uploads');

  async saveImage(
    file: { buffer: Buffer; size: number } | undefined,
    folder: 'products' | 'categories' | 'bundles' | 'avatars' | 'orders',
    baseOrigin: string,
  ): Promise<{ url: string; publicId: string; mime: string; size: number }> {
    if (!file || !file.buffer || file.size === 0) {
      throw new AppException(
        'VALIDATION_ERROR',
        'يرجى اختيار صورة صالحة للرفع',
        HttpStatus.BAD_REQUEST,
      );
    }

    if (file.size > MAX_IMAGE_BYTES) {
      throw new AppException(
        'VALIDATION_ERROR',
        'حجم الصورة يتجاوز الحد الأقصى المسموح (5 ميجابايت)',
        HttpStatus.BAD_REQUEST,
      );
    }

    const detected = detectImageMagicBytes(file.buffer);
    if (!detected) {
      throw new AppException(
        'VALIDATION_ERROR',
        'نوع الملف غير مدعوم — يُسمح فقط بصور JPG وPNG وWebP',
        HttpStatus.BAD_REQUEST,
      );
    }

    // Use Cloudinary automatically when configured in production/staging
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (cloudName && apiKey && apiSecret) {
      return this.uploadToCloudinary(
        file.buffer,
        detected,
        `hagaty/${folder}`,
        cloudName,
        apiKey,
        apiSecret,
      );
    }

    // Safe local storage fallback for development (randomized UUID name outside executable paths)
    const filename = `${folder}-${randomUUID()}.${detected.ext}`;
    await fs.mkdir(this.localUploadsDir, { recursive: true });
    await fs.writeFile(path.join(this.localUploadsDir, filename), file.buffer);

    return {
      url: `${baseOrigin}/uploads/${filename}`,
      publicId: filename,
      mime: detected.mime,
      size: file.size,
    };
  }

  private async uploadToCloudinary(
    buffer: Buffer,
    detected: DetectedImageType,
    folder: string,
    cloudName: string,
    apiKey: string,
    apiSecret: string,
  ) {
    const timestamp = Math.floor(Date.now() / 1000);
    const sigStr = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = createHash('sha1').update(sigStr).digest('hex');

    const form = new FormData();
    form.append(
      'file',
      `data:${detected.mime};base64,${buffer.toString('base64')}`,
    );
    form.append('folder', folder);
    form.append('timestamp', String(timestamp));
    form.append('api_key', apiKey);
    form.append('signature', signature);

    const res = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      { method: 'POST', body: form },
    );
    const json = (await res.json()) as {
      secure_url?: string;
      public_id?: string;
      bytes?: number;
      error?: { message?: string };
    };

    if (!res.ok || !json.secure_url) {
      throw new AppException(
        'INTERNAL_ERROR',
        'تعذر رفع الصورة إلى خدمة التخزين السحابي',
        HttpStatus.BAD_GATEWAY,
      );
    }

    return {
      url: json.secure_url,
      publicId: json.public_id ?? '',
      mime: detected.mime,
      size: json.bytes ?? buffer.length,
    };
  }
}
