import sharp from 'sharp';
const urls = process.argv.slice(3); const out = process.argv[2];
const tiles = await Promise.all(urls.map(async (u) => sharp(Buffer.from(await (await fetch(u)).arrayBuffer())).resize(360, 300, { fit: 'contain', background: '#888' }).png().toBuffer()));
const cols = 4, rows = Math.ceil(tiles.length / cols);
await sharp({ create: { width: cols * 360, height: rows * 300, channels: 3, background: '#555' } })
  .composite(tiles.map((t, i) => ({ input: t, left: (i % cols) * 360, top: Math.floor(i / cols) * 300 }))).png().toFile(out);
