/** Select factual topic tags from article text, with Canton ecosystem defaults. */
export function socialHashtags(text: string): string {
  const topics: [RegExp, string][] = [
    [/\b(security|hack\w*|exploit\w*|threat\w*|hypernative)\b/i, "#BlockchainSecurity"],
    [/\b(tokeniz\w*|tokenis\w*|rwa|real.world assets?)\b/i, "#Tokenization"],
    [/\b(stablecoins?|payments?|settlement)\b/i, "#DigitalPayments"],
    [/\b(regulat\w*|compliance|custody)\b/i, "#DigitalAssets"],
    [/\b(defi|lending|liquidity)\b/i, "#DeFi"],
    [/\b(partners?\w*|integrat\w*|validators?)\b/i, "#CantonEcosystem"],
  ];
  const topic = topics.find(([pattern]) => pattern.test(text))?.[1] ?? "#OnchainFinance";
  return `#InfinitiMarkets #CantonNetwork ${topic}`;
}