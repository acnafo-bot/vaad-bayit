"use client";

import React, { useRef, useState } from "react";
import { Eraser, Upload, Check } from "lucide-react";

interface SignaturePadProps {
  currentUrl: string | null;
  onChange: (dataUrl: string) => void;
}

export function SignaturePad({ currentUrl, onChange }: SignaturePadProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  const getCoords = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    if ("touches" in e) {
      const t = e.touches[0];
      return {
        x: (t.clientX - rect.left) * scaleX,
        y: (t.clientY - rect.top) * scaleY,
      };
    }
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  };

  const start = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = "#1e3a5f";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    setDrawing(true);
  };

  const move = (
    e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>
  ) => {
    if (!drawing) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = getCoords(e);
    ctx.lineTo(x, y);
    ctx.stroke();
    setHasDrawn(true);
  };

  const end = () => {
    setDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  const applyDrawing = () => {
    if (!canvasRef.current) return;
    onChange(canvasRef.current.toDataURL("image/png"));
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onChange(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-3">
      {currentUrl && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center justify-between gap-4">
          <div className="text-xs text-slate-500 font-medium">
            חתימה פעילה להטמעה בקבלות:
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={currentUrl}
            alt="חתימת הוועד"
            className="h-12 max-w-[180px] object-contain"
          />
        </div>
      )}

      <div className="rounded-xl border-2 border-dashed border-slate-200 bg-white p-2">
        <p className="text-[11px] text-slate-400 mb-1 px-1">
          חתמו בעכבר או באצבע במשטח למטה, או העלו תמונת חתימה:
        </p>
        <canvas
          ref={canvasRef}
          width={420}
          height={110}
          onMouseDown={start}
          onMouseMove={move}
          onMouseUp={end}
          onMouseLeave={end}
          onTouchStart={start}
          onTouchMove={move}
          onTouchEnd={end}
          className="w-full h-24 touch-none cursor-crosshair rounded-lg bg-slate-50/70"
        />
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={applyDrawing}
            disabled={!hasDrawn}
            className="btn-primary py-1.5 px-3 text-xs"
          >
            <Check className="h-3.5 w-3.5" />
            שמור חתימה שצוירה
          </button>
          <button
            type="button"
            onClick={clearCanvas}
            className="btn-secondary py-1.5 px-3 text-xs"
          >
            <Eraser className="h-3.5 w-3.5" />
            נקה משטח
          </button>
          <label className="btn-secondary py-1.5 px-3 text-xs cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            העלאת קובץ חתימה
            <input
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>
      </div>
    </div>
  );
}
