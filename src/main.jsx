import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import './style.css'

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props)
    this.state = { error: null }
  }
  static getDerivedStateFromError(error) {
    return { error }
  }
  componentDidCatch(error, info) {
    console.error('HUMSFR screen crash:', error, info?.componentStack)
  }
  render() {
    if (this.state.error) {
      return <main style={{minHeight:'100vh',background:'#090817',color:'#fff',padding:'32px 20px',fontFamily:'system-ui',display:'grid',placeItems:'center'}}>
        <section style={{width:'100%',maxWidth:520,background:'#171522',border:'1px solid #6b4db5',borderRadius:18,padding:22}}>
          <div style={{fontSize:30}}>⚠️</div>
          <h1 style={{margin:'10px 0'}}>HUMSFR screen error</h1>
          <p style={{color:'#c9c5d8'}}>Login ke baad screen load nahi ho paayi. Error detail neeche hai—isse exact bug identify karke fix kar sakte hain.</p>
          <pre style={{whiteSpace:'pre-wrap',overflowWrap:'anywhere',background:'#090817',padding:12,borderRadius:10,color:'#ffb8c2',fontSize:12}}>{String(this.state.error?.message || this.state.error)}</pre>
          <button onClick={()=>window.location.reload()} style={{background:'#7856d8',border:0,color:'#fff',borderRadius:10,padding:'12px 18px',fontWeight:700}}>Reload HUMSFR</button>
        </section>
      </main>
    }
    return this.props.children
  }
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
createRoot(document.getElementById('root')).render(
  <React.StrictMode><AppErrorBoundary><App /></AppErrorBoundary></React.StrictMode>
)
