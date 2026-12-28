// Dá à versão do sw.js um nome tirado do conteúdo do app. Rode antes de publicar: node app/testes/versao.cjs
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const APP = path.resolve(__dirname, "..");
const SW = path.join(APP, "sw.js");

function versao() {
  const h = crypto.createHash("sha256");
  const anda = pasta => {
    for (const f of fs.readdirSync(pasta, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const p = path.join(pasta, f.name);
      if (f.isDirectory()) { if (f.name !== "testes") anda(p); continue; }
      // sem o nome da versão e sem \r: o git no Windows troca o fim de linha
      const texto = /\.(js|css|html|webmanifest)$/.test(f.name);
      h.update(path.relative(APP, p).replace(/\\/g, "/"));
      h.update(texto ? fs.readFileSync(p, "utf8").replace(/\r/g, "").replace(/raissa-jpg-\w+"/, "") : fs.readFileSync(p));
    }
  };
  anda(APP);
  return "raissa-jpg-" + h.digest("hex").slice(0, 10);
}
const atual = () => fs.readFileSync(SW, "utf8").match(/CAIXA="([^"]+)"/)[1];
module.exports = { versao, atual };

if (require.main === module) {
  fs.writeFileSync(SW, fs.readFileSync(SW, "utf8").replace(/CAIXA="[^"]+"/, `CAIXA="${versao()}"`));
  console.log(atual());
}
