/* worker.js — ทดสอบย้อนหลังชุดใหญ่ (ทั้งปี) นอกเธรดหลัก หน้าจอจึงไม่ค้าง */
importScripts('engine.js?v=d9bd335c', 'lab.js?v=d9bd335c');
onmessage = ({ data: { id, D, sec, step } }) => {
  const X = sec === step ? D : Engine.resample(D, sec);
  postMessage({ id, done: Engine.study(Engine.prepare(X), p => postMessage({ id, p })) });
};
