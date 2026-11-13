/* Illustrative reserve model; no custody or token issuance is implied. */
(function () {
  const FLOAT = 100_000_000;
  function model(constituents, baseLevel, initialCapital, liabilities) {
    if (!(baseLevel > 0) || !Number.isFinite(initialCapital) || initialCapital < 0 || !Number.isFinite(liabilities) || liabilities < 0) return null;
    const included = constituents.filter(c => c.target > 0);
    if (!included.length || included.some(c => !(c.price > 0) || !Number.isFinite(c.units) || c.units < 0)) return null;
    const rows = included.map(c => {
      const units = c.units * initialCapital / baseLevel;
      return { id:c.id, symbol:c.symbol, target:c.target, price:c.price, units, value:units*c.price, unitsPerToken:units/FLOAT };
    });
    const gross = rows.reduce((sum,c)=>sum+c.value,0);
    const initialNav = (initialCapital-liabilities)/FLOAT;
    const nav = (gross-liabilities)/FLOAT;
    return { float:FLOAT, rows, gross, net:gross-liabilities, nav, initialNav, gain:nav-initialNav, gainPercent:initialNav>0?(nav/initialNav-1)*100:null };
  }
  window.CipNav = { FLOAT, model };
})();