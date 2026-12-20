import { useEffect, useState } from 'react'
import './App.css'

function App() {
  const [message, setMessage] = useState("Connecting...");

  useEffect(() => {
    fetch('http://localhost:5000/api/health')
      .then(res => res.json())
      .then(data => setMessage(data.message))
      .catch(() => setMessage('Server connection failed'))
  }, [])

  return (
    <main className="min-h-screen flex items-center justify-center bg-gray-950 text-white">
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-bold">React + Express</h1>
        <p className="text-green-400">{message}</p>
      </div>
    </main>)
}

export default App
