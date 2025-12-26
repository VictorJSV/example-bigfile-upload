import React, { useState, useEffect } from 'react';

const FileUploader: React.FC = () => {
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<'idle' | 'uploading' | 'completed' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [uploadTime, setUploadTime] = useState<number>(0);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined = undefined;

    if (status === 'uploading') {
      const startTime = Date.now();
      timer = setInterval(() => {
        setUploadTime(Date.now() - startTime);
      }, 1); // Update every millisecond
    } else {
      clearInterval(timer);
    }

    return () => clearInterval(timer);
  }, [status]);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) return;

    // Validate file type and size
    const maxSize = 90 * 1024 * 1024; // 90MB
    /* const allowedTypes = ['image/jpeg', 'image/png', 'application/pdf', 'video/mp4'];

    if (!allowedTypes.includes(file.type)) {
      alert('Tipo de archivo no permitido.');
      return;
    } */

    if (file.size > maxSize) {
      alert('El archivo excede el tamaño máximo permitido de 10MB.');
      return;
    }

    // Dynamic chunk size based on file size
    const chunkSize = file.size > 50 * 1024 * 1024 ? 10 * 1024 * 1024 : 5 * 1024 * 1024; // 10MB para archivos grandes, 5MB para archivos pequeños

    setStatus('uploading');
    setProgress(0);
    setErrorMessage(null);

    // Use Web Worker for file splitting
    const worker = new Worker(new URL('../workers/fileSplitter.ts', import.meta.url));

    worker.postMessage({ file, chunkSize });

    worker.onmessage = (event) => {
      const { chunks, error } = event.data;
      if (error) {
        setStatus('error');
        setErrorMessage('Error al dividir el archivo.');
        worker.terminate();
        return;
      }

      navigator.serviceWorker.getRegistrations().then(registrations => {
        if ('serviceWorker' in navigator && navigator.serviceWorker) {
          const serviceWorker = registrations.filter(r => r.active?.scriptURL.includes('uploadServiceWorker'))[0].active;
          if (!serviceWorker) {
            return;
          }
          chunks.forEach((chunk: Blob, index: number) => {
            serviceWorker.postMessage({ chunk, index, uploadUrl: '/upload-chunk', fileName: file.name, total: chunks.length });
          });
          let acumm = 0;
          const onMessage = (event: MessageEvent) => {
            const { progress: currentProgress, error } = event.data;
  
            if (currentProgress !== undefined) {
              setProgress(prevProgress => prevProgress + currentProgress);
            }
  
            acumm = acumm + currentProgress;
            if (acumm === 100) {
              setStatus('completed');
              navigator.serviceWorker.removeEventListener('message', onMessage as EventListener);
            }
  
            if (error) {
              setStatus('error');
              setErrorMessage(`Error al subir el chunk: ${error}`);
              navigator.serviceWorker.removeEventListener('message', onMessage as EventListener);
            }
          };
  
          navigator.serviceWorker.addEventListener('message', onMessage as EventListener);
        } else {
          console.error('Service Worker not available');
          setStatus('error');
          setErrorMessage('Service Worker no disponible.');
        }
      });

      worker.terminate();
    };

    worker.onerror = () => {
      setStatus('error');
      setErrorMessage('Error en el Web Worker.');
      worker.terminate();
    }
  };

  return (
    <div>
      <h2>Subir Archivo</h2>
      <input type="file" onChange={handleFileChange} />
      <div>
        <p>Estado: {status}</p>
        {status === 'uploading' && (
          <div>
            <p>Progreso: {progress}%</p>
            <progress value={progress} max="100" style={{ width: '100%' }}></progress>
            <p>Tiempo transcurrido: {uploadTime} ms</p>
          </div>
        )}
        {status === 'completed' && <p style={{ color: 'green' }}>¡Archivo subido con éxito en {uploadTime} ms!</p>}
        {status === 'error' && <p style={{ color: 'red' }}>Error: {errorMessage}</p>}
      </div>
    </div>
  );
};

export default FileUploader;