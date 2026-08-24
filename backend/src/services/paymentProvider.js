const crypto = require("crypto");

const PAYMENT_METHODS = {
  TELEBIRR: {
    value: "TELEBIRR",
    provider: "telebirr",
    requiresOnlinePayment: true,
  },
  CBE_BIRR: {
    value: "CBE_BIRR",
    provider: "cbebirr",
    requiresOnlinePayment: true,
  },
  BANK_TRANSFER: {
    value: "BANK_TRANSFER",
    provider: "bank_transfer",
    requiresOnlinePayment: true,
  },
  PAY_AT_PHARMACY: {
    value: "PAY_AT_PHARMACY",
    provider: "pay_at_pharmacy",
    requiresOnlinePayment: false,
  },
};

const PAYMENT_STATUS = {
  PENDING: "PENDING",
  PROCESSING: "PROCESSING",
  PAID: "PAID",
  FAILED: "FAILED",
  CANCELLED: "CANCELLED",
  REFUNDED: "REFUNDED",
};

const MOCK_WEBHOOKS_ENABLED = process.env.PAYMENT_MOCK_WEBHOOKS === "true";

function getWebhookSecret() {
  if (process.env.PAYMENT_WEBHOOK_SECRET) return process.env.PAYMENT_WEBHOOK_SECRET;
  if (process.env.NODE_ENV === "production") {
    throw new Error("PAYMENT_WEBHOOK_SECRET must be set in production.");
  }
  console.warn("[paymentProvider] PAYMENT_WEBHOOK_SECRET not set; using dev fallback secret.");
  return "medfinder-payment-webhook-dev-secret";
}

function signPayload(payload) {
  const data = JSON.stringify(payload);
  return crypto.createHmac("sha256", getWebhookSecret()).update(data).digest("hex");
}

function verifyWebhookSignature(payload, signature) {
  if (!signature) return false;
  const expected = signPayload(payload);
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

class PaymentProvider {
  constructor(providerName) {
    this.providerName = providerName;
    this.mode = process.env.PAYMENT_PROVIDER_MODE || "mock";
  }

  async createPayment({ amount, phone, idempotencyKey }) {
    if (this.mode === "mock") {
      const reference = `MOCK-${this.providerName.toUpperCase()}-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
      console.log(
        `[PaymentProvider:mock] ${this.providerName} createPayment started (amount=${amount}, phone=${phone}, idem=${idempotencyKey}) -> ${reference}. ` +
          `Real provider integration pending; payment stays PENDING until a verified webhook arrives.`
      );
      return {
        provider: this.providerName,
        providerReference: reference,
        providerStatus: "PENDING",
        status: PAYMENT_STATUS.PENDING,
        approvalUrl: null,
      };
    }
    throw new Error(`Payment provider "${this.providerName}" is not configured yet.`);
  }

  async verifyPayment({ providerReference }) {
    if (this.mode === "mock") {
      console.log(
        `[PaymentProvider:mock] verifyPayment(${providerReference}) -> PENDING (no verified webhook received).`
      );
      return {
        provider: this.providerName,
        providerReference,
        providerStatus: "PENDING",
        status: PAYMENT_STATUS.PENDING,
      };
    }
    throw new Error(`Payment provider "${this.providerName}" is not configured yet.`);
  }

  parseWebhook(body) {
    if (this.mode === "mock") {
      const outcome = body.outcome === "SUCCESS" ? "SUCCESS" : "FAILED";
      return {
        providerReference: body.reference,
        outcome,
        providerTransactionId: body.provider_transaction_id || null,
      };
    }
    throw new Error(`Payment provider "${this.providerName}" is not configured yet.`);
  }

  buildSignedWebhook({ providerReference, outcome, providerTransactionId }) {
    if (this.mode !== "mock") {
      throw new Error("Signed webhook simulation is only available in mock mode.");
    }
    const payload = {
      event: "payment.callback",
      reference: providerReference,
      outcome: outcome === "SUCCESS" ? "SUCCESS" : "FAILED",
      provider_transaction_id: providerTransactionId || null,
      timestamp: new Date().toISOString(),
    };
    return {
      payload,
      signature: signPayload(payload),
    };
  }
}

function getProviderForMethod(method) {
  const config = PAYMENT_METHODS[method];
  if (!config) {
    throw new Error(`Unsupported payment method: ${method}`);
  }
  return new PaymentProvider(config.provider);
}

module.exports = {
  PAYMENT_METHODS,
  PAYMENT_STATUS,
  PaymentProvider,
  getProviderForMethod,
  signPayload,
  verifyWebhookSignature,
  MOCK_WEBHOOKS_ENABLED,
};
