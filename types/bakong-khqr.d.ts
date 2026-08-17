// Ambient type declarations for the official NBC Khqr SDK (bakong-khqr).
//
// The package ships as untyped CommonJS JS. This declares only the surface
// this project uses (individual dynamic-QR generation, decode, verify). See
// node_modules/bakong-khqr for the authoritative implementation.
//
// Response convention (see src/model/response.js):
//   - success: status.code === 0, data present
//   - error:   status.code === 1, data null, errorCode/message set

declare module "bakong-khqr" {
  export const khqrData: {
    currency: {
      usd: number;
      khr: number;
    };
    merchantType: {
      merchant: "merchant";
      individual: "individual";
    };
  };

  export class IndividualInfo {
    constructor(
      bakongAccountID: string,
      merchantName: string,
      merchantCity: string,
      optional?: {
        amount?: string;
        currency?: number;
        billNumber?: string;
        expirationTimestamp?: string;
      },
    );
    bakongAccountID: string;
    merchantName: string;
    merchantCity: string;
    amount?: string;
    currency?: number;
    billNumber?: string;
    expirationTimestamp?: string;
  }

  export class BakongKHQR {
    generateIndividual(info: IndividualInfo): {
      status: { code: number; errorCode: number | null; message: string | null };
      data: { qr: string; md5: string } | null;
    };
    static decode(qr: string): {
      status: { code: number; errorCode: number | null; message: string | null };
      data: Record<string, unknown> | null;
    };
    static verify(qr: string): { isValid: boolean };
  }
}