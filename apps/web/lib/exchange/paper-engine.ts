/**
 * Deterministic paper-fill calculator. This module calculates a simulated fill
 * only; it does not persist orders, maintain balances, fetch prices, or execute
 * real trades. Callers must persist a ledger transactionally before presenting
 * a durable paper portfolio.
 */
export type PaperOrderSide = 'BUY' | 'SELL';

export type PaperFillInput = {
  side: PaperOrderSide;
  /** Whole-token price expressed in paise, as an integer decimal string. */
  pricePaise: string;
  /** Token quantity expressed in 1e-8 atoms, as an integer decimal string. */
  quantityAtoms: string;
  /** Fee in basis points. 100 bps = 1%. */
  feeBps: number;
};

export type PaperFill = {
  side: PaperOrderSide;
  pricePaise: string;
  quantityAtoms: string;
  notionalPaise: string;
  feePaise: string;
  cashDeltaPaise: string;
  /** Positive means cash credited; negative means cash debited. */
  currency: 'INR';
  simulated: true;
};

const ATOMS_PER_TOKEN = BigInt('100000000');
const BPS_DENOMINATOR = BigInt('10000');
const INTEGER_PATTERN = /^(0|[1-9]\d*)$/;

function parsePositiveInteger(value: string, field: string): bigint {
  if (!INTEGER_PATTERN.test(value)) {
    throw new TypeError(field + ' must be a non-negative integer string.');
  }
  const parsed = BigInt(value);
  if (parsed <= BigInt(0)) {
    throw new RangeError(field + ' must be greater than zero.');
  }
  return parsed;
}

function divideRoundHalfUp(numerator: bigint, denominator: bigint): bigint {
  return (numerator + denominator / BigInt(2)) / denominator;
}

export function calculatePaperFill(input: PaperFillInput): PaperFill {
  if (input.side !== 'BUY' && input.side !== 'SELL') {
    throw new TypeError('Unsupported paper order side.');
  }
  if (!Number.isInteger(input.feeBps) || input.feeBps < 0 || input.feeBps > 10_000) {
    throw new RangeError('feeBps must be an integer between 0 and 10000.');
  }

  const price = parsePositiveInteger(input.pricePaise, 'pricePaise');
  const quantity = parsePositiveInteger(input.quantityAtoms, 'quantityAtoms');
  const notional = divideRoundHalfUp(price * quantity, ATOMS_PER_TOKEN);
  const fee = divideRoundHalfUp(notional * BigInt(input.feeBps), BPS_DENOMINATOR);
  const cashDelta = input.side === 'BUY' ? -(notional + fee) : notional - fee;

  return {
    side: input.side,
    pricePaise: price.toString(),
    quantityAtoms: quantity.toString(),
    notionalPaise: notional.toString(),
    feePaise: fee.toString(),
    cashDeltaPaise: cashDelta.toString(),
    currency: 'INR',
    simulated: true,
  };
}
