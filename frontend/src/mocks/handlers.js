import { http, HttpResponse } from 'msw';

export const handlers = [
  // Simulate chunk upload
  http.post('http://localhost:3000/upload-chunk', ({ request }) => {
    console.log('--> Chunk upload received in mock server', request);
    return HttpResponse.json({ message: 'Chunk uploaded successfully' });
  }),
];