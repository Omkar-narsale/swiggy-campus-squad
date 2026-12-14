import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { CartProvider } from './context/CartContext'
import BudgetBasket from './pages/BudgetBasket'
import Dashboard from './pages/Dashboard'
import DemandExchange from './pages/DemandExchange'
import MegaBatch from './pages/MegaBatch'
import SmartPickup from './pages/SmartPickup'

export default function App() {
  return (
    <CartProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/megabatch" element={<MegaBatch />} />
            <Route path="/budget-basket" element={<BudgetBasket />} />
            <Route path="/demand-exchange" element={<DemandExchange />} />
            <Route path="/pickup" element={<SmartPickup />} />
            {/* Legacy route redirects so existing links keep working */}
            <Route path="/squad" element={<Navigate to="/megabatch" replace />} />
            <Route
              path="/budget-ai"
              element={<Navigate to="/budget-basket" replace />}
            />
            <Route path="/track" element={<Navigate to="/pickup" replace />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </CartProvider>
  )
}
