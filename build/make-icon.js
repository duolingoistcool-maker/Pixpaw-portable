// Writes build/icon.png (512 x 512) from the cat sprite, without extra packages.
const fs = require('fs'); const path = require('path'); const zlib = require('zlib');
const S = require('../src/ui/sprites.js');

function png(w, h, at) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) raw.set(at(x, y), y * (w * 4 + 1) + 1 + x * 4);
  const chunk = (type, data) => {
    const b = Buffer.alloc(12 + data.length);
    b.writeUInt32BE(data.length, 0); b.write(type, 4, 'latin1'); data.copy(b, 8);
    b.writeUInt32BE(zlib.crc32(b.subarray(4, 8 + data.length)), 8 + data.length);
    return b;
  };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const rgba = (c) => (c ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).concat(255) : [0, 0, 0, 0]);
module.exports = { png, rgba };

if (require.main === module) {
  const px = S.draw('cat', { coat: 0 }); const k = 15; const N = 512;
  const ox = Math.floor((N - S.W * k) / 2); const oy = Math.floor((N - S.H * k) / 2);
  fs.writeFileSync(path.join(__dirname, 'icon.png'), png(N, N, (x, y) => rgba((px[Math.floor((y - oy) / k)] || [])[Math.floor((x - ox) / k)])));
}
