const headers = { 'User-Agent': 'MiniRoomPlayground/1.0' };
const [models, hdris, textures] = await Promise.all([
  fetch('https://api.polyhaven.com/assets?t=models', { headers }).then((r) => r.json()),
  fetch('https://api.polyhaven.com/assets?t=hdris', { headers }).then((r) => r.json()),
  fetch('https://api.polyhaven.com/assets?t=textures', { headers }).then((r) => r.json()),
]);

const mRe = /chair|table|lamp|lantern|vase|tea|pot|plant|tree|fern|rock|boulder|stone|clock|book|sofa|couch|candle|bowl|cup|shelf|stool|rug|fireplace|stove|guitar|gramophone|globe|brazier|kettle|cabinet|sideboard/i;
console.log('MODELS MATCH:');
console.log(Object.keys(models).filter((k) => mRe.test(k)).sort().join('\n'));

const hRe = /morning|sunset|evening|night|courtyard|garden|living|room|parlor|sunroom|clear/i;
console.log('\nHDRIS MATCH:');
console.log(Object.keys(hdris).filter((k) => hRe.test(k)).sort().slice(0, 40).join('\n'));

const tRe = /wood_floor|plaster|stucco|brick|stone_wall|tatami|cobble|flagstone|slate|marble|granite|parquet/i;
console.log('\nTEXTURES MATCH:');
console.log(Object.keys(textures).filter((k) => tRe.test(k)).sort().slice(0, 40).join('\n'));
