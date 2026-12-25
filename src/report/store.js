// The visitor's own list, in this browser only (IndexedDB). Records and full pictures lie apart, so that the list opens without loading every picture.
let db = null;
const why = (e) => {
  if (e?.name === 'QuotaExceededError' || /quota|full|space/i.test(e?.message || '')) return new Error('The storage of this browser is full. Export the list and delete old reports, or free some space.');
  return new Error('This browser does not let the page store anything (a private window, or storage is switched off).');
};
function open() {
  return (db ||= new Promise((ok, no) => {
    let q; try { q = indexedDB.open('nd47-reports', 1); } catch (e) { no(why(e)); return; }
    q.onupgradeneeded = () => { q.result.createObjectStore('issues', { keyPath: 'id' }); q.result.createObjectStore('photos', { keyPath: 'id' }); };
    q.onsuccess = () => { q.result.onversionchange = () => { q.result.close(); db = null; }; q.result.onclose = () => { db = null; }; ok(q.result); };
    q.onerror = () => no(why(q.error)); q.onblocked = () => no(new Error('Another tab of the game blocks the storage. Close it and try again.'));
  }).catch((e) => { db = null; throw e; }));
}
async function run(mode, work) {
  const d = await open();
  return new Promise((ok, no) => {
    let t, q; try { t = d.transaction(['issues', 'photos'], mode); q = work(t.objectStore('issues'), t.objectStore('photos')); } catch (e) { no(why(e)); return; }
    t.oncomplete = () => ok(q?.result); t.onabort = t.onerror = () => no(why(t.error || q?.error));
  });
}
// photo: ArrayBuffer of a JPEG, or nothing to leave the stored one alone
export const put = (issue, photo) => run('readwrite', (a, b) => { if (photo) b.put({ id: issue.id, jpeg: photo }); return a.put(issue); });
export const remove = (id) => run('readwrite', (a, b) => { b.delete(id); return a.delete(id); });
export const all = async () => (await run('readonly', (a) => a.getAll())).sort((p, q) => (p.created < q.created ? 1 : -1));
export const count = () => run('readonly', (a) => a.count());
export const photo = async (id) => (await run('readonly', (a, b) => b.get(id)))?.jpeg || null;
