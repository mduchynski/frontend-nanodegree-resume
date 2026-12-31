// Writes the whole game as one HTML file that opens in any browser. Run with: npm run build:html
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8');
const mp3 = 'audio/hail-to-the-chief.mp3', has = fs.existsSync(path.join(root, mp3));
let html = read('index.html').replace(/<link rel="stylesheet" href="([^"]+)">/g, (m, f) => `<style>\n${read(f)}\n</style>`).replace(/<script src="([^"]+)"><\/script>/g, (m, f) => {
  let js = read(f); if (/<\/script/i.test(js)) throw new Error(`${f} contains a closing script tag`);
  if (f === 'js/ui.js' && has) { if (!js.includes(`'${mp3}'`)) throw new Error('recording path not found'); js = js.replace(`'${mp3}'`, () => `'data:audio/mpeg;base64,${fs.readFileSync(path.join(root, mp3)).toString('base64')}'`); }
  return `<script>\n${js}\n</script>`;
});
if (/(src|href)="(js|css)\//.test(html)) throw new Error('a file was left out');
const out = path.join(root, 'dist', 'Path to the Oval Office.html'); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, html); console.log(out, Math.round(html.length / 1024) + ' KB', has ? 'with recording' : 'without recording');
