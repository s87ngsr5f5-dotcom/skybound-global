// 統一 24x24 賽車與開放世界幾何線條矢量圖標庫（1.8px 描邊、圓角端點，零外部依賴）
function svg(body: string, size = 15): string {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:-2px;flex-shrink:0">${body}</svg>`;
}

export const ICONS = {
  tuning: (size = 15) =>
    svg(
      '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
      size
    ),
  radio: (size = 15) =>
    svg(
      '<path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9"/><path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5"/><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5"/><path d="M19.1 4.9C23 8.8 23 15.1 19.1 19"/>',
      size
    ),
  speedTrap: (size = 16) =>
    svg(
      '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
      size
    ),
  drift: (size = 16) =>
    svg(
      '<path d="M4 19c2-6 5-10 10-10 2.5 0 4.5 1.2 6 3"/><path d="M4 14c2.2-4 5-6.5 9.5-6.5"/><polyline points="17 8 20 12 16 13"/>',
      size
    ),
  checkpoint: (size = 15) =>
    svg(
      '<path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/>',
      size
    ),
  guide: (size = 15) =>
    svg('<polygon points="3 11 22 2 13 21 11 13 3 11"/>', size),
  swap: (size = 15) =>
    svg(
      '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
      size
    ),
  nitro: (size = 14) =>
    svg('<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>', size)
};
