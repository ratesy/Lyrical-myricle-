import { useRef, useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Share2, Copy, Check, Download } from "lucide-react";
import { Logo } from "./Logo";

export function SharePreview({ text }: { text: string }) {
  const [title, setTitle] = useState("Untitled Bars");
  const [author, setAuthor] = useState("");
  const [copied, setCopied] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const lines = text.split("\n");

  const copyText = async () => {
    const block = `${title}${author ? ` — ${author}` : ""}\n\n${text}\n\nWritten in Lyrical Miricals`;
    await navigator.clipboard.writeText(block);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const downloadPng = async () => {
    const node = cardRef.current;
    if (!node) return;
    // Render via SVG foreignObject -> canvas -> png
    const rect = node.getBoundingClientRect();
    const w = Math.ceil(rect.width);
    const h = Math.ceil(rect.height);
    const html = new XMLSerializer().serializeToString(node);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
      <foreignObject width="100%" height="100%">
        <div xmlns="http://www.w3.org/1999/xhtml">${html}</div>
      </foreignObject>
    </svg>`;
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = w * scale;
      canvas.height = h * scale;
      const ctx = canvas.getContext("2d")!;
      ctx.scale(scale, scale);
      ctx.drawImage(img, 0, 0);
      canvas.toBlob((b) => {
        if (!b) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(b);
        a.download = `${title.replace(/\s+/g, "-").toLowerCase()}.png`;
        a.click();
        URL.revokeObjectURL(a.href);
      }, "image/png");
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" disabled={!text.trim()}>
          <Share2 className="h-4 w-4" />
          Share Preview
        </Button>
      </DialogTrigger>
      <DialogContent className="bg-card border-border max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl tracking-wider">SHARE YOUR BARS</DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            className="bg-background"
          />
          <Input
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="Artist (optional)"
            className="bg-background"
          />
        </div>

        <div className="rounded-lg overflow-hidden border border-border">
          <div
            ref={cardRef}
            style={{
              background: "linear-gradient(160deg, #1a1330 0%, #0e0b1a 70%, #2a1a4a 100%)",
              color: "#e8e0ff",
              padding: "32px",
              fontFamily: "'DM Mono', monospace",
            }}
          >
            <div style={{ fontFamily: "'Bebas Neue', sans-serif", letterSpacing: "0.04em", fontSize: 18, marginBottom: 24, color: "#6b5499" }}>
              <span style={{ color: "#e8e0ff" }}>LYRICAL MIRICAL </span>
              <span style={{ color: "#7c4dff" }}>STUDIOS</span>
            </div>

            <div style={{ fontFamily: "'Bebas Neue', sans-serif", fontSize: 36, letterSpacing: "0.02em", lineHeight: 1, marginBottom: 4 }}>
              {title || "Untitled Bars"}
            </div>
            {author && (
              <div style={{ fontSize: 12, color: "#6b5499", marginBottom: 20 }}>by {author}</div>
            )}
            {!author && <div style={{ marginBottom: 20 }} />}

            <div style={{ borderTop: "1px solid #2a1a4a", paddingTop: 20, fontSize: 13, lineHeight: 1.9, whiteSpace: "pre-wrap" }}>
              {lines.map((l, i) => (
                <div key={i} style={{ minHeight: "1em" }}>{l || "\u00A0"}</div>
              ))}
            </div>

            <div style={{ marginTop: 28, fontSize: 10, letterSpacing: "0.2em", color: "#6b5499", textTransform: "uppercase" }}>
              Written in Lyrical Mirical Studios
            </div>
          </div>
        </div>

        <div className="flex gap-2 justify-end">
          <Button variant="outline" size="sm" onClick={copyText}>
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copied ? "Copied" : "Copy text"}
          </Button>
          <Button size="sm" onClick={downloadPng}>
            <Download className="h-4 w-4" />
            Download PNG
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
