/* list.js — เหรียญกับหุ้นที่เปิดดูได้ แหล่งราคาคือ Binance USD-M Futures ถ้าเข้าไม่ได้ใช้ Binance Spot
 * แต่ละแถว: ชื่อย่อในสัญญา | ชื่อ | ทศนิยม | ไม้ใหญ่ตั้งแต่กี่หน่วย | วันแรกของสัญญา | วันแรกบน Spot (0 = ไม่มี) | คำค้นเพิ่ม · วันนับจาก 1 ม.ค. 1970
 * ไม้ใหญ่ = ขนาดที่เจอราว 120 ครั้งในหนึ่งวัน วัดจากออเดอร์จริงวันที่ 22 ธ.ค. 2026
 * ชื่อที่ขึ้นต้นด้วย 1000 คือราคาต่อ 1,000 เหรียญ แบบเดียวกับสัญญาของ Binance · หุ้นบน Spot เป็นเหรียญแทนหุ้น ชื่อลงท้ายด้วย B
 */
(function () {
'use strict';
const E = window.Engine, DAY = 86400;
const COIN = `ETH|อีเธอเรียม|2|1500|18261|17395|ethereum อีเธอร์ อีเทอเรียม อีธีเรียม
SOL|Solana|2|10000|18519|18485|โซลานา
XRP|XRP|4|300000|18267|17655|ripple ริปเปิล
BNB|BNB|2|300|18302|17476|binance coin
DOGE|Dogecoin|5|3000000|18453|18082|โดจ โดช
ADA|Cardano|4|600000|18292|17638|คาร์ดาโน
TRX|TRON|5|100000|18276|17693|ทรอน
LINK|Chainlink|3|8000|18278|17912|เชนลิงก์
AVAX|Avalanche|3|8000|18528|18527|อวาแลนช์
SUI|Sui|4|120000|19480|19480|ซุย
LTC|Litecoin|2|1000|18270|17513|ไลต์คอยน์
BCH|Bitcoin Cash|2|250|18261|18228|บิตคอยน์แคช
DOT|Polkadot|4|40000|18496|18492|โพลกาดอต
NEAR|NEAR Protocol|3|80000|18550|18549|เนียร์
HYPE|Hyperliquid|3|5000|20238|20720|ไฮเปอร์
ZEC|Zcash|2|1000|18297|17976|ซีแคช
UNI|Uniswap|3|12000|18523|18522|ยูนิสวอป
AAVE|Aave|2|500|18551|18550|อาเว
XLM|Stellar|5|200000|18281|17682|สเตลลาร์
HBAR|Hedera|5|400000|18703|18168|เฮเดรา
TAO|Bittensor|2|300|19824|19824|บิตเทนเซอร์
1000PEPE|Pepe|7|25000000|19482|19482|เปเป้ กบ
1000SHIB|Shiba Inu|6|5000000|18757|18757|ชิบะ`;
// เปิดได้เฉพาะตอนต่อเน็ตถึง Binance (ไม่มีไฟล์ราคาแนบมา)
const COIN2 = `XMR|Monero|2|80|18295|0|โมเนโร
INJ|Injective|3|6000|19221|18556|
WLD|Worldcoin|4|400000|19562|19562|เวิลด์คอยน์
ENA|Ethena|5|600000|19815|19815|
ONDO|Ondo|4|500000|19742|20189|
TRUMP|Official Trump|4|40000|20106|20107|ทรัมป์
FIL|Filecoin|4|80000|18551|18550|ไฟล์คอยน์
ARB|Arbitrum|5|250000|19439|19439|อาร์บิทรัม
ICP|Internet Computer|3|10000|18758|18758|
APT|Aptos|4|40000|19284|19284|แอปทอส
OP|Optimism|5|300000|19144|19144|
ETC|Ethereum Classic|3|2500|18277|17694|อีเธอเรียมคลาสสิก
ATOM|Cosmos|3|25000|18299|18015|คอสมอส
POL|Polygon|5|200000|19979|19979|matic โพลิกอน
SEI|Sei|5|200000|19586|19584|
TIA|Celestia|4|50000|19661|19661|
STX|Stacks|4|30000|19409|18194|
CRV|Curve|4|100000|18506|18489|เคิร์ฟ
LDO|Lido|4|50000|19257|19121|ลิโด
JUP|Jupiter|4|40000|19753|19753|จูปิเตอร์
RENDER|Render|3|10000|19930|19930|เรนเดอร์
FET|Artificial Superintelligence Alliance|5|300000|19374|17955|fetch ai
ALGO|Algorand|5|300000|18429|18069|
VET|VeChain|6|2000000|18306|17737|วีเชน
WIF|dogwifhat|4|60000|19740|19787|หมาใส่หมวก
1000BONK|Bonk|6|5000000|19683|19706|บอนก์
1000FLOKI|Floki|5|200000|19483|19482|โฟลกิ
PENGU|Pudgy Penguins|6|4000000|20074|20074|เพนกวิน
PUMP|Pump.fun|6|12000000|20190|20342|ปั๊ม
WLFI|World Liberty Financial|6|2000000|20323|20332|
ASTER|Aster|4|40000|20350|20367|แอสเตอร์
QNT|Quant|2|150|19285|18837|
PENDLE|Pendle|4|8000|19566|19541|เพนเดิล
CAKE|PancakeSwap|4|4000|19663|18677|แพนเค้ก
ETHFI|ether.fi|4|25000|19800|19800|
ZRO|LayerZero|4|12000|19894|19894|
STRK|Starknet|5|1200000|19773|19773|
RUNE|THORChain|4|8000|18509|18509|ธอร์เชน
PYTH|Pyth Network|5|120000|19683|19755|
DASH|Dash|2|500|18296|17983|แดช`;
const STOCK = `NVDA|NVIDIA|2|4000|20538|20615|เอ็นวิเดีย อินวิเดีย การ์ดจอ
TSLA|Tesla|2|150|20481|20615|เทสลา รถไฟฟ้า
AAPL|Apple|2|150|20549|20663|แอปเปิล แอปเปิ้ล ไอโฟน
MSFT|Microsoft|2|40|20563|20634|ไมโครซอฟท์ ไมโครซอฟต์
GOOGL|Alphabet (Google)|2|400|20538|20641|กูเกิล กูเกิ้ล
AMZN|Amazon|2|100|20493|20663|อเมซอน แอมะซอน
META|Meta (Facebook)|2|60|20538|20634|เมตา เฟซบุ๊ก
AMD|AMD|2|120|20579|20627|เอเอ็มดี
INTC|Intel|2|1500|20486|20627|อินเทล
MU|Micron|2|400|20550|20615|ไมครอน
SNDK|SanDisk|2|4000|20550|20615|แซนดิสก์
AVGO|Broadcom|2|60|20563|20649|บรอดคอม
TSM|TSMC|2|50|20549|20649|ทีเอสเอ็มซี ไต้หวัน
MRVL|Marvell|2|200|20588|20649|มาร์เวล
ORCL|Oracle|2|200|20588|20656|ออราเคิล
PLTR|Palantir|2|150|20493|20634|พาลันเทียร์
NFLX|Netflix|2|100|20613|20670|เน็ตฟลิกซ์
COIN|Coinbase|2|250|20493|20641|คอยน์เบส
MSTR|Strategy (MicroStrategy)|2|2000|20493|20627|ไมโครสตราเทจี
HOOD|Robinhood|2|250|20486|20649|โรบินฮูด
CRCL|Circle|2|1200|20493|20615|เซอร์เคิล usdc
BABA|Alibaba|2|150|20563|20649|อาลีบาบา
SPY|กองทุน S&P 500|2|150|20549|20641|etf เอสแอนด์พี 500 ดัชนี
QQQ|กองทุน Nasdaq 100|2|400|20549|20634|etf แนสแดค ดัชนี`;
const STOCK2 = `ARM|Arm|2|60|20599|20649|อาร์ม
ASML|ASML|2|5|20615|20670|
QCOM|Qualcomm|2|40|20579|20641|ควอลคอมม์
DELL|Dell|2|30|20607|20663|เดลล์
IBM|IBM|2|8|20607|20649|ไอบีเอ็ม
WDC|Western Digital|2|40|20599|20641|เวสเทิร์น
LITE|Lumentum|2|40|20588|20634|
COHR|Coherent|2|80|20599|20670|
CRWV|CoreWeave|2|800|20591|20656|คอร์วีฟ
NBIS|Nebius|2|500|20599|20641|
RKLB|Rocket Lab|2|250|20591|20649|จรวด
IREN|IREN|2|1200|20607|20670|ขุดบิตคอยน์
BMNR|BitMine|2|2500|20615|20670|ขุดบิตคอยน์
SMCI|Super Micro|2|100|20626|20670|ซูเปอร์ไมโคร
APP|AppLovin|2|10|20644|20754|แอปเลิฟวิน
MRNA|Moderna|2|80|20690|20698|โมเดอร์นา วัคซีน
LLY|Eli Lilly|2|5|20605|20733|อีไลลิลลี ยา
CRWD|CrowdStrike|2|25|20612|20698|คราวด์สไตรก์
COST|Costco|2|3|20613|20796|คอสต์โก
RDDT|Reddit|2|20|20671|20712|เรดดิต`;
const L = window.List = {
  xau: { tab: 'ทอง', name: 'ทองคำ', sub: 'ทองคำ / ดอลลาร์สหรัฐ', code: 'XAUUSDT', spot: 'PAXGUSDT', dec: 2, size: 100, unit: 'ออนซ์', min: 150, group: 'gold', cls: 'main', full: true, words: 'gold xau xauusd paxg ทอง ทองคำ',
    first: Date.UTC(2025, 11, 11) / 1000, day0: Date.UTC(2021, 6, 5) / 1000, off: E.off, idle: E.idle },      // day0 = วันแรกที่ขอจาก Spot (ก่อนกลางปี 2021 ราคา PAXG เคยห่างจากทองหลายเปอร์เซ็นต์)
  btc: { tab: 'BTC', name: 'บิตคอยน์', sub: 'บิตคอยน์ / ดอลลาร์สหรัฐ', code: 'BTCUSDT', spot: 'BTCUSDT', dec: 1, size: 1, unit: 'BTC', min: 50, group: 'coin', cls: 'main', full: true, words: 'bitcoin btc บิตคอยน์ บิทคอยน์ บิดคอยน์', first: Date.UTC(2020, 0, 1) / 1000, day0: Date.UTC(2020, 0, 6) / 1000 }
};
/* group = กลุ่มในหน้าเลือก · cls = ใช้ผลสอบชุดไหน · mul = สัญญาหนึ่งหน่วยเท่ากับกี่เหรียญ · full = มีไฟล์ครบทั้งแท่ง 1 นาทีและทั้งปี · web = ไม่มีไฟล์แนบ
 * first day0 = วันแรกที่ขอแท่งวันจาก Futures กับ Spot (ข้ามวันแรกที่ซื้อขายไม่เต็มวัน) · off = วันที่ตลาดหลักหยุด · idle = เวลาที่ตลาดหลักปิด */
const add = (rows, group, web) => rows.split('\n').forEach(r => {
  const [code, name, dec, min, a, b, words] = r.split('|'), tab = code.replace(/^1000/, ''), stock = group === 'stock';
  L[tab.toLowerCase()] = { tab, name, sub: code !== tab ? name + ' ราคาต่อ 1,000 เหรียญ' : !stock ? name + ' / ดอลลาร์สหรัฐ' : /^กองทุน/.test(name) ? name : 'หุ้น ' + name, code: code + 'USDT', spot: +b ? tab + (stock ? 'BUSDT' : 'USDT') : '', mul: code !== tab ? 1000 : 1,
    dec: +dec, size: 1, unit: stock ? 'หุ้น' : code !== tab ? 'สัญญา' : code, min: +min, group, cls: stock ? 'stock' : code === 'ETH' ? 'main' : 'alt', web, words: `${code} ${name} ${words}`.toLowerCase(), first: (+a + 1) * DAY, day0: (+b + 1) * DAY, off: stock ? E.nyse : null, idle: stock ? t => !E.rth(t) : null };
});
add(COIN, 'coin', false); add(COIN2, 'coin', true); add(STOCK, 'stock', false); add(STOCK2, 'stock', true);
for (const k in L) { const x = L[k]; x.key = k; x.tz = 7; x.mul = x.mul || 1; x.say = /^[A-Za-z]/.test(x.name) ? ` ${x.name} ` : x.name; }      // say = ชื่อที่ต่อกลางประโยคไทยได้ (ชื่ออังกฤษเว้นวรรคหน้าหลัง)
})();
