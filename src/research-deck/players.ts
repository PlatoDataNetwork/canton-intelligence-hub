import catalog from '../../public/canton/data/canton-power-25.json';

// This review edition excludes Hypernative without altering the site's original roster.
// Nasdaq is documented in the Nov 10 Registry snapshot by Canton's official directory.
export const REVIEW_POWER_25 = catalog.players.map(player => player.id === 'hypernative' ? {
  ...player,
  id: 'nasdaq',
  name: 'Nasdaq',
  sector: 'Market infrastructure',
  summary: 'The official Canton directory identifies Calypso collateral mobility and Daml-based carbon-credit marketplace services.',
  website: 'https://www.nasdaq.com',
  registry: '/registry/nasdaq',
  evidence: 'https://www.canton.network/ecosystem',
  evidenceDate: '2026-11-10',
  logo: '/__l5e/assets-v1/96ae2c0e-536a-4ad0-87f5-a07030fd0249/bd68e00b7e09-df2c046181cd6965-192.webp',
} : player);

export const FEATURED_PLAYERS = [
  ['Canton Network', 'Protocol and interoperability'],
  ['Canton Foundation', 'Governance and onboarding'],
  ['Digital Asset', 'Canton and Daml technology'],
  ['DTCC', 'Post-trade infrastructure'],
  ['IntellectEU / CatalyX', 'Implementation and node operations'],
  ['Broadridge', 'Distributed Ledger Repo'],
  ['Euroclear', 'Settlement and collateral'],
  ['Chainlink', 'Data and interoperability'],
] as const;