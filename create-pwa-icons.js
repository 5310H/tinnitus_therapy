const fs = require('fs');
const zlib = require('zlib');

const edges = [[122, 256, 184, 256], [184, 256, 219, 178], [219, 178, 289, 334], [289, 334, 326, 256], [326, 256, 390, 256]];
const aqua = [0, 191, 165];

function crc32(buffer) {
    let crc = 0xffffffff;
    for (const byte of buffer) {
        crc ^= byte;
        for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
    return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
    const name = Buffer.from(type);
    const body = Buffer.concat([name, data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const checksum = Buffer.alloc(4);
    checksum.writeUInt32BE(crc32(body));
    return Buffer.concat([length, body, checksum]);
}

function distanceToSegment(x, y, [x1, y1, x2, y2]) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)));
    return Math.hypot(x - (x1 + t * dx), y - (y1 + t * dy));
}

function createIcon(size) {
    const pixels = Buffer.alloc(size * size * 4);
    const samples = 4;
    for (let py = 0; py < size; py++) {
        for (let px = 0; px < size; px++) {
            const color = [0, 11, 24, 0];
            for (let sy = 0; sy < samples; sy++) {
                for (let sx = 0; sx < samples; sx++) {
                    const x = (px + (sx + 0.5) / samples) * 512 / size;
                    const y = (py + (sy + 0.5) / samples) * 512 / size;
                    const inTile = x >= 0 && x <= 512 && y >= 0 && y <= 512 &&
                        Math.hypot(Math.max(0, Math.abs(x - 256) - 144), Math.max(0, Math.abs(y - 256) - 144)) <= 112;
                    if (!inTile) continue;
                    color[3]++;
                    const radius = Math.hypot(x - 256, y - 256);
                    const ring = Math.abs(radius - 174) < 9 || Math.abs(radius - 132) < 9;
                    const wave = edges.some(edge => distanceToSegment(x, y, edge) < 12);
                    if (ring || wave) {
                        color[0] += aqua[0];
                        color[1] += aqua[1];
                        color[2] += aqua[2];
                    } else {
                        color[0] += 0;
                        color[1] += 11;
                        color[2] += 24;
                    }
                }
            }
            const offset = (py * size + px) * 4;
            const count = samples * samples;
            pixels[offset] = Math.round(color[0] / count);
            pixels[offset + 1] = Math.round(color[1] / count);
            pixels[offset + 2] = Math.round(color[2] / count);
            pixels[offset + 3] = Math.round(color[3] * 255 / count);
        }
    }

    const scanlines = Buffer.alloc(size * (1 + size * 4));
    for (let row = 0; row < size; row++) pixels.copy(scanlines, row * (1 + size * 4) + 1, row * size * 4, (row + 1) * size * 4);
    const header = Buffer.alloc(13);
    header.writeUInt32BE(size, 0);
    header.writeUInt32BE(size, 4);
    header[8] = 8;
    header[9] = 6;
    const png = Buffer.concat([
        Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        chunk('IHDR', header),
        chunk('IDAT', zlib.deflateSync(scanlines)),
        chunk('IEND', Buffer.alloc(0))
    ]);
    fs.writeFileSync(`icon-${size}.png`, png);
}

createIcon(192);
createIcon(512);
