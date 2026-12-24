/* Draws the result as a picture people can post. Ticks and crosses differ in shape as well as colour. */
const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';
export function drawCard(canvas, { headline, marks, date, site }) {
  const g = canvas.getContext("2d"), W = canvas.width = 1200, H = canvas.height = 630, left = 80;
  const write = (text, y, size, weight, colour) => {
    do g.font = `${weight} ${size}px ${FONT}`; while (g.measureText(text).width > W - 2 * left && --size > 20);
    g.fillStyle = colour; g.fillText(text, left, y);
  };
  g.fillStyle = "#08111d"; g.fillRect(0, 0, W, H);
  g.fillStyle = "#66e1c8"; g.fillRect(0, 0, W, 12);
  write(`VeriStamp AI challenge, ${date}`, 110, 34, 600, "#a9bed0");
  write(headline, 225, 78, 800, "#eef6fc");
  marks.forEach((ok, i) => {
    const x = left + 55 + i * 130, y = 345;
    g.beginPath(); g.arc(x, y, 50, 0, 2 * Math.PI); g.fillStyle = ok ? "#66e1c8" : "#3a2a2c"; g.fill();
    g.beginPath(); g.lineWidth = 11; g.lineCap = g.lineJoin = "round"; g.strokeStyle = ok ? "#08111d" : "#ffb4a4";
    for (const [dx, dy, move] of ok ? [[-21, 2, 1], [-6, 18], [22, -16]] : [[-17, -17, 1], [17, 17], [17, -17, 1], [-17, 17]]) g[move ? "moveTo" : "lineTo"](x + dx, y + dy);
    g.stroke();
  });
  write("Can you catch the AI when it's wrong?", 495, 46, 700, "#66e1c8");
  write(site, 560, 32, 500, "#a9bed0");
}
export function saveCard(canvas, name, failed) {
  canvas.toBlob(blob => {
    if (!blob) return failed();
    const url = URL.createObjectURL(blob), a = Object.assign(document.createElement("a"), { href: url, download: name });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, "image/png");
}
