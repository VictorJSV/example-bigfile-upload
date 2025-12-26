const DB_NAME = 'uploadChunksDB';
const STORE_NAME = 'chunks';

// Eliminar la base de datos existente si es necesario
const deleteDB = () => {
  return new Promise((resolve, reject) => {
    const deleteRequest = self.indexedDB.deleteDatabase(DB_NAME);

    deleteRequest.onsuccess = () => {
      console.log(`Base de datos ${DB_NAME} eliminada correctamente.`);
      resolve();
    };

    deleteRequest.onerror = (event) => {
      console.error(`Error al eliminar la base de datos ${DB_NAME}:`, event.target.error);
      reject(event.target.error);
    };

    deleteRequest.onblocked = () => {
      console.warn(`La eliminación de la base de datos ${DB_NAME} está bloqueada. Asegúrate de cerrar todas las pestañas abiertas que usen esta base de datos.`);
    };
  });
};

// Cerrar conexiones activas antes de eliminar la base de datos
const closeConnectionsAndDeleteDB = async () => {
  const db = await openDB();
  db.close(); // Cerrar la conexión activa

  return new Promise((resolve, reject) => {
    const deleteRequest = self.indexedDB.deleteDatabase(DB_NAME);

    deleteRequest.onsuccess = () => {
      console.log(`Base de datos ${DB_NAME} eliminada correctamente.`);
      resolve();
    };

    deleteRequest.onerror = (event) => {
      console.error(`Error al eliminar la base de datos ${DB_NAME}:`, event.target.error);
      reject(event.target.error);
    };

    deleteRequest.onblocked = () => {
      console.warn(`La eliminación de la base de datos ${DB_NAME} está bloqueada. Asegúrate de cerrar todas las pestañas abiertas que usen esta base de datos.`);
    };
  });
};

// Asegurarse de que el almacén se crea correctamente
const openDB = async () => {
  try {
    return await new Promise((resolve, reject) => {
      const request = self.indexedDB.open(DB_NAME, 1);

      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          console.log(`Creating object store: ${STORE_NAME}`);
          db.createObjectStore(STORE_NAME, { keyPath: 'index' });
        }
      };

      request.onsuccess = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          console.warn(`Object store ${STORE_NAME} not found. Deleting database...`);
          deleteDB().then(() => {
            reject(new Error(`Object store ${STORE_NAME} not found. Database reset required.`));
          });
          return;
        }
        resolve(db);
      };

      request.onerror = (event) => {
        reject(event.target.error);
      };
    });
  } catch (error) {
    console.error(`Error al abrir la base de datos: ${error.message}`);
    throw error;
  }
};

// Función para obtener todos los registros de la tienda
const getAllChunks = (db) => {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => {
      console.log('Chunks retrieved successfully');
      resolve(request.result);
    };

    request.onerror = () => {
      reject(request.error);
    };
  });
};

// Función para insertar un chunk en el almacén
const putChunk = (db, storeName, data) => {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.put(data);

    request.onsuccess = () => {
      resolve();
    };

    request.onerror = (event) => {
      reject(event.target.error);
    };
  });
};

const deleteChunk = (db, index) => {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    const request = store.delete(index);

    request.onsuccess = () => {
      resolve();
    };

    request.onerror = (event) => {
      reject(event.target.error);
    };
  });
};

self.addEventListener('install', (event) => {
  console.log('Service Worker installed');
});

/**
 * Es el momento ideal para realizar tareas de limpieza o inicialización 
 * relacionadas con la activación del Service Worker.
 */
self.addEventListener('activate', async (event) => {
  console.log('Service Worker activated');
  event.waitUntil(clients.claim());

  const db = await openDB();
  const allChunks = await getAllChunks(db);

  /**
   * Este código se utiliza para reanudar la subida de chunks que quedaron almacenados en IndexedDB debido a 
   * interrupciones anteriores (por ejemplo, si el navegador se cerró o la red falló).
   * Los chunks provienen de IndexedDB.
   */
  for (const { index, chunk } of allChunks) {
    const formData = new FormData();
    formData.append('chunk', chunk);
    formData.append('index', index.toString());
    // TODO: Completar fileName si es necesario

    try {
      await uploadChunkWithRetry(formData, 'http://localhost:4000/upload-chunk');
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      store.delete(index);
    } catch (error) {
      console.error(`Failed to resume chunk ${index}:`, error);
    }
  }
});

/**
 * El Service Worker recibe un mensaje desde el cliente (por ejemplo, 
 * desde una página web o un Web Worker).
 * Los chunks provienen de directamente del cliente.
 */
self.addEventListener('message', async (event) => {
  const { chunk, index, uploadUrl, fileName, total } = event.data;

  if (!chunk || index === undefined || !uploadUrl) {
    console.error('Invalid chunk data received by Service Worker');
    return;
  }

  /**
   * el código se utiliza para manejar nuevos mensajes enviados desde el cliente 
   * (por ejemplo, cuando un chunk se envía desde el frontend al Service Worker).
   */
  const db = await openDB();
  await putChunk(db, STORE_NAME, { index, chunk });

  const formData = new FormData();
  formData.append('chunk', chunk);
  formData.append('index', index.toString());
  formData.append('fileName', fileName);
  formData.append('total', total.toString());

  try {
    await uploadChunkWithRetry(formData, uploadUrl);
    await deleteChunk(db, index);

    // TODO: Revisar el includeUncontrolled si es necesario
    self.clients.matchAll({ includeUncontrolled: true }).then((clients) => {
      clients.forEach((client) => {
        client.postMessage({ progress: 100 / total });
      });
    });

    /* self.registration.showNotification('Upload Progress', {
      body: `Chunk ${index} uploaded successfully`,
      icon: '/path/to/icon.png',
    }); */
  } catch (error) {
    console.error('Error uploading chunk:', error);

    const errorMessage = error.message || 'Unknown error occurred';
    self.clients.matchAll().then((clients) => {
      clients.forEach((client) => {
        client.postMessage({ error: `Error uploading chunk ${index}: ${errorMessage}` });
      });
    });

    /* self.registration.showNotification('Upload Error', {
      body: `Error uploading chunk ${index}: ${errorMessage}`,
      icon: '/path/to/error-icon.png',
    }); */
  }
});

const uploadChunkWithRetry = async (formData, uploadUrl, retries = 5, delay = 1000) => {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await fetch(uploadUrl, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Server responded with status ${response.status}`);
      }

      return; // Exit if successful
    } catch (error) {
      if (attempt === retries) {
        throw error; // Rethrow after max retries
      }

      console.warn(`Retrying chunk upload (attempt ${attempt})...`);
      await new Promise((resolve) => setTimeout(resolve, delay * attempt)); // Exponential backoff
    }
  }
};
