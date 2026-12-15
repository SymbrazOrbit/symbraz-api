import { WalletTransaction } from '../entities/wallet-transaction.entity';
import { CurrencyCode } from '../enums/currency-code.enum';

export interface PaystackInitializeRequest {
  email: string;
  amount: string;
  currency: CurrencyCode;
  reference: string;
  callback_url: string;
  metadata: {
    transactionId: string;
    userId: string;
  };
}

export interface PaystackInitializeResponseData {
  authorization_url: string;
  access_code: string;
  reference: string;
}

export interface PaystackInitializeResponse {
  status: boolean;
  message: string;
  data?: PaystackInitializeResponseData;
}

export interface PaystackVerifyResponseData {
  status: string;
  reference: string;
  amountMinorUnits: string;
  currency: CurrencyCode;
}

export interface PaystackVerifyResponse {
  status: boolean;
  message: string;
  data?: PaystackVerifyResponseData;
}

export interface PaystackInitiateDepositResult {
  transaction: WalletTransaction;
  authorizationUrl: string;
  accessCode: string;
  reference: string;
}

export interface PaystackPaymentDetails {
  amountMinorUnits: string;
  currency: CurrencyCode;
}
