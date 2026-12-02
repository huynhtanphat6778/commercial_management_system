import { useEffect, useRef, useState } from 'react';
import './Product360.css';

interface Product360Props {
  productName: string;
  fallbackImage: string;
  frames?: string[];
  autoRotateSpeed?: number;
}

export default function Product360({
  productName,
  fallbackImage,
  frames = [],
  autoRotateSpeed = 100,
}: Product360Props) {
  const hasFrames = frames.length > 1;
  const [frameIndex, setFrameIndex] = useState(0);
  const [isAutoRotate, setIsAutoRotate] = useState(hasFrames);
  const [isDragging, setIsDragging] = useState(false);
  const [imageError, setImageError] = useState(false);
  const lastX = useRef(0);
  const dragDistance = useRef(0);

  useEffect(() => {
    setFrameIndex(0);
    setIsAutoRotate(hasFrames);
    setImageError(false);
  }, [frames, hasFrames]);

  useEffect(() => {
    if (!hasFrames || !isAutoRotate || isDragging) return;

    const timer = window.setInterval(() => {
      setFrameIndex((current) => (current + 1) % frames.length);
    }, autoRotateSpeed);

    return () => window.clearInterval(timer);
  }, [autoRotateSpeed, frames.length, hasFrames, isAutoRotate, isDragging]);

  useEffect(() => {
    if (!hasFrames) return;

    [0, 1, frames.length - 1].forEach((index) => {
      const image = new Image();
      image.src = frames[index];
    });
  }, [frames, hasFrames]);

  const changeFrame = (amount: number) => {
    setIsAutoRotate(false);
    setFrameIndex((current) => (current + amount + frames.length) % frames.length);
  };

  const activeImage = hasFrames ? frames[frameIndex] : fallbackImage;
  const angle = hasFrames ? Math.round((frameIndex * 360) / frames.length) : 0;

  return (
    <section className="product360" aria-label={`${productName}, trình xem sản phẩm`}>
      <div
        className={`product360-viewer${hasFrames ? ' product360-viewer--interactive' : ''}${isDragging ? ' product360-viewer--dragging' : ''}`}
        onPointerDown={(event) => {
          if (!hasFrames || event.button !== 0) return;
          lastX.current = event.clientX;
          dragDistance.current = 0;
          setIsDragging(true);
          setIsAutoRotate(false);
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!hasFrames || !isDragging) return;
          dragDistance.current += event.clientX - lastX.current;
          lastX.current = event.clientX;

          const steps = Math.trunc(dragDistance.current / 8);
          if (steps !== 0) {
            setFrameIndex((current) => (current - steps + frames.length) % frames.length);
            dragDistance.current -= steps * 8;
          }
        }}
        onPointerUp={() => setIsDragging(false)}
        onPointerCancel={() => setIsDragging(false)}
        onLostPointerCapture={() => setIsDragging(false)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowRight') {
            event.preventDefault();
            changeFrame(1);
          } else if (event.key === 'ArrowLeft') {
            event.preventDefault();
            changeFrame(-1);
          }
        }}
        tabIndex={hasFrames ? 0 : undefined}
        role={hasFrames ? 'group' : undefined}
        aria-label={hasFrames ? `${productName}, góc nhìn ${angle} độ` : undefined}
      >
        {imageError ? (
          <div className="product360-message product360-message--error" role="alert">
            Không thể tải ảnh sản phẩm. Vui lòng kiểm tra đường dẫn ảnh.
          </div>
        ) : (
          <img
            key={activeImage}
            src={activeImage}
            alt={hasFrames ? `${productName} - góc nhìn ${angle} độ` : productName}
            className="product360-image"
            draggable={false}
            onError={() => setImageError(true)}
            onLoad={() => setImageError(false)}
          />
        )}

        {hasFrames ? (
          <div className="product360-hint" aria-hidden="true">Kéo hoặc vuốt ngang để xoay</div>
        ) : (
          <div className="product360-message">
            Chưa có bộ ảnh chụp nhiều góc độ cho sản phẩm này.
          </div>
        )}
      </div>

      {hasFrames && (
        <>
          <div className="product360-controls">
            <button
              type="button"
              onClick={() => setIsAutoRotate((current) => !current)}
              aria-pressed={isAutoRotate}
            >
              {isAutoRotate ? 'Ⅱ Tạm dừng' : '▶ Tự động xoay'}
            </button>
            <button type="button" onClick={() => changeFrame(-1)} aria-label="Xoay sang trái">←</button>
            <button type="button" onClick={() => changeFrame(1)} aria-label="Xoay sang phải">→</button>
          </div>
          <p className="product360-progress" aria-live="polite">
            Góc nhìn: {angle}° · {frameIndex + 1}/{frames.length}
          </p>
        </>
      )}
    </section>
  );
}
