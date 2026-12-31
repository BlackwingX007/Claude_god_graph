/* worker.js — ทดสอบย้อนหลังชุดใหญ่ (ทั้งปี) นอกเธรดหลัก หน้าจอจึงไม่ค้าง */
importScripts('engine.js?v=0357685d', 'lab.js?v=0357685d');
onmessage = ({ data: { id, D, sec, step, day } }) => {
  const K = Engine.prepare(sec === step ? D : Engine.resample(D, sec)), Y = day || Engine.resample(D, 86400); K.day = () => Y;      // แท่งวันไว้บอกทิศ 28 วันของแผนตามแรง
  postMessage({ id, done: Engine.study(K, p => postMessage({ id, p })) });
};
