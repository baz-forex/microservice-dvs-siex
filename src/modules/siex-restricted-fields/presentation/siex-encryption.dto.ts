import { EncryptionMethod } from "@gs/crypto";

/**
 * Metadata criptográfica exclusiva de SIEX.
 *
 * El envelope de Portal-Divisas no pertenece a estas clases: al no declarar
 * metadata para sus propiedades, permanece legible para consumidores y soporte.
 */
export class SiexRequestEncryption {
  @EncryptionMethod("AES_GCM")
  restriccion?: string;
}

export class SiexResponseEncryption {
  @EncryptionMethod("RSA_OAEP")
  id?: string;

  @EncryptionMethod("RSA_OAEP")
  descripcion?: string;
}
