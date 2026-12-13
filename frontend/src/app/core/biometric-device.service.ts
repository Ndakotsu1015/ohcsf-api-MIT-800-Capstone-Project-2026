import { Injectable, signal } from '@angular/core';

export interface FingerCapture { finger: string; quality: number; template: string }

/**
 * Fingerprint capture device.
 *
 * This build ships a SIMULATED scanner so the enrollment and verification
 * flows can be demonstrated without hardware. To use a real reader, replace
 * capture() / match() with calls to the vendor SDK (SecuGen WebAPI,
 * DigitalPersona WebSdk, Futronic, ...) – the rest of the app is unchanged.
 */
@Injectable({ providedIn: 'root' })
export class BiometricDeviceService {
  readonly simulated = true;
  readonly deviceName = signal('OHCSF Capture Client (simulated reader)');

  /** Capture one finger. Resolves after the sensor "reads" the print. */
  async capture(finger: string): Promise<FingerCapture> {
    await this.wait(1400 + Math.random() * 900);
    const quality = Math.round(68 + Math.random() * 31);
    const template = Array.from(crypto.getRandomValues(new Uint8Array(48)), (b) => b.toString(16).padStart(2, '0')).join('');
    return { finger, quality, template: `${finger}:${template}` };
  }

  /** 1:1 match against the enrolled print. Returns a 0–100 score. */
  async match(finger: string, enrolled: boolean): Promise<number> {
    await this.wait(1600 + Math.random() * 700);
    return enrolled ? Math.round(86 + Math.random() * 13) : Math.round(8 + Math.random() * 30);
  }

  private wait(ms: number): Promise<void> {
    return new Promise((r) => setTimeout(r, ms));
  }
}
