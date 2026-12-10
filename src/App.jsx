import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import Layout from './components/Layout'
import { CartProvider } from './context/CartContext'
import BudgetAI from './pages/BudgetAI'
import Squad from './pages/Squad'
import Track from './pages/Track'

export default function App() {
  return (
    <CartProvider>
      <BrowserRouter basename={import.meta.env.BASE_URL}>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<Navigate to="/squad" replace />} />
            <Route path="/squad" element={<Squad />} />
            <Route path="/budget-ai" element={<BudgetAI />} />
            <Route path="/track" element={<Track />} />
            <Route path="*" element={<Navigate to="/squad" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </CartProvider>
  )
}
