const DB_NAME = 'forja-local-assets';
const DB_VERSION = 1;
const STORE_NAME = 'models';

interface StoredModel {
  id: string;
  name: string;
  blob: Blob;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Não foi possível abrir o armazenamento local de modelos.'));
  });
}

export async function saveLocalModel(id: string, file: File): Promise<void> {
  const database = await openDatabase();
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, 'readwrite');
    transaction.objectStore(STORE_NAME).put({ id, name: file.name, blob: file } satisfies StoredModel);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error || new Error('Não foi possível salvar o modelo.'));
    transaction.onabort = () => reject(transaction.error || new Error('O salvamento do modelo foi cancelado.'));
  });
  database.close();
}

export async function getLocalModelUrl(id: string): Promise<string | null> {
  const database = await openDatabase();
  const result = await new Promise<StoredModel | undefined>((resolve, reject) => {
    const request = database.transaction(STORE_NAME, 'readonly').objectStore(STORE_NAME).get(id);
    request.onsuccess = () => resolve(request.result as StoredModel | undefined);
    request.onerror = () => reject(request.error || new Error('Não foi possível ler o modelo salvo.'));
  });
  database.close();
  return result?.blob ? URL.createObjectURL(result.blob) : null;
}
