declare module '@src/mocks/browser' {
  import { SetupWorkerApi } from 'msw';

  export const worker: SetupWorkerApi;
}