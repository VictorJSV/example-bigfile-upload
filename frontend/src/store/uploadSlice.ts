import { createSlice } from '@reduxjs/toolkit';

interface UploadState {
  progress: number;
  status: 'idle' | 'uploading' | 'completed' | 'error';
}

const initialState: UploadState = {
  progress: 0,
  status: 'idle',
};

const uploadSlice = createSlice({
  name: 'upload',
  initialState,
  reducers: {
    setProgress(state, action) {
      state.progress = action.payload;
    },
    setStatus(state, action) {
      state.status = action.payload;
    },
  },
});

export const { setProgress, setStatus } = uploadSlice.actions;
export default uploadSlice.reducer;