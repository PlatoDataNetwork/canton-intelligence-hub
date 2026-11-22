import type { Candidate } from "./cip-math";

export const CANDIDATES: Candidate[] = [
  { id: "canton-network", pid: null, name: "Canton Coin", symbol: "CC", native: true },
  { id: "bitsafe-bridged-wrapped-bitcoin-canton", pid: "cbtc", name: "CBTC (BitSafe)", symbol: "CBTC", native: true },
  { id: "chainlink", pid: "chainlink", name: "Chainlink", symbol: "LINK" },
  { id: "layerzero", pid: "layerzero", name: "LayerZero", symbol: "ZRO" },
  { id: "pyth-network", pid: "pyth", name: "Pyth Network", symbol: "PYTH" },
  { id: "redstone-oracles", pid: "redstone", name: "RedStone", symbol: "RED" },
  { id: "wormhole", pid: "wormhole", name: "Wormhole", symbol: "W" },
  { id: "solv-protocol", pid: "solv-protocol", name: "Solv Protocol", symbol: "SOLV" },
  { id: "frax-share", pid: "frax", name: "Frax", symbol: "FRAX" },
  { id: "connect-token-wct", pid: "walletconnect", name: "WalletConnect", symbol: "WCT" },
  { id: "goat-network", pid: "goat-network", name: "GOAT Network", symbol: "GOATED" },
  { id: "thetanuts-finance", pid: "thetanuts", name: "Thetanuts Finance", symbol: "NUTS", smallCap: true },
  { id: "node-2", pid: "nodeops", name: "NodeOps", symbol: "NODE", smallCap: true },
  { id: "houdini-swap", pid: "houdini-swap", name: "Houdini Swap", symbol: "LOCK", smallCap: true },
  { id: "trakx", pid: "trakx", name: "Trakx", symbol: "TRKX" },
  { id: "rize", pid: "t-rize", name: "T-RIZE", symbol: "RIZE", smallCap: true, connection: "Canton validator and tokenization builder", source: "https://www.canton.network/news/t-rize-group-strengthens-leadership-with-institutional-tokenization-of-structured-financial-products-on-canton-network" },
  { id: "lombard-protocol", pid: null, name: "Lombard", symbol: "BARD", connection: "Canton validator; BARD is on Ethereum", source: "https://www.lombard.finance/blog/lombard-joins-canton-network-as-validator-expanding-institutional-bitcoin-use-cases-in-the-canton-ecosystem/" },
  { id: "hackenai", pid: "hacken", name: "Hacken", symbol: "HAI", smallCap: true, connection: "Canton security audit provider", source: "https://hacken.io/network/canton/" },
  { id: "mintify", pid: "mintify", name: "Mintify", symbol: "MINT", connection: "Validator participation announced; public price feed unverified", source: "https://mintify.com/news/mintify-joins-canton-network-as-a-validator" },
  { id: "crypto-com-chain", pid: "crypto-com", name: "Cronos / Crypto.com", symbol: "CRO", connection: "Crypto.com is directory-listed as a Canton validator; CRO is not Canton-native", source: "https://www.canton.network/ecosystem" },
  { id: "xreserve-bridged-usdc-canton", pid: "usdc", name: "USDCx", symbol: "USDCX", stable: true },
  { id: "usd1-wlfi", pid: "usd1", name: "USD1", symbol: "USD1", stable: true },
  { id: "ondo-finance", pid: "ondo-finance", name: "Ondo Finance", symbol: "ONDO", connection: "Institutional-grade tokenized financial assets on Canton", source: "https://cctools.network/ecosystem/ondo-finance" },
  { id: "ethena", pid: "ethena", name: "Ethena", symbol: "ENA", connection: "Internet-native currency layer in the Canton ecosystem", source: "https://cctools.network/ecosystem/ethena" },
  { id: "ether-fi", pid: "ether-fi", name: "ether.fi", symbol: "ETHFI", connection: "Liquid restaking protocol operating a Canton validator", source: "https://cctools.network/ecosystem/ether-fi" },
  { id: "lido-dao", pid: "lido", name: "Lido", symbol: "LDO", connection: "Liquid staking protocol and Canton validator", source: "https://cctools.network/ecosystem/lido" },
  { id: "zebec-network", pid: "zebec-network", name: "Zebec Network", symbol: "ZBCN", connection: "Real-time streaming payments protocol expanding to Canton", source: "https://cctools.network/ecosystem/zebec-network" },
  { id: "plume", pid: "plume", name: "Plume Network", symbol: "PLUME", connection: "RWA-focused L1 and multi-chain partner with Canton Network", source: "https://cctools.network/ecosystem/plume" },
  { id: "hyperliquid", pid: "hyperliquid", name: "Hyperliquid", symbol: "HYPE", connection: "Perpetual DEX listed in the Canton ecosystem Registry", source: "https://hyperfoundation.org/" },
  { id: "ripple", pid: "ripple", name: "XRP (Ripple)", symbol: "XRP", connection: "Ripple listed in the Canton ecosystem Registry", source: "https://ripple.com" },
  { id: "okb", pid: "okx", name: "OKX (OKB)", symbol: "OKB", connection: "OKX is listed in the Canton ecosystem Registry", source: "https://www.okx.com" },
  { id: "bitget-token", pid: "bitget", name: "Bitget (BGB)", symbol: "BGB", connection: "Bitget is listed in the Canton ecosystem Registry", source: "https://www.bitget.com" },
  { id: "kucoin-shares", pid: "kucoin", name: "KuCoin (KCS)", symbol: "KCS", connection: "KuCoin is listed in the Canton ecosystem Registry", source: "https://www.kucoin.com" },
  { id: "gatechain-token", pid: "gate", name: "Gate (GT)", symbol: "GT", connection: "Gate is listed in the Canton ecosystem Registry", source: "https://www.gate.com" },
];
// Public tokens of Registry companies that get a pricing page/overlay but are NOT index constituents
// (adding them to CANDIDATES would change CIPX membership and weights).
export const PRICE_ONLY: Candidate[] = [
  { id: "edel", pid: "edel", name: "Edel Finance", symbol: "EDEL", connection: "Edel Finance ran a Canton reward campaign; EDEL trades outside Canton", source: "https://www.edel.finance/" },
  { id: "send-token-2", pid: "send", name: "Send", symbol: "SEND", connection: "Send ran Canton reward campaigns; SEND trades on Base", source: "https://send.app/" },
];
export const PRICED_ASSETS: Candidate[] = [...CANDIDATES, ...PRICE_ONLY];
