self.onmessage = (event) => {
  console.log('FileSplitter worker received message', event.data);
  const { file, chunkSize } = event.data;

  const chunks = [];
  let offset = 0;
  
  while (offset < file.size) {
    const chunk = file.slice(offset, offset + chunkSize);
    chunks.push(chunk);
    offset += chunkSize;
  }
  self.postMessage({ chunks });
};