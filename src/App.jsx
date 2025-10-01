import React from 'react'
import PdfReader from './components/PdfReader'
import './App.css';

function App() {
    return (
        <div className="app">
            <header className="header">
                <h1>PWA PDF Reader</h1>
                <p>
                    Mở file PDF từ thiết bị, áp dụng bộ lọc màu để đọc thoải mái
                </p>
            </header>
            <main>
                <PdfReader />
            </main>
            <footer className="footer">
                © PDF Reader - Progressive Web App
            </footer>
        </div>
    );
}

export default App;
