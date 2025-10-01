import React, { useRef, useState, useEffect } from 'react';
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker?url';
import 'pdfjs-dist/web/pdf_viewer.css';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export default function PdfReader() {
    const canvasRef = useRef(null);
    const textLayerRef = useRef(null);
    const viewerRef = useRef(null);

    const [pageNum, setPageNum] = useState(1);
    const [numPages, setNumPages] = useState(null);
    const [scale, setScale] = useState(1.0);
    const [pdfDoc, setPdfDoc] = useState(null);
    const [filter, setFilter] = useState('none');
    const [overlayColor, setOverlayColor] = useState('rgba(0,0,0,0)');
    const [isFullscreen, setIsFullscreen] = useState(false);

    async function loadFile(file) {
        const fileReader = new FileReader();
        fileReader.onload = async function () {
            try {
                const typedArray = new Uint8Array(this.result);
                const pdf = await pdfjsLib.getDocument({ data: typedArray })
                    .promise;
                setPdfDoc(pdf);
                setNumPages(pdf.numPages);
                setPageNum(1);
            } catch (err) {
                console.error('Error loading PDF:', err);
            }
        };
        fileReader.readAsArrayBuffer(file);
    }

    // render page + text layer
    useEffect(() => {
        if (!pdfDoc) return;
        const renderPage = async () => {
            try {
                const page = await pdfDoc.getPage(pageNum);
                const viewport = page.getViewport({ scale });

                // render canvas
                const canvas = canvasRef.current;
                const context = canvas.getContext('2d');
                canvas.height = viewport.height;
                canvas.width = viewport.width;
                await page.render({ canvasContext: context, viewport }).promise;

                // render text layer
                const textContent = await page.getTextContent();
                const textLayerDiv = textLayerRef.current;
                while (textLayerDiv.firstChild) {
                    textLayerDiv.removeChild(textLayerDiv.firstChild);
                }
                pdfjsLib.renderTextLayer({
                    textContent,
                    container: textLayerDiv,
                    viewport,
                    textDivs: [],
                });
            } catch (err) {
                console.error('Error rendering page:', err);
            }
        };
        renderPage();
    }, [pdfDoc, pageNum, scale]);

    function handleFileChange(e) {
        const file = e.target.files && e.target.files[0];
        if (file) loadFile(file);
    }

    function nextPage() {
        if (pageNum < numPages) setPageNum(pageNum + 1);
    }

    function prevPage() {
        if (pageNum > 1) setPageNum(pageNum - 1);
    }

    // fullscreen API
    function toggleFullscreen() {
        if (!isFullscreen) {
            viewerRef.current.requestFullscreen?.();
        } else {
            document.exitFullscreen?.();
        }
    }

    useEffect(() => {
        const onChange = () => setIsFullscreen(!!document.fullscreenElement);
        document.addEventListener('fullscreenchange', onChange);
        return () => document.removeEventListener('fullscreenchange', onChange);
    }, []);

    // swipe gesture (mobile/tablet)
    useEffect(() => {
        const viewer = viewerRef.current;
        if (!viewer) return;

        let startX = 0;
        function handleTouchStart(e) {
            startX = e.touches[0].clientX;
        }
        function handleTouchEnd(e) {
            const endX = e.changedTouches[0].clientX;
            const deltaX = endX - startX;
            if (deltaX > 50) prevPage();
            else if (deltaX < -50) nextPage();
        }
        viewer.addEventListener('touchstart', handleTouchStart);
        viewer.addEventListener('touchend', handleTouchEnd);
        return () => {
            viewer.removeEventListener('touchstart', handleTouchStart);
            viewer.removeEventListener('touchend', handleTouchEnd);
        };
    }, [pageNum, numPages]);

    // click to navigate (desktop)
    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        function handleClick(e) {
            const rect = canvas.getBoundingClientRect();
            const x = e.clientX - rect.left;
            if (x < rect.width / 2) prevPage();
            else nextPage();
        }
        canvas.addEventListener('click', handleClick);
        return () => canvas.removeEventListener('click', handleClick);
    }, [pageNum, numPages]);

    return (
        <div className="reader">
            <div className="toolbar">
                <input
                    type="file"
                    accept="application/pdf"
                    onChange={handleFileChange}
                />

                <div className="paging">
                    <button onClick={prevPage} disabled={pageNum <= 1}>
                        ◀
                    </button>
                    <span style={{ color: '#333', margin: '0 8px' }}>
                        {pageNum} / {numPages || '-'}
                    </span>
                    <button onClick={nextPage} disabled={pageNum >= numPages}>
                        ▶
                    </button>
                </div>

                <div className="zoom">
                    <label>Zoom</label>
                    <input
                        type="range"
                        min="0.5"
                        max="2"
                        step="0.1"
                        value={scale}
                        onChange={(e) => setScale(parseFloat(e.target.value))}
                    />
                </div>

                <div className="filters">
                    <label>Theme</label>
                    <select
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                    >
                        <option value="none">None</option>
                        <option value="invert(100%) brightness(90%)">
                            Dark
                        </option>
                        <option value="brightness(110%)">Light</option>
                        <option value="sepia(60%) brightness(105%)">
                            Yellow
                        </option>
                        <option value="hue-rotate(200deg) brightness(95%)">
                            Blue
                        </option>
                    </select>
                </div>

                <button onClick={toggleFullscreen}>
                    {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                </button>
            </div>

            <div
                className="viewer"
                ref={viewerRef}
                style={{ height: 'auto', overflow: 'auto' }}
            >
                <div
                    className="canvas-wrap"
                    style={{ filter, position: 'relative' }}
                >
                    <canvas
                        ref={canvasRef}
                        style={{ width: '100%', height: 'auto' }}
                    />
                    <div
                        ref={textLayerRef}
                        className="textLayer"
                        style={{ position: 'absolute', inset: 0 }}
                    />
                    <div
                        className="overlay"
                        style={{
                            background: overlayColor,
                            position: 'absolute',
                            inset: 0,
                            pointerEvents: 'none',
                        }}
                    />
                </div>
            </div>
        </div>
    );
}

function hexToRgba(hex, alpha = 1) {
    const h = hex.replace('#', '');
    const bigint = parseInt(h, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return `rgba(${r},${g},${b},${alpha})`;
}
