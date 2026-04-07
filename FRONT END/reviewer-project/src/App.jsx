
import Homepage from "./Pages/Homepage/Homepage.jsx";
import Dashboard from "./Pages/Dashboard/Dashboard.jsx";
import SharedMaterial from "./Pages/SharedMaterial/SharedMaterial.jsx";
import GoogleAuthCallback from "./Pages/Auth/GoogleAuthCallback.jsx";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
function App() {


  return (
  
  <Router>
    <Routes>
      <Route path="/" element={<Homepage />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/auth/google/callback" element={<GoogleAuthCallback />} />
      <Route path="/shared/:shareToken" element={<SharedMaterial />} />
          
    </Routes>
  </Router>

    
  
  );
}

export default App;
