// @ts-nocheck — imported CIP code, kept close to the source project.
// Builds the human-readable message wallets sign before casting a sentiment vote.
// Includes chain id, domain (anti-phishing), nonce (replay protection) and a
// plain-English statement so anyone re-reading the signature can verify intent.

export interface VoteMessageInput {
  wallet: string;
  ticker: string;
  vote: "bullish" | "bearish";
  action: "cast" | "remove";
  chainId: number;
  /** Display label for the asset (e.g. "MSTR" or "Saylor for President: MSTR"). */
  displayLabel?: string;
  /** Optional override for the message header. */
  header?: string;
  /** Optional plain-English statement. If omitted, a sensible default is used. */
  statement?: string;
}

export interface BuiltVoteMessage {
  message: string;
  nonce: string;
  timestamp: string;
  domain: string;
}

function randomNonce(): string {
  if (typeof crypto !== "undefined" && "getRandomValues" in crypto) {
    const buf = new Uint8Array(16);
    crypto.getRandomValues(buf);
    return Array.from(buf, (b) => b.toString(16).padStart(2, "0")).join("");
  }
  return Math.random().toString(16).slice(2).padEnd(16, "0");
}

function currentDomain(): string {
  return "sip.w3ai.io";
}

const HUMAN_LABELS: Record<string, string> = {
  bullish: "BULLISH",
  bearish: "BEARISH",
};

export function buildVoteMessage(input: VoteMessageInput): BuiltVoteMessage {
  const {
    wallet,
    ticker,
    vote,
    action,
    chainId,
    displayLabel,
    header = "CIP Sentiment Vote",
    statement,
  } = input;

  const timestamp = new Date().toISOString();
  const nonce = randomNonce();
  const domain = currentDomain();
  const subject = displayLabel ?? ticker;
  const verb = action === "remove" ? "withdrew" : "recorded";
  const stance = HUMAN_LABELS[vote] ?? vote.toUpperCase();
  const sentence =
    statement ??
    `${wallet} ${verb} ${stance} sentiment on ${subject} at ${timestamp}.`;

  const message = [
    header,
    "",
    `Wallet: ${wallet}`,
    `Ticker: ${ticker}`,
    `Vote: ${vote}`,
    `Action: ${action}`,
    `Chain ID: ${chainId}`,
    `Domain: ${domain}`,
    `Nonce: ${nonce}`,
    `Timestamp: ${timestamp}`,
    "",
    "Statement:",
    sentence,
  ].join("\n");

  return { message, nonce, timestamp, domain };
}
