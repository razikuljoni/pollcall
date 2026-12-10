"use client";

import { useRef, useState } from "react";
import type { OptionResult } from "@/lib/tally";

interface ShareCardProps {
  question: string;
  winnerText: string;
  results: OptionResult[];
  total: number;
}

/**
 * Canvas-generated PNG of the final result: question, winner, top percentages.
 * Drawn locally in the browser — no server, no upload.
 */
export function ShareCard({ question, winnerText, results, total }: ShareCardProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState("");

  function draw() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = 1080;
    const H = 1080;
    canvas.width = W;
    canvas.height = H;

    // Paper background
    ctx.fillStyle = "#FBF6EC";
    ctx.fillRect(0, 0, W, H);
    // Border
    ctx.strokeStyle = "#2B1D12";
    ctx.lineWidth = 6;
    ctx.strokeRect(36, 36, W - 72, H - 72);

    // Wordmark
    ctx.fillStyle = "#2B1D12";
    ctx.font = "800 44px system-ui, sans-serif";
    ctx.fillText("✓ pollcall", 96, 140);

    // Question
    ctx.font = "800 64px system-ui, sans-serif";
    wrapText(ctx, question, 96, 260, W - 192, 78);
    const qLines = Math.ceil(ctx.measureText(question).width / (W - 192));
    const winnerY = 260 + Math.min(qLines, 3) * 78 + 60;

    // Winner label
    ctx.fillStyle = "#C94A24";
    ctx.font = "800 34px system-ui, sans-serif";
    ctx.fillText("THE CREW PICKED", 96, winnerY);

    // Winner
    ctx.fillStyle = "#2B1D12";
    ctx.font = "800 72px system-ui, sans-serif";
    wrapText(ctx, winnerText, 96, winnerY + 90, W - 192, 88);

    // Top results
    const top = results.slice(0, 4);
    let y = winnerY + 90 + Math.min(Math.ceil(ctx.measureText(winnerText).width / (W - 192)), 2) * 88 + 80;
    ctx.font = "700 36px system-ui, sans-serif";
    for (const r of top) {
      ctx.fillStyle = "#2B1D12";
      ctx.fillText(r.text.length > 34 ? `${r.text.slice(0, 34)}…` : r.text, 96, y);
      ctx.fillStyle = "#1F7A6D";
      ctx.textAlign = "right";
      ctx.fillText(`${r.pct}% · ${r.count} ${r.count === 1 ? "vote" : "votes"}`, W - 96, y);
      ctx.textAlign = "left";
      // Bar
      ctx.fillStyle = "#EFE3C8";
      ctx.fillRect(96, y + 18, W - 192, 22);
      ctx.fillStyle = "#1F7A6D";
      ctx.fillRect(96, y + 18, ((W - 192) * r.pct) / 100, 22);
      y += 96;
    }

    ctx.fillStyle = "#6B5B4A";
    ctx.font = "600 30px system-ui, sans-serif";
    ctx.fillText(`${total} ${total === 1 ? "vote" : "votes"} in · made with PollCall`, 96, H - 110);
  }

  function wrapText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, maxWidth: number, lineHeight: number) {
    const words = text.split(" ");
    let line = "";
    let lineY = y;
    for (const word of words) {
      const test = line ? `${line} ${word}` : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, x, lineY);
        line = word;
        lineY += lineHeight;
      } else {
        line = test;
      }
    }
    ctx.fillText(line, x, lineY);
  }

  function download() {
    draw();
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) {
        setStatus("Could not make the image — try again.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "pollcall-result.png";
      a.click();
      URL.revokeObjectURL(url);
      setStatus("Share card downloaded.");
    }, "image/png");
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <canvas ref={canvasRef} width={1080} height={1080} className="hidden" aria-hidden="true" />
      <button
        type="button"
        onClick={download}
        className="rounded-full border-2 border-ink bg-surface px-5 py-2.5 font-bold shadow-[2px_2px_0_var(--ink)] transition-transform hover:-translate-y-0.5"
      >
        Download share card (PNG)
      </button>
      {status && (
        <p role="status" className="text-sm font-semibold text-teal-ink">
          {status}
        </p>
      )}
    </div>
  );
}
