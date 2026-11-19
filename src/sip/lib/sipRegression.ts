// @ts-nocheck — imported CIP code, kept close to the source project.
// CIP regression coefficients, BTC sensitivity scenarios, implied betas
// and the full daily backtest series — imported verbatim from the source
// spreadsheet `SIP_dollar_weighted_final_V1.xlsx`
// (tabs: Daily_Data, Long_Sample_Regression, Complete_Factor_Regression,
// BTC_Scenarios, Sources).
//
// These are the canonical statistical inputs behind the dollar-weighted
// CIPX Index — every number here is sourced from the published V1 model
// and is exposed in the UI on /cipx-index.

import DAILY_HISTORY from "@/sip/data/sipDailyHistory.json";

export interface RegressionCoefficient {
  variable: string;
  coef: number;
  se: number;
  t: number;
}

export interface RegressionModel {
  dependent: string;
  n: number;
  r2: number;
  adjR2: number;
  start: string;
  end: string;
  coefficients: RegressionCoefficient[];
}

/** Long-sample regression (Sep 3, 2025 → May 14, 2026, n=176).
 *  Excludes ZQ implied Fed Funds and VIX. V1 workbook values. */
export const SIP_LONG_REGRESSION: RegressionModel[] = [
  {"dependent":"MSTR","n":176,"r2":0.9476,"adjR2":0.9461,"start":"2025-09-03","end":"2026-05-14","coefficients":[{"variable":"Intercept","coef":0.000975,"se":0.000857,"t":1.1375},{"variable":"BTC_Return","coef":1.08567,"se":0.038293,"t":28.3515},{"variable":"QQQ_Return","coef":0.193853,"se":0.110271,"t":1.758},{"variable":"Delta_Diluted mNAV","coef":0.786349,"se":0.029759,"t":26.4241},{"variable":"Delta_10Y","coef":0.01825,"se":0.021818,"t":0.8365},{"variable":"Delta_HY OAS","coef":0.034224,"se":0.019157,"t":1.7865}]},
  {"dependent":"STRK","n":176,"r2":0.494,"adjR2":0.4791,"start":"2025-09-03","end":"2026-05-14","coefficients":[{"variable":"Intercept","coef":-0.000214,"se":0.001155,"t":-0.1852},{"variable":"BTC_Return","coef":0.17979,"se":0.125473,"t":1.4329},{"variable":"MSTR_Return","coef":0.209381,"se":0.104059,"t":2.0121},{"variable":"Delta_10Y","coef":0.003512,"se":0.029173,"t":0.1204},{"variable":"Delta_HY OAS","coef":-0.003522,"se":0.021964,"t":-0.1604},{"variable":"Delta_Diluted mNAV","coef":0.009278,"se":0.091879,"t":0.101}]},
  {"dependent":"STRF","n":176,"r2":0.3315,"adjR2":0.3119,"start":"2025-09-03","end":"2026-05-14","coefficients":[{"variable":"Intercept","coef":-0.00014,"se":0.000944,"t":-0.1487},{"variable":"BTC_Return","coef":0.075217,"se":0.102566,"t":0.7334},{"variable":"MSTR_Return","coef":0.153642,"se":0.085062,"t":1.8062},{"variable":"Delta_10Y","coef":-0.011832,"se":0.023847,"t":-0.4962},{"variable":"Delta_HY OAS","coef":-0.013669,"se":0.017954,"t":-0.7613},{"variable":"Delta_Diluted mNAV","coef":-0.044472,"se":0.075105,"t":-0.5921}]},
  {"dependent":"STRC","n":176,"r2":0.3953,"adjR2":0.3776,"start":"2025-09-03","end":"2026-05-14","coefficients":[{"variable":"Intercept","coef":0.00016,"se":0.000465,"t":0.3454},{"variable":"BTC_Return","coef":-0.107358,"se":0.050455,"t":-2.1278},{"variable":"MSTR_Return","coef":0.217325,"se":0.041844,"t":5.1937},{"variable":"Delta_10Y","coef":0.013538,"se":0.011731,"t":1.1541},{"variable":"Delta_HY OAS","coef":0.001545,"se":0.008832,"t":0.175},{"variable":"Delta_Diluted mNAV","coef":-0.134935,"se":0.036946,"t":-3.6522}]},
  {"dependent":"STRD","n":176,"r2":0.307,"adjR2":0.2866,"start":"2025-09-03","end":"2026-05-14","coefficients":[{"variable":"Intercept","coef":0.000288,"se":0.001083,"t":0.2663},{"variable":"BTC_Return","coef":0.055467,"se":0.117606,"t":0.4716},{"variable":"MSTR_Return","coef":0.172275,"se":0.097535,"t":1.7663},{"variable":"Delta_10Y","coef":-0.016225,"se":0.027344,"t":-0.5934},{"variable":"Delta_HY OAS","coef":-0.032241,"se":0.020587,"t":-1.5661},{"variable":"Delta_Diluted mNAV","coef":-0.055094,"se":0.086118,"t":-0.6398}]},
  // BTC and CIPX Index added — OLS computed from the Daily_Data tab
  // (Sep 4, 2025 → May 15, 2026, n=176 daily returns). BTC is regressed on
  // the five equity legs; CIPX Index is regressed on all six constituents
  // (R² ≈ 1 by construction since the index is a dollar-weighted basket).
  {"dependent":"BTC","n":176,"r2":0.7384,"adjR2":0.7307,"start":"2025-09-04","end":"2026-05-15","coefficients":[{"variable":"Intercept","coef":-0.000346,"se":0.001093,"t":-0.3169},{"variable":"MSTR_Return","coef":0.448734,"se":0.033962,"t":13.2128},{"variable":"STRK_Return","coef":0.084065,"se":0.090176,"t":0.9322},{"variable":"STRF_Return","coef":0.087945,"se":0.125369,"t":0.7015},{"variable":"STRC_Return","coef":-0.074261,"se":0.210976,"t":-0.352},{"variable":"STRD_Return","coef":0.079724,"se":0.098291,"t":0.8111}]},
  {"dependent":"CIPX Index","n":176,"r2":0.9939,"adjR2":0.9936,"start":"2025-09-04","end":"2026-05-15","coefficients":[{"variable":"Intercept","coef":-0.000223,"se":0.000102,"t":-2.1957},{"variable":"BTC_Return","coef":0.148309,"se":0.007121,"t":20.8276},{"variable":"MSTR_Return","coef":0.100329,"se":0.004489,"t":22.3492},{"variable":"STRK_Return","coef":0.182443,"se":0.008394,"t":21.736},{"variable":"STRF_Return","coef":0.179251,"se":0.011657,"t":15.3777},{"variable":"STRC_Return","coef":0.169713,"se":0.019595,"t":8.6611},{"variable":"STRD_Return","coef":0.189218,"se":0.009143,"t":20.6947}]},
];

/** Complete-factor regression (Jan 26 → May 14, 2026, n=77).
 *  Adds ZQ implied Fed Funds and VIX. V1 workbook values. */
export const SIP_FULL_REGRESSION: RegressionModel[] = [
  {"dependent":"MSTR","n":77,"r2":0.959,"adjR2":0.9548,"start":"2026-01-26","end":"2026-05-14","coefficients":[{"variable":"Intercept","coef":0.002838,"se":0.001467,"t":1.9345},{"variable":"BTC_Return","coef":1.179935,"se":0.066501,"t":17.7431},{"variable":"QQQ_Return","coef":-0.197186,"se":0.202938,"t":-0.9717},{"variable":"Delta_Diluted mNAV","coef":0.922446,"se":0.057935,"t":15.922},{"variable":"Delta_10Y","coef":-0.011038,"se":0.036163,"t":-0.3052},{"variable":"Delta_HY OAS","coef":0.029615,"se":0.032038,"t":0.9244},{"variable":"Delta_Implied Fed Funds","coef":-0.527093,"se":0.524954,"t":-1.0041},{"variable":"Delta_VIX","coef":-0.001034,"se":0.001679,"t":-0.6161}]},
  {"dependent":"STRK","n":77,"r2":0.5892,"adjR2":0.5475,"start":"2026-01-26","end":"2026-05-14","coefficients":[{"variable":"Intercept","coef":-0.002197,"se":0.001599,"t":-1.3736},{"variable":"BTC_Return","coef":-0.062935,"se":0.172613,"t":-0.3646},{"variable":"MSTR_Return","coef":0.351858,"se":0.134275,"t":2.6204},{"variable":"Delta_10Y","coef":0.017846,"se":0.038783,"t":0.4602},{"variable":"Delta_HY OAS","coef":-0.042794,"se":0.032017,"t":-1.3366},{"variable":"Delta_Diluted mNAV","coef":-0.184565,"se":0.137771,"t":-1.3397},{"variable":"Delta_Implied Fed Funds","coef":0.345834,"se":0.574333,"t":0.6021},{"variable":"Delta_VIX","coef":0.000356,"se":0.001731,"t":0.2058}]},
  {"dependent":"STRF","n":77,"r2":0.4549,"adjR2":0.3996,"start":"2026-01-26","end":"2026-05-14","coefficients":[{"variable":"Intercept","coef":-0.000655,"se":0.001194,"t":-0.5485},{"variable":"BTC_Return","coef":-0.102156,"se":0.128873,"t":-0.7927},{"variable":"MSTR_Return","coef":0.226258,"se":0.10025,"t":2.2569},{"variable":"Delta_10Y","coef":-0.001759,"se":0.028956,"t":-0.0607},{"variable":"Delta_HY OAS","coef":-0.046407,"se":0.023904,"t":-1.9414},{"variable":"Delta_Diluted mNAV","coef":-0.108744,"se":0.10286,"t":-1.0572},{"variable":"Delta_Implied Fed Funds","coef":0.162337,"se":0.4288,"t":0.3786},{"variable":"Delta_VIX","coef":0.000724,"se":0.001292,"t":0.5604}]},
  {"dependent":"STRC","n":77,"r2":0.5698,"adjR2":0.5261,"start":"2026-01-26","end":"2026-05-14","coefficients":[{"variable":"Intercept","coef":-0.000746,"se":0.000679,"t":-1.0986},{"variable":"BTC_Return","coef":-0.228619,"se":0.073304,"t":-3.1188},{"variable":"MSTR_Return","coef":0.312804,"se":0.057023,"t":5.4856},{"variable":"Delta_10Y","coef":0.029637,"se":0.01647,"t":1.7994},{"variable":"Delta_HY OAS","coef":-0.001387,"se":0.013597,"t":-0.102},{"variable":"Delta_Diluted mNAV","coef":-0.236886,"se":0.058508,"t":-4.0488},{"variable":"Delta_Implied Fed Funds","coef":0.117655,"se":0.243905,"t":0.4824},{"variable":"Delta_VIX","coef":-0.000117,"se":0.000735,"t":-0.159}]},
  {"dependent":"STRD","n":77,"r2":0.387,"adjR2":0.3248,"start":"2026-01-26","end":"2026-05-14","coefficients":[{"variable":"Intercept","coef":-0.000585,"se":0.001516,"t":-0.3858},{"variable":"BTC_Return","coef":-0.085019,"se":0.163609,"t":-0.5196},{"variable":"MSTR_Return","coef":0.273075,"se":0.127271,"t":2.1456},{"variable":"Delta_10Y","coef":-0.008171,"se":0.03676,"t":-0.2223},{"variable":"Delta_HY OAS","coef":-0.026788,"se":0.030347,"t":-0.8827},{"variable":"Delta_Diluted mNAV","coef":-0.163556,"se":0.130584,"t":-1.2525},{"variable":"Delta_Implied Fed Funds","coef":0.270948,"se":0.544375,"t":0.4977},{"variable":"Delta_VIX","coef":0.001166,"se":0.00164,"t":0.7111}]},
  // BTC and CIPX Index added — OLS computed from the Daily_Data tab over the
  // complete-factor window (Jan 26 → May 14, 2026, n=77 daily returns).
  {"dependent":"BTC","n":77,"r2":0.8016,"adjR2":0.7876,"start":"2026-01-26","end":"2026-05-14","coefficients":[{"variable":"Intercept","coef":-0.001945,"se":0.00167,"t":-1.1648},{"variable":"MSTR_Return","coef":0.44477,"se":0.047018,"t":9.4595},{"variable":"STRK_Return","coef":0.208973,"se":0.149116,"t":1.4014},{"variable":"STRF_Return","coef":-0.049485,"se":0.208053,"t":-0.2378},{"variable":"STRC_Return","coef":-0.100679,"se":0.291741,"t":-0.3451},{"variable":"STRD_Return","coef":0.040566,"se":0.154697,"t":0.2622}]},
  {"dependent":"CIPX Index","n":77,"r2":0.9989,"adjR2":0.9988,"start":"2026-01-26","end":"2026-05-14","coefficients":[{"variable":"Intercept","coef":-0.000141,"se":0.0000707,"t":-1.9967},{"variable":"BTC_Return","coef":0.135803,"se":0.00498,"t":27.2719},{"variable":"MSTR_Return","coef":0.089513,"se":0.002966,"t":30.1797},{"variable":"STRK_Return","coef":0.16815,"se":0.006343,"t":26.5111},{"variable":"STRF_Return","coef":0.181171,"se":0.008733,"t":20.7453},{"variable":"STRC_Return","coef":0.178641,"se":0.012251,"t":14.5813},{"variable":"STRD_Return","coef":0.208405,"se":0.006494,"t":32.0919}]},
];

export interface BtcScenarioRow {
  btc: number;
  btcPct: number;
  mstr: number; mstrPct: number;
  strk: number; strf: number; strc: number; strd: number;
  sipIndex: number; sipPct: number;
  sipToken: number;
  betas: { MSTR: number; STRK: number; STRF: number; STRC: number; STRD: number };
}

/** BTC sensitivity scenarios anchored to May 1, 2026 baselines (V1 grid).
 *  Each row maps a hypothetical BTC price to modeled preferred prices,
 *  the resulting CIPX Index print, and the implied per-leg BTC betas. */
export const SIP_BTC_SCENARIOS: BtcScenarioRow[] = [
  {"btc":50000,"btcPct":-0.3617,"mstr":92.1724,"mstrPct":-0.4798,"strk":63.9595,"strf":88.6188,"strc":93.5318,"strd":67.1864,"sipIndex":758.0132,"sipPct":-0.242,"sipToken":0.075801,"betas":{"MSTR":1.4556,"STRK":0.4898,"STRF":0.2913,"STRC":0.1458,"STRD":0.3092}},
  {"btc":60000,"btcPct":-0.234,"mstr":120.1867,"mstrPct":-0.3216,"strk":69.9343,"strf":93.4528,"strc":96.052,"strd":71.0825,"sipIndex":842.5872,"sipPct":-0.1574,"sipToken":0.084259,"betas":{"MSTR":1.4556,"STRK":0.4898,"STRF":0.2913,"STRC":0.1458,"STRD":0.3092}},
  {"btc":70000,"btcPct":-0.1064,"mstr":150.4194,"mstrPct":-0.151,"strk":75.4193,"strf":97.745,"strc":98.2357,"strd":74.5524,"sipIndex":927.9539,"sipPct":-0.072,"sipToken":0.092795,"betas":{"MSTR":1.4556,"STRK":0.4898,"STRF":0.2913,"STRC":0.1458,"STRD":0.3092}},
  {"btc":80000,"btcPct":0.0213,"mstr":182.6907,"mstrPct":0.0312,"strk":80.5171,"strf":101.6222,"strc":100.1675,"strd":77.6947,"sipIndex":1014.5486,"sipPct":0.0145,"sipToken":0.101455,"betas":{"MSTR":1.4556,"STRK":0.4898,"STRF":0.2913,"STRC":0.1458,"STRD":0.3092}},
  {"btc":90000,"btcPct":0.149,"mstr":216.8571,"mstrPct":0.224,"strk":85.299,"strf":105.1695,"strc":101.9029,"strd":80.5763,"sipIndex":1102.6243,"sipPct":0.1026,"sipToken":0.110262,"betas":{"MSTR":1.4556,"STRK":0.4898,"STRF":0.2913,"STRC":0.1458,"STRD":0.3092}},
  {"btc":100000,"btcPct":0.2766,"mstr":252.8006,"mstrPct":0.4269,"strk":89.8168,"strf":108.4475,"strc":103.4807,"strd":83.2443,"sipIndex":1192.331,"sipPct":0.1923,"sipToken":0.119233,"betas":{"MSTR":1.4556,"STRK":0.4898,"STRF":0.2913,"STRC":0.1458,"STRD":0.3092}},
  {"btc":110000,"btcPct":0.4043,"mstr":290.4216,"mstrPct":0.6392,"strk":94.1093,"strf":111.5007,"strc":104.9291,"strd":85.7339,"sipIndex":1283.7572,"sipPct":0.2838,"sipToken":0.128376,"betas":{"MSTR":1.4556,"STRK":0.4898,"STRF":0.2913,"STRC":0.1458,"STRD":0.3092}},
  {"btc":120000,"btcPct":0.532,"mstr":329.6353,"mstrPct":0.8606,"strk":98.207,"strf":114.3631,"strc":106.269,"strd":88.0716,"sipIndex":1376.9531,"sipPct":0.377,"sipToken":0.137695,"betas":{"MSTR":1.4556,"STRK":0.4898,"STRF":0.2913,"STRC":0.1458,"STRD":0.3092}},
  {"btc":130000,"btcPct":0.6596,"mstr":370.3678,"mstrPct":1.0905,"strk":102.1339,"strf":117.061,"strc":107.5167,"strd":90.2784,"sipIndex":1471.9445,"sipPct":0.4719,"sipToken":0.147194,"betas":{"MSTR":1.4556,"STRK":0.4898,"STRF":0.2913,"STRC":0.1458,"STRD":0.3092}},
  {"btc":140000,"btcPct":0.7873,"mstr":412.5542,"mstrPct":1.3286,"strk":105.9094,"strf":119.6157,"strc":108.685,"strd":92.3708,"sipIndex":1568.7409,"sipPct":0.5687,"sipToken":0.156874,"betas":{"MSTR":1.4556,"STRK":0.4898,"STRF":0.2913,"STRC":0.1458,"STRD":0.3092}},
  {"btc":150000,"btcPct":0.9149,"mstr":456.137,"mstrPct":1.5746,"strk":109.5498,"strf":122.0441,"strc":109.7841,"strd":94.3624,"sipIndex":1667.3409,"sipPct":0.6673,"sipToken":0.166734,"betas":{"MSTR":1.4556,"STRK":0.4898,"STRF":0.2913,"STRC":0.1458,"STRD":0.3092}},
  {"btc":160000,"btcPct":1.0426,"mstr":501.0646,"mstrPct":1.8282,"strk":113.0682,"strf":124.3603,"strc":110.8222,"strd":96.2642,"sipIndex":1767.7359,"sipPct":0.7677,"sipToken":0.176774,"betas":{"MSTR":1.4556,"STRK":0.4898,"STRF":0.2913,"STRC":0.1458,"STRD":0.3092}},
  {"btc":170000,"btcPct":1.1703,"mstr":547.2906,"mstrPct":2.0891,"strk":116.4762,"strf":126.5761,"strc":111.8063,"strd":98.0856,"sipIndex":1869.9124,"sipPct":0.8699,"sipToken":0.186991,"betas":{"MSTR":1.4556,"STRK":0.4898,"STRF":0.2913,"STRC":0.1458,"STRD":0.3092}},
  {"btc":180000,"btcPct":1.2979,"mstr":594.7727,"mstrPct":2.3571,"strk":119.7834,"strf":128.7014,"strc":112.7422,"strd":99.8344,"sipIndex":1973.8536,"sipPct":0.9739,"sipToken":0.197385,"betas":{"MSTR":1.4556,"STRK":0.4898,"STRF":0.2913,"STRC":0.1458,"STRD":0.3092}},
];

/** Implied BTC betas (constant across scenarios — same row as published). */
export const SIP_BTC_BETAS = SIP_BTC_SCENARIOS[0].betas;

/** Linear interpolation of the scenario curve to estimate the CIPX Index
 *  print at an arbitrary BTC price. Clamps to the scenario range. */
export function interpolateSipIndexFromBtc(btc: number): {
  sipIndex: number;
  sipToken: number;
  mstr: number;
  strk: number;
  strf: number;
  strc: number;
  strd: number;
} {
  const rows = SIP_BTC_SCENARIOS;
  if (btc <= rows[0].btc) {
    const r = rows[0];
    return { sipIndex: r.sipIndex, sipToken: r.sipToken, mstr: r.mstr, strk: r.strk, strf: r.strf, strc: r.strc, strd: r.strd };
  }
  if (btc >= rows[rows.length - 1].btc) {
    const r = rows[rows.length - 1];
    return { sipIndex: r.sipIndex, sipToken: r.sipToken, mstr: r.mstr, strk: r.strk, strf: r.strf, strc: r.strc, strd: r.strd };
  }
  for (let i = 0; i < rows.length - 1; i++) {
    const a = rows[i], b = rows[i + 1];
    if (btc >= a.btc && btc <= b.btc) {
      const t = (btc - a.btc) / (b.btc - a.btc);
      const lerp = (x: number, y: number) => x + (y - x) * t;
      return {
        sipIndex: lerp(a.sipIndex, b.sipIndex),
        sipToken: lerp(a.sipToken, b.sipToken),
        mstr: lerp(a.mstr, b.mstr),
        strk: lerp(a.strk, b.strk),
        strf: lerp(a.strf, b.strf),
        strc: lerp(a.strc, b.strc),
        strd: lerp(a.strd, b.strd),
      };
    }
  }
  const r = rows[0];
  return { sipIndex: r.sipIndex, sipToken: r.sipToken, mstr: r.mstr, strk: r.strk, strf: r.strf, strc: r.strc, strd: r.strd };
}

/** Daily backtest row (Sep 3, 2025 → May 15, 2026) from the workbook's
 *  Daily_Data tab. CIPX Index is computed with the V1 dollar-weighted
 *  formula (base = 1,000 on May 1, 2026, applied to the full sample). */
export interface SipDailyRow {
  date: string;
  btc: number;
  mstr: number;
  strk: number;
  strf: number;
  strc: number;
  strd: number;
  sipIndex: number;
  sipToken: number;
}

export const SIP_DAILY_HISTORY: SipDailyRow[] = DAILY_HISTORY as SipDailyRow[];

/** Provenance — source spreadsheet metadata for display. */
export const SIP_REGRESSION_SOURCE = {
  file: "SIP_dollar_weighted_final_V1.xlsx",
  rawRange: `${SIP_DAILY_HISTORY[0].date} → ${SIP_DAILY_HISTORY[SIP_DAILY_HISTORY.length - 1].date}`,
  inceptionDate: "2026-05-01",
  baseIndex: 1000,
  notes: "Equal-dollar units across BTC, MSTR, STRK, STRF, STRC, STRD at May 1, 2026. Buy-and-hold, no rebalancing. Diluted mNAV used (not basic). All workbook tabs (Daily_Data, Long_Sample_Regression, Complete_Factor_Regression, BTC_Scenarios) are surfaced in the model and analytics.",
} as const;
