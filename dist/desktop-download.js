'use strict';
/**
 * SKYBOUND AIR — Top-Right Desktop App Download & PWA Installer (`window.SkyboundDesktopApp`)
 * Provides a top-right corner "下載電腦版" button that triggers native Chrome/Edge PWA install
 * when available AND allows direct 1-click download of Windows (.bat / .url) and macOS (.command)
 * standalone desktop app launchers ready to place on the Desktop.
 */
(function (root) {
  const LIVE_APP_URL = 'https://skybound-air.pages.dev/?quality=high';
  let deferredPrompt = null;

  function resolveTargetUrl() {
    try {
      const loc = root.location;
      if (loc && /^https?:/.test(loc.protocol) && !/^(127\.0\.0\.1|localhost)$/i.test(loc.hostname)) {
        const u = new URL(loc.href);
        if (!u.searchParams.get('quality')) u.searchParams.set('quality', 'high');
        return u.href;
      }
    } catch (_) {}
    return LIVE_APP_URL;
  }

  function buildWindowsBat(appUrl) {
    return [
      '@echo off',
      'chcp 65001 >nul',
      'title Skybound Air 電腦版',
      'set "APP_URL=' + appUrl + '"',
      'set "EDGE=%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"',
      'if not exist "%EDGE%" set "EDGE=%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"',
      'set "CHROME=%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"',
      'if not exist "%CHROME%" set "CHROME=%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe"',
      'if not exist "%CHROME%" set "CHROME=%LocalAppData%\\Google\\Chrome\\Application\\chrome.exe"',
      'if exist "%CHROME%" (',
      '  start "" "%CHROME%" --app="%APP_URL%" --start-maximized',
      '  exit /b 0',
      ')',
      'if exist "%EDGE%" (',
      '  start "" "%EDGE%" --app="%APP_URL%" --start-maximized',
      '  exit /b 0',
      ')',
      'start "" "%APP_URL%"',
      'exit /b 0',
      ''
    ].join('\r\n');
  }

  function buildWindowsUrlShortcut(appUrl) {
    return [
      '[InternetShortcut]',
      'URL=' + appUrl,
      'HotKey=0',
      ''
    ].join('\r\n');
  }

  function buildMacCommand(appUrl) {
    return [
      '#!/bin/bash',
      'APP_URL="' + appUrl + '"',
      'if [ -d "/Applications/Google Chrome.app" ]; then',
      '  open -na "Google Chrome" --args --app="$APP_URL" --start-maximized',
      'elif [ -d "/Applications/Microsoft Edge.app" ]; then',
      '  open -na "Microsoft Edge" --args --app="$APP_URL" --start-maximized',
      'else',
      '  open "$APP_URL"',
      'fi',
      ''
    ].join('\n');
  }

  function triggerTextDownload(filename, content, mime = 'application/octet-stream') {
    if (typeof document === 'undefined') return false;
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      try { document.body.removeChild(a); } catch (_) {}
      try { URL.revokeObjectURL(url); } catch (_) {}
    }, 300);
    return true;
  }

  function downloadWindowsLauncher() {
    return triggerTextDownload('Skybound-Air-電腦版.bat', buildWindowsBat(resolveTargetUrl()), 'application/x-msdos-program');
  }

  function downloadWindowsShortcut() {
    return triggerTextDownload('Skybound-Air-桌面捷徑.url', buildWindowsUrlShortcut(resolveTargetUrl()), 'text/plain;charset=utf-8');
  }

  function downloadMacLauncher() {
    return triggerTextDownload('Skybound-Air-電腦版.command', buildMacCommand(resolveTargetUrl()), 'text/plain;charset=utf-8');
  }

  async function installNativePwa() {
    if (!deferredPrompt) return false;
    try {
      deferredPrompt.prompt();
      const res = await deferredPrompt.userChoice;
      deferredPrompt = null;
      return res?.outcome === 'accepted';
    } catch (_) {
      return false;
    }
  }

  function ensureModal() {
    if (typeof document === 'undefined') return null;
    let el = document.getElementById('skyboundDesktopDownloadModal');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'skyboundDesktopDownloadModal';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', '下載 Skybound Air 電腦版');
    el.style.cssText = 'position:fixed;inset:0;z-index:9800;display:flex;align-items:center;justify-content:center;background:rgba(5,10,18,0.82);backdrop-filter:blur(10px);color:#EDF3FA;font-family:"Noto Sans TC","PingFang TC","Microsoft JhengHei UI",system-ui,sans-serif;';
    el.innerHTML = `
      <div style="width:min(480px,92vw);background:#101B2B;border:1px solid #263549;border-radius:16px;padding:20px;box-shadow:0 24px 60px rgba(0,0,0,0.65);display:flex;flex-direction:column;gap:14px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:16.5px;">下載 Skybound Air 電腦獨立視窗版</strong>
          <button type="button" id="sbDeskCloseBtn" style="min-height:32px;padding:0 10px;border-radius:8px;border:1px solid #263549;background:#080E18;color:#EDF3FA;cursor:pointer;">關閉</button>
        </div>
        <p style="margin:0;font-size:13px;color:#9BACBF;line-height:1.55;">
          將啟動器存到「桌面」並雙擊，即可用獨立無網址列全螢幕視窗＋高畫質模式直接開啟 Skybound Air，不需安裝任何額外軟體。
        </p>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <button type="button" id="sbDeskPwaBtn" hidden style="min-height:42px;padding:0 16px;border-radius:10px;border:1px solid #53D08E;background:rgba(83,208,142,0.18);color:#EDF3FA;font-size:13.5px;font-weight:700;cursor:pointer;">⚡ 直接安裝為電腦桌面應用程式 (Chrome / Edge)</button>
          <button type="button" id="sbDeskWinBatBtn" style="min-height:42px;padding:0 16px;border-radius:10px;border:1px solid #F2B658;background:#F2B658;color:#080E18;font-size:14px;font-weight:700;cursor:pointer;">⬇ 下載 Windows 電腦版啟動器 (.bat · 存到桌面即玩)</button>
          <button type="button" id="sbDeskWinUrlBtn" style="min-height:38px;padding:0 14px;border-radius:10px;border:1px solid #73CCF2;background:rgba(115,204,242,0.14);color:#EDF3FA;font-size:13px;font-weight:600;cursor:pointer;">⬇ 下載 Windows 桌面捷徑 (.url)</button>
          <button type="button" id="sbDeskMacBtn" style="min-height:38px;padding:0 14px;border-radius:10px;border:1px solid #263549;background:#080E18;color:#EDF3FA;font-size:13px;cursor:pointer;">⬇ 下載 macOS 電腦版啟動器 (.command)</button>
        </div>
        <div id="sbDeskHint" style="font-size:12px;color:#73CCF2;min-height:18px;"></div>
      </div>`;
    document.body.appendChild(el);

    el.addEventListener('click', (e) => {
      if (e.target === el || e.target.closest('#sbDeskCloseBtn')) closeModal();
    });
    document.getElementById('sbDeskPwaBtn')?.addEventListener('click', async () => {
      const ok = await installNativePwa();
      const h = document.getElementById('sbDeskHint');
      if (h) h.textContent = ok ? '已觸發系統安裝，請查看桌面或開始選單。' : '已取消系統安裝，也可下載下方 .bat 直接放桌面。';
    });
    document.getElementById('sbDeskWinBatBtn')?.addEventListener('click', () => {
      downloadWindowsLauncher();
      const h = document.getElementById('sbDeskHint');
      if (h) h.textContent = '已開始下載 Skybound-Air-電腦版.bat，移動到桌面雙擊即可啟動！';
    });
    document.getElementById('sbDeskWinUrlBtn')?.addEventListener('click', () => {
      downloadWindowsShortcut();
      const h = document.getElementById('sbDeskHint');
      if (h) h.textContent = '已開始下載 Skybound-Air-桌面捷徑.url，存至桌面即可一鍵開啟。';
    });
    document.getElementById('sbDeskMacBtn')?.addEventListener('click', () => {
      downloadMacLauncher();
      const h = document.getElementById('sbDeskHint');
      if (h) h.textContent = '已開始下載 Skybound-Air-電腦版.command。';
    });
    return el;
  }

  function openModal() {
    const el = ensureModal();
    if (!el) return false;
    const pwaBtn = document.getElementById('sbDeskPwaBtn');
    if (pwaBtn) pwaBtn.hidden = !deferredPrompt;
    el.hidden = false;
    return true;
  }

  function closeModal() {
    const el = document.getElementById('skyboundDesktopDownloadModal');
    if (el) el.hidden = true;
  }

  function mountHeaderButton() {
    if (typeof document === 'undefined') return;
    const hdr = document.querySelector('body > header');
    if (hdr && !document.getElementById('headerDownloadDesktopBtn')) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.id = 'headerDownloadDesktopBtn';
      btn.title = '下載 Skybound Air 電腦桌面版啟動器';
      btn.textContent = '⬇ 下載電腦版';
      btn.style.cssText = 'margin-left:auto;min-height:32px;padding:0 12px;border-radius:8px;border:1px solid #73CCF2;background:rgba(115,204,242,0.16);color:#EDF3FA;font-size:12.5px;font-weight:700;cursor:pointer;white-space:nowrap;flex:none;';
      btn.addEventListener('click', openModal);
      // Place cleanly at top-right of header (before device/version badge or at end)
      hdr.appendChild(btn);
    }
  }

  if (typeof root.addEventListener === 'function') {
    root.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      const pwaBtn = document.getElementById('sbDeskPwaBtn');
      if (pwaBtn) pwaBtn.hidden = false;
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mountHeaderButton);
    } else {
      mountHeaderButton();
    }
  }

  const api = {
    openModal,
    closeModal,
    downloadWindowsLauncher,
    downloadWindowsShortcut,
    downloadMacLauncher,
    installNativePwa,
    mountHeaderButton,
    buildWindowsBat,
    LIVE_APP_URL
  };

  root.SkyboundDesktopApp = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
