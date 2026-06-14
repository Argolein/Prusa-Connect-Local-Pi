import { Routes, Route } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Dashboard } from "./pages/Dashboard";
import { PrinterFiles } from "./pages/PrinterFiles";
import { PrintQueue } from "./pages/PrintQueue";
import { PrintHistory } from "./pages/PrintHistory";
import { CameraPage } from "./pages/Camera";
import { Control } from "./pages/Control";
import { Statistics } from "./pages/Statistics";
import { Telemetry } from "./pages/Telemetry";
import { Settings } from "./pages/Settings";
import { BedMesh } from "./pages/BedMesh";

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="files" element={<PrinterFiles />} />
        <Route path="queue" element={<PrintQueue />} />
        <Route path="history" element={<PrintHistory />} />
        <Route path="mesh" element={<BedMesh />} />
        <Route path="camera" element={<CameraPage />} />
        <Route path="control" element={<Control />} />
        <Route path="statistics" element={<Statistics />} />
        <Route path="telemetry" element={<Telemetry />} />
        <Route path="settings" element={<Settings />} />
      </Route>
    </Routes>
  );
}
