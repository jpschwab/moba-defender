// Acha o Chrome/Chromium em qualquer sistema, para os testes de sala que abrem o navegador por conta própria.
// Ordem: variável de ambiente CHROME; o Chrome instalado no Windows; o Chromium do Playwright.
const fs = require('fs');
const WINDOWS = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
function chromeExe() {
  if (process.env.CHROME) return process.env.CHROME;
  if (fs.existsSync(WINDOWS)) return WINDOWS;
  return require('playwright').chromium.executablePath();
}
// No Linux (contêiner, GitHub) o Chrome não abre sem --no-sandbox.
const chromeArgs = args => process.platform === 'linux' ? ['--no-sandbox', ...args] : args;
module.exports = { chromeExe, chromeArgs };
