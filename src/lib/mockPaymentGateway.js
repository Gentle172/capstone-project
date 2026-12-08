// Pretend payment provider. It is given a token, never a card number.
import { randomUUID } from 'node:crypto';

export function createMockPaymentGateway() {
  return {
    async charge({ paymentToken }) {
      if (paymentToken === 'tok_decline') return { ok: false };
      return { ok: true, transactionId: randomUUID() };
    },
    async refund() {
      return { ok: true };
    },
  };
}
