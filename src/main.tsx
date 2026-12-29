import ReactDOM from 'react-dom/client'
import App from './App'
import { initLocale } from './i18n'
import './index.css'

initLocale()

// Render immediately with zero blocking! Optimized PNG thumbs decode asynchronously.
ReactDOM.createRoot(document.getElementById('root')!).render(<App />)
