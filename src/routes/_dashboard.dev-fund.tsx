import { createFileRoute } from '@tanstack/react-router';
import { DevFundPage } from '@/devfund/DevFundPage';
const title='Dev Fund — Canton Signals';
const description='Explore Canton development funding, on-chain grants, beneficiaries and official Special Interest Group discussions with source-linked GitHub evidence.';
export const Route=createFileRoute('/_dashboard/dev-fund')({head:()=>({meta:[{title},{name:'description',content:description},{property:'og:title',content:title},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]}),component:DevFundPage});