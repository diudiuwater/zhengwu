// ===== 企业知识库 IndexedDB 数据层 =====
const DB_NAME = 'EnterpriseKnowledgeDB';
const DB_VERSION = 1;
const STORE_NAME = 'documents';

let db = null;

export function openDB() {
  return new Promise((resolve, reject) => {
    if (db) return resolve(db);
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = e => {
      const database = e.target.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        const store = database.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
        store.createIndex('name', 'name', { unique: false });
        store.createIndex('type', 'type', { unique: false });
        store.createIndex('uploadTime', 'uploadTime', { unique: false });
        store.createIndex('category', 'category', { unique: false });
      }
    };
    req.onsuccess = e => { db = e.target.result; resolve(db); };
    req.onerror   = e => reject(e.target.error);
  });
}

export async function saveFile(fileObj) {
  // fileObj: { name, type, size, data (ArrayBuffer), category, uploadTime }
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.add(fileObj);
    req.onsuccess = () => resolve(req.result);
    req.onerror   = () => reject(req.error);
  });
}

export async function getAllFiles() {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror   = () => reject(req.error);
  });
}

export async function getFileById(id) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result);
    req.onerror   = () => reject(req.error);
  });
}

export async function deleteFile(id) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror   = () => reject(req.error);
  });
}

export async function searchFiles(keyword) {
  const all = await getAllFiles();
  if (!keyword) return all;
  const kw = keyword.toLowerCase();
  return all.filter(f =>
    f.name.toLowerCase().includes(kw) ||
    (f.category && f.category.toLowerCase().includes(kw))
  );
}

// 提取文件文本内容（用于知识库检索）
export async function extractTextContent(fileObj) {
  if (fileObj.textContent) return fileObj.textContent;

  if (fileObj.type === 'text/plain' || fileObj.name.endsWith('.txt') || fileObj.name.endsWith('.md')) {
    const decoder = new TextDecoder('utf-8');
    return decoder.decode(fileObj.data);
  }

  // 其他格式返回文件名作为描述
  return `[${fileObj.name}] - ${fileObj.type} 格式文件`;
}

// 获取所有文本内容（用于制度查询 RAG）
export async function getAllTextContent() {
  const files = await getAllFiles();
  const contents = await Promise.all(files.map(async f => {
    const text = await extractTextContent(f);
    return { id: f.id, name: f.name, content: text, uploadTime: f.uploadTime };
  }));
  return contents;
}
