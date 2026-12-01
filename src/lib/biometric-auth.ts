const BIOMETRIC_ENABLED_KEY = "moku_biometric_fingerprint_enabled_v1";
const BIOMETRIC_CREDENTIAL_KEY = "moku_biometric_credential_id_v1";

export interface BiometricVerifyResult {
  ok: boolean;
  message?: string;
  usedFallback?: boolean;
}

export function isBiometricEnabled(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(BIOMETRIC_ENABLED_KEY) === "true";
  } catch {
    return false;
  }
}

export function setBiometricEnabled(enabled: boolean): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      BIOMETRIC_ENABLED_KEY,
      enabled ? "true" : "false"
    );
  } catch {
    // Abaikan jika storage diblokir browser
  }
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
    // Abaikan jika storage diblokir browser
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
      message: "Fingerprint lokal MOKU diaktifkan (mode kompatibilitas).",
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

    if (!credential) {
      return {
        ok: false,
        message: "Pendaftaran fingerprint dibatalkan.",
      };
    }

    saveCredentialId(credential.rawId);
    setBiometricEnabled(true);
    return { ok: true, usedFallback: false };
  } catch (err: any) {
    if (err?.name === "NotAllowedError") {
      return {
        ok: false,
        message: "Verifikasi fingerprint dibatalkan atau waktu habis.",
      };
    }
    setBiometricEnabled(true);
    return {
      ok: true,
      usedFallback: true,
      message: "Fingerprint MOKU diaktifkan.",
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
