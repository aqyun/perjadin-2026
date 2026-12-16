/* Berkas BBM dicetak tanpa gelar (pratinjau, PDF, dan Excel).
   Data tersimpan tidak diubah. Matikan: hapus <script> "bbm-tanpa-gelar" di index.html. */
(function () {
  // Gelar belakang (", S.Kom.", ", M.T.", ", MT") dan gelar depan (Dr., Drs., Dra., Ir.)
  const DEG = '(?:(?:S|M|A|D)\\.\\s?(?:[A-Z][A-Za-z]{0,3}\\.?)+|Ph\\.D\\.?|(?:MT|MM|MBA|MSi|SE|ST|SH|SKom)\\.?)(?![A-Za-z])';
  const BELAKANG = new RegExp('(?:\\s*,\\s*' + DEG + ')+', 'g');
  const DEPAN = /\b(?:Drs?|Dra|Ir)\.\s+(?=[A-Z])/g;
  const bersih = s => typeof s === 'string' ? s.replace(BELAKANG, '').replace(DEPAN, '') : s;
  window.stripGelarBbm = bersih;

  function pasang() {
    ['renderBbmChecklistHtml', 'renderBbmKuitansiHtml', 'renderBbmRincianHtml'].forEach(n => {
      const asli = window[n];
      if (typeof asli !== 'function' || asli.tanpaGelar) return;
      window[n] = function () { return bersih(asli.apply(this, arguments)); };
      window[n].tanpaGelar = true;
    });
    const xl = window.exportBbmToExcel;
    if (typeof xl === 'function' && !xl.tanpaGelar) {
      window.exportBbmToExcel = function () {
        const tulis = XLSX.writeFile;
        XLSX.writeFile = function (wb) {
          Object.values(wb.Sheets).forEach(ws => Object.keys(ws).forEach(k => {
            const c = ws[k];
            if (k[0] !== '!' && c && typeof c.v === 'string') { c.v = bersih(c.v); delete c.w; delete c.r; delete c.h; }
          }));
          return tulis.apply(this, arguments);
        };
        try { return xl.apply(this, arguments); } finally { XLSX.writeFile = tulis; }
      };
      window.exportBbmToExcel.tanpaGelar = true;
    }
  }

  document.addEventListener('perdinku:modules-ready', pasang);
  if (document.readyState !== 'loading') setTimeout(pasang, 300);
})();
