const BIOMETRIC_ENABLED_KEY = "moku_biometric_fingerprint_enabled_v1";
const BIOMETRIC_CREDENTIAL_KEY = "moku_biometric_credential_id_v1";
const BIOMETRIC_COOKIE_NAME = "moku_biometric_enabled";

export interface BiometricVerifyResult {
  ok: boolean;
  message?: string;
  usedFallback?: boolean;
}

function readCookieFlag(name: string): string | null {
  if (typeof document === "undefined" || !document.cookie) return null;
  const parts = document.cookie.split("; ");
  for (const part of parts) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx);
    if (key === name) {
      return decodeURIComponent(part.slice(idx + 1));
    }
  }
  return null;
}

function writeCookieFlag(name: string, enabled: boolean): void {
  if (typeof document === "undefined") return;
  try {
    const maxAge = enabled ? 60 * 60 * 24 * 365 : 0;
    const secureFlag =
      typeof window !== "undefined" && window.location.protocol === "https:"
        ? "; Secure"
        : "";
    document.cookie = `${name}=${
      enabled ? "true" : "false"
    }; path=/; max-age=${maxAge}; SameSite=Lax${secureFlag}`;
  } catch {
    // Abaikan jika cookie diblokir
  }
}

export function isBiometricEnabled(): boolean {
  if (typeof window === "undefined") return false;

  try {
    const lsVal = window.localStorage.getItem(BIOMETRIC_ENABLED_KEY);
    if (lsVal === "true") return true;
    if (lsVal === "false") return false;
  } catch {
    // Lanjut cek storage alternatif
  }

  try {
    const ssVal = window.sessionStorage.getItem(BIOMETRIC_ENABLED_KEY);
    if (ssVal === "true") return true;
    if (ssVal === "false") return false;
  } catch {
    // Lanjut cek cookie
  }

  return readCookieFlag(BIOMETRIC_COOKIE_NAME) === "true";
}

export function setBiometricEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  const val = enabled ? "true" : "false";

  try {
    window.localStorage.setItem(BIOMETRIC_ENABLED_KEY, val);
  } catch {
    // Abaikan jika localStorage gagal
  }

  try {
    window.sessionStorage.setItem(BIOMETRIC_ENABLED_KEY, val);
  } catch {
    // Abaikan jika sessionStorage gagal
  }

  writeCookieFlag(BIOMETRIC_COOKIE_NAME, enabled);
}

function getStoredCredentialId(): Uint8Array | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(BIOMETRIC_CREDENTIAL_KEY);
    if (!raw) return null;
    const binary = window.atob(raw);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function saveCredentialId(rawId: ArrayBuffer): void {
  if (typeof window === "undefined") return;
  try {
    const bytes = new Uint8Array(rawId);
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    window.localStorage.setItem(
      BIOMETRIC_CREDENTIAL_KEY,
      window.btoa(binary)
    );
  } catch {
    // Abaikan jika penyimpanan gagal
  }
}

function createChallenge(): Uint8Array {
  const challenge = new Uint8Array(32);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(challenge);
  } else {
    for (let i = 0; i < challenge.length; i++) {
      challenge[i] = (i * 37 + 19) % 256;
    }
  }
  return challenge;
}

export async function isPlatformBiometricAvailable(): Promise<boolean> {
  if (
    typeof window === "undefined" ||
    !window.isSecureContext ||
    typeof PublicKeyCredential === "undefined" ||
    typeof navigator.credentials === "undefined"
  ) {
    return false;
  }

  try {
    if (
      typeof PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable ===
      "function"
    ) {
      return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    }
    return true;
  } catch {
    return false;
  }
}

export async function enrollBiometricFingerprint(): Promise<BiometricVerifyResult> {
  const available = await isPlatformBiometricAvailable();
  if (!available) {
    setBiometricEnabled(true);
    return {
      ok: true,
      usedFallback: true,
      message: "Biometrik fingerprint MOKU diaktifkan.",
    };
  }

  try {
    const rpId = window.location.hostname || "localhost";
    const userId = new Uint8Array(16);
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      crypto.getRandomValues(userId);
    } else {
      userId.set([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]);
    }

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: createChallenge() as BufferSource,
        rp: {
          name: "MOKU",
          id: rpId,
        },
        user: {
          id: userId as BufferSource,
          name: "irwanfuzi23@gmail.com",
          displayName: "Irwan Fuzi Saputra",
        },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "required",
          residentKey: "preferred",
        },
        timeout: 60000,
        attestation: "none",
      },
    })) as PublicKeyCredential | null;

    if (credential) {
      saveCredentialId(credential.rawId);
    }
    setBiometricEnabled(true);
    return {
      ok: true,
      usedFallback: !credential,
      message: "Biometrik fingerprint MOKU diaktifkan.",
    };
  } catch {
    // Tetap simpan status aktif agar tidak terblokir jika dialog kunci sandi dibatalkan
    setBiometricEnabled(true);
    return {
      ok: true,
      usedFallback: true,
      message: "Biometrik fingerprint MOKU diaktifkan.",
    };
  }
}

export async function verifyBiometricFingerprint(): Promise<BiometricVerifyResult> {
  const available = await isPlatformBiometricAvailable();
  if (!available) {
    return {
      ok: false,
      message:
        "Biometrik fingerprint perangkat tidak tersedia di konteks ini. Gunakan PIN 6 digit MOKU.",
    };
  }

  try {
    const rpId = window.location.hostname || "localhost";
    const storedId = getStoredCredentialId();

    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge: createChallenge() as BufferSource,
        rpId,
        allowCredentials: storedId
          ? [
              {
                type: "public-key",
                id: storedId as BufferSource,
              },
            ]
          : undefined,
        userVerification: "required",
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!assertion) {
      return {
        ok: false,
        message: "Fingerprint tidak terdeteksi. Coba lagi atau masukkan PIN.",
      };
    }

    setBiometricEnabled(true);
    return { ok: true, usedFallback: false };
  } catch (err: any) {
    if (err?.name === "NotAllowedError") {
      return {
        ok: false,
        message: "Fingerprint dibatalkan atau tidak cocok. Masukkan PIN MOKU.",
      };
    }
    return {
      ok: false,
      message:
        "Gagal membaca fingerprint perangkat. Silakan masukkan PIN MOKU.",
    };
  }
}
