import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Navigation from './components/Navigation';
import Dashboard from './components/Dashboard';
import RFPCreation from './components/RFPCreation';
import RFPDetail from './components/RFPDetail';
import VendorManagement from './components/VendorManagement';
import ComparisonView from './components/ComparisonView';
import NotFound from './components/NotFound';

// Import API connection test (runs automatically in dev mode)
import './api/test-connection';

function App() {
  return (
    <Router>
      <div className="app">
        <Navigation />
        <main className="main-content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/rfps/new" element={<RFPCreation />} />
            <Route path="/rfps/:id" element={<RFPDetail />} />
            <Route path="/rfps/:id/comparison" element={<ComparisonView />} />
            <Route path="/vendors" element={<VendorManagement />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;
