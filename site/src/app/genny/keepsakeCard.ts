import { GIFT_CONTENT } from "./message";

/**
 * Wraps text into lines that fit within `maxWidth` on a 2D canvas context.
 */
function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let currentLine = "";

  for (const word of words) {
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width > maxWidth && currentLine) {
      lines.push(currentLine);
      currentLine = word;
    } else {
      currentLine = testLine;
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

/**
 * Renders a 1080x1350 (4:5 social-media-ready) Christmas keepsake card as a PNG Blob.
 */
export async function generateKeepsakeCardBlob(): Promise<Blob> {
  if (typeof document !== "undefined" && "fonts" in document) {
    // Canvas won't trigger web-font downloads on its own, so explicitly
    // load every face/weight the card uses before drawing.
    try {
      await Promise.all([
        document.fonts.load('600 62px "Cormorant Garamond"'),
        document.fonts.load('italic 600 40px "Cormorant Garamond"'),
        document.fonts.load('400 28px "Lora"'),
        document.fonts.load('500 20px "Lora"'),
        document.fonts.load('italic 400 25px "Lora"'),
      ]);
      await document.fonts.ready;
    } catch {
      // Continue with fallback serif if fonts API is unavailable
    }
  }

  const width = 1080;
  const height = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Could not initialize 2D canvas context");
  }

  // 1. Warm winter ivory paper background
  const bgGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.38,
    80,
    width * 0.5,
    height * 0.5,
    width * 0.9
  );
  bgGrad.addColorStop(0, "#ffffff");
  bgGrad.addColorStop(0.55, "#fcf8f1");
  bgGrad.addColorStop(1, "#f2e9db");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle ambient festive glow
  const glow = ctx.createRadialGradient(width * 0.5, 230, 10, width * 0.5, 230, 420);
  glow.addColorStop(0, "rgba(212, 175, 102, 0.12)");
  glow.addColorStop(1, "rgba(212, 175, 102, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // 2. Subtle cotton paper texture speckles
  for (let i = 0; i < 1600; i++) {
    const x = ((i * 7919) % 1009) * (width / 1009);
    const y = ((i * 6271) % 1327) * (height / 1327);
    ctx.fillStyle = i % 2 === 0 ? "rgba(170, 145, 110, 0.045)" : "rgba(255, 255, 255, 0.08)";
    ctx.fillRect(x, y, 2, 2);
  }

  // 3. Double gold-foil letterpress border
  ctx.strokeStyle = "rgba(198, 160, 92, 0.55)";
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, width - 96, height - 96);

  ctx.strokeStyle = "rgba(198, 160, 92, 0.28)";
  ctx.lineWidth = 1.25;
  ctx.strokeRect(62, 62, width - 124, height - 124);

  // 4. Corner gold star flourishes
  const drawStar = (cx: number, cy: number, r: number, color: string) => {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.quadraticCurveTo(cx, cy, cx + r, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy + r);
    ctx.quadraticCurveTo(cx, cy, cx - r, cy);
    ctx.quadraticCurveTo(cx, cy, cx, cy - r);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  const corners: [number, number][] = [
    [82, 82],
    [width - 82, 82],
    [82, height - 82],
    [width - 82, height - 82],
  ];
  for (const [cx, cy] of corners) {
    drawStar(cx, cy, 9, "rgba(198, 160, 92, 0.65)");
  }

  // 5. Top holly & berry ornament
  ctx.save();
  ctx.strokeStyle = "rgba(200, 162, 88, 0.65)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 140, 132);
  ctx.lineTo(width / 2 - 36, 132);
  ctx.moveTo(width / 2 + 36, 132);
  ctx.lineTo(width / 2 + 140, 132);
  ctx.stroke();

  // Leaves
  ctx.fillStyle = "rgba(43, 89, 68, 0.85)";
  ctx.beginPath();
  ctx.ellipse(width / 2 - 18, 132, 16, 7, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(width / 2 + 18, 132, 16, 7, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // Berries
  ctx.fillStyle = "#a81d29";
  ctx.beginPath();
  ctx.arc(width / 2, 128, 5, 0, Math.PI * 2);
  ctx.arc(width / 2 - 5, 136, 4.4, 0, Math.PI * 2);
  ctx.arc(width / 2 + 5, 136, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 6. Header subtitle & Headline
  ctx.textAlign = "center";
  ctx.fillStyle = "#9c7b4b";
  ctx.font = '500 20px "Lora", Georgia, serif';
  ctx.fillText("CHRISTMAS WISH  •  2026", width / 2, 185);

  ctx.fillStyle = "#8f1822";
  ctx.font = '600 62px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(GIFT_CONTENT.greetingHeadline, width / 2, 260);

  // Thin divider
  ctx.strokeStyle = "rgba(200, 162, 88, 0.42)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 90, 295);
  ctx.lineTo(width / 2 + 90, 295);
  ctx.stroke();

  // 7. Letter Body (Left-aligned inside comfortable margins)
  const marginX = 128;
  const contentWidth = width - marginX * 2;
  let cursorY = 372;

  ctx.textAlign = "left";
  ctx.fillStyle = "#8f1822";
  ctx.font = 'italic 600 40px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(GIFT_CONTENT.specialMessage.salutation, marginX, cursorY);
  cursorY += 62;

  ctx.fillStyle = "#3a2c28";
  ctx.font = '400 28px "Lora", Georgia, serif';
  const lineHeight = 46;

  for (const paragraph of GIFT_CONTENT.specialMessage.paragraphs) {
    const lines = wrapText(ctx, paragraph, contentWidth);
    for (const line of lines) {
      ctx.fillText(line, marginX, cursorY);
      cursorY += lineHeight;
    }
    cursorY += 24;
  }

  // 8. Sign-off
  cursorY = Math.max(cursorY + 12, 1080);
  ctx.strokeStyle = "rgba(200, 162, 88, 0.3)";
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(marginX, cursorY - 22);
  ctx.lineTo(width - marginX, cursorY - 22);
  ctx.stroke();

  ctx.textAlign = "right";
  ctx.fillStyle = "#6d5950";
  ctx.font = 'italic 400 25px "Lora", Georgia, serif';
  ctx.fillText(GIFT_CONTENT.specialMessage.signOff, width - marginX, cursorY + 20);

  ctx.fillStyle = "#8f1822";
  ctx.font = '600 44px "Cormorant Garamond", Georgia, serif';
  ctx.fillText(GIFT_CONTENT.specialMessage.signature, width - marginX, cursorY + 72);

  // 9. Bottom wax seal emblem
  const sealX = marginX + 28;
  const sealY = cursorY + 46;
  const sealGrad = ctx.createRadialGradient(sealX - 8, sealY - 8, 4, sealX, sealY, 30);
  sealGrad.addColorStop(0, "#d43b44");
  sealGrad.addColorStop(0.6, "#a31824");
  sealGrad.addColorStop(1, "#730d16");
  ctx.fillStyle = sealGrad;
  ctx.beginPath();
  ctx.arc(sealX, sealY, 30, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(255, 214, 180, 0.38)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(sealX, sealY, 23, 0, Math.PI * 2);
  ctx.stroke();
  drawStar(sealX, sealY, 10, "#f5ddb0");

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Failed to export keepsake card PNG"));
      },
      "image/png",
      1.0
    );
  });
}
