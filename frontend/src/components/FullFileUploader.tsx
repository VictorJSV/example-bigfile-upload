import React, { useState, useEffect } from 'react';

const FullFileUploader: React.FC = () => {
  const [file, setFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState<'idle' | 'uploading' | 'completed' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [uploadTime, setUploadTime] = useState<number>(0);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;

    if (status === 'uploading') {
      const startTime = Date.now();
      timer = setInterval(() => {
        setUploadTime(Date.now() - startTime);
      }, 1); // Update every millisecond
    } else if (timer) {
      clearInterval(timer);
      timer = null;
    }

    return () => {
      if (timer) {
        clearInterval(timer);
      }
    };
  }, [status]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    if (event.target.files && event.target.files.length > 0) {
      setFile(event.target.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!file) {
      setStatus('error');
      setErrorMessage('Please select a file to upload.');
      return;
    }

    setStatus('uploading');
    setProgress(0);
    setErrorMessage(null);

    const formData = new FormData();
    formData.append('file', file);

    try {
      // Simulate file upload process
      for (let i = 0; i <= 100; i++) {
        await new Promise((resolve) => setTimeout(resolve, 50)); // Simulate network delay
        setProgress(i);
      }

      const response = await fetch('/upload-file', {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        const result = await response.json();
        setStatus('completed');
        setErrorMessage(`File uploaded successfully: ${result.fileName}`);
      } else {
        const error = await response.json();
        setStatus('error');
        setErrorMessage(`Upload failed: ${error.message}`);
      }
    } catch (error: unknown) {
      setStatus('error');
      if (error instanceof Error) {
        setErrorMessage(`An error occurred: ${error.message}`);
      } else {
        setErrorMessage('An unknown error occurred.');
      }
    }
  };

  return (
    <div>
      <h2>Full File Upload</h2>
      <input type="file" onChange={handleFileChange} />
      <br/>
      <button onClick={handleUpload}>Upload File</button>
      <div>
        <p>Status: {status}</p>
        {status === 'uploading' && (
          <div>
            <p>Progress: {progress}%</p>
            <progress value={progress} max="100" style={{ width: '100%' }}></progress>
            <p>Elapsed Time: {uploadTime} ms</p>
          </div>
        )}
        {status === 'completed' && <p style={{ color: 'green' }}>File uploaded successfully in {uploadTime} ms!</p>}
        {status === 'error' && <p style={{ color: 'red' }}>Error: {errorMessage}</p>}
      </div>
    </div>
  );
};

export default FullFileUploader;