import { describe, expect, it } from 'vitest';
import { detectImageMagicBytes } from './uploads.service';

describe('Upload Magic-Byte Security Validation', () => {
  it('accepts valid JPEG, PNG, and WebP headers', () => {
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(detectImageMagicBytes(jpeg)).toEqual({ ext: 'jpg', mime: 'image/jpeg' });

    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    expect(detectImageMagicBytes(png)).toEqual({ ext: 'png', mime: 'image/png' });

    const webp = Buffer.from('RIFF1234WEBPdata', 'ascii');
    expect(detectImageMagicBytes(webp)).toEqual({ ext: 'webp', mime: 'image/webp' });
  });

  it('rejects SVG, HTML, and arbitrary text/executable payloads', () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    expect(detectImageMagicBytes(svg)).toBeNull();

    const html = Buffer.from('<!DOCTYPE html><html><body>xss</body></html>');
    expect(detectImageMagicBytes(html)).toBeNull();

    const exe = Buffer.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0, 0, 0, 0, 0, 0]);
    expect(detectImageMagicBytes(exe)).toBeNull();
  });
});
