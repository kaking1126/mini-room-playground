const headers = { 'User-Agent': 'MiniRoomPlayground/1.0' };
const models = await fetch('https://api.polyhaven.com/assets?t=models', { headers }).then((r) => r.json());
const keys = Object.keys(models).sort();
console.log('Total models on Poly Haven:', keys.length);
const re = /tree|pine|fir|shrub|bush|plant|flower|moss|rock|boulder|barrel|bucket|lamp|lantern|vase|candle|pot|bowl|table|chair|sofa|stool|bench|cabinet|shelf|tv|radio|cassette|gramophone|clock|globe|guitar|fireplace|stove|pit|water|fountain|bamboo|jug|mug|cup/i;
console.log(keys.filter((k) => re.test(k)).join('\n'));
