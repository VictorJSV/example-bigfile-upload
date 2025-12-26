import reactLogo from "./assets/react.svg";
import viteLogo from "/vite.svg";
import "./App.css";
import FileUploader from "./components/FileUploader";
import FullFileUploader from "./components/FullFileUploader";

function App() {
  return (
    <>
      <div>
        <a href="https://vite.dev" target="_blank">
          <img src={viteLogo} className="logo" alt="Vite logo" />
        </a>
        <a href="https://react.dev" target="_blank">
          <img src={reactLogo} className="logo react" alt="React logo" />
        </a>
      </div>
      <div style={{ display: 'flex', gap: '24px' }}>
        <div>
          <h1>Subida con segmentación</h1>
          <FileUploader />
        </div>
        <div>
          <h1>Subida normal</h1>
          <FullFileUploader />
        </div>
      </div>
    </>
  );
}

export default App;
