// 網站 QR code（白底深色模組，掃描對比最佳）
import { fileURLToPath } from 'node:url';
import QRCode from 'qrcode';
const out = fileURLToPath(new URL('../assets/qr-site.png', import.meta.url));
await QRCode.toFile(out, 'https://potatocancode.github.io/smart-aquaculture-twin/',
  { width: 900, margin: 2, color: { dark: '#081719', light: '#ffffff' }, errorCorrectionLevel: 'M' });
console.log('qr-site.png');
