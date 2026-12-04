const { chromium } = require('playwright'); const fs = require('fs');
const dir = process.argv[2], names = process.argv.slice(3);
(async () => { const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1800, height: 1600 } });
 const imgs = names.map(n => '<img src="data:image/png;base64,' + fs.readFileSync(dir + '/' + n + '.png').toString('base64') + '" style="width:360px;margin:2px">').join('');
 await p.setContent('<body style="margin:0;background:#333;display:flex;flex-wrap:wrap;width:1830px">' + imgs + '</body>'); await p.screenshot({ path: dir + '/grid.png', fullPage: true }); await b.close(); })();
