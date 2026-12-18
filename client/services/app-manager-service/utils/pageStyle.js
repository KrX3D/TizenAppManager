"use strict";

// Look shared by the small pages a phone opens (GitHub token, Samsung
// certificate): dark surfaces and the red-orange accent of the app logo.
const LOGO_SVG = '<svg class="logo" aria-hidden="true" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="tam-g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ef4444"/><stop offset="1" stop-color="#f97316"/></linearGradient></defs><rect width="512" height="512" rx="112" fill="url(#tam-g)"/><g fill="#fff"><rect x="112" y="112" width="128" height="128" rx="28"/><rect x="272" y="112" width="128" height="128" rx="28" opacity=".55"/><rect x="112" y="272" width="128" height="128" rx="28" opacity=".55"/></g><path d="M336 270v86m-40-38l40 40 40-40" stroke="#fff" stroke-width="30" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>';

const PAGE_CSS = `
        body { background: #101418; color: #eef2f6; font-family: Inter, "Segoe UI", Roboto, Arial, sans-serif; margin: 0; padding: 24px 16px; }
        .card { max-width: 520px; margin: 0 auto; background: #1b2128; border-radius: 24px; padding: 24px; }
        .logo { width: 44px; height: 44px; display: block; }
        h1 { font-size: 22px; color: #fff; margin: 16px 0 6px; }
        p, li { line-height: 1.5; color: #cfd6dd; }
        .muted { color: #9aa6b2; font-size: 14px; }
        a.button, button { display: block; width: 100%; box-sizing: border-box; text-align: center; padding: 14px; margin: 12px 0; border: none; border-radius: 999px; font-size: 16px; font-weight: 700; cursor: pointer; text-decoration: none; }
        a.button { background: #262e37; color: #eef2f6; }
        button { background: #ef4444; background-image: linear-gradient(135deg, #ef4444, #f97316); color: #fff; }
        button:disabled { opacity: .5; cursor: default; }
        input, textarea { width: 100%; box-sizing: border-box; padding: 14px; border-radius: 14px; border: 1px solid #2e3740; background: #101418; color: #fff; font-size: 16px; }
        input:focus, textarea:focus { outline: none; border-color: #f97316; }
        #status { min-height: 1.5em; font-weight: bold; }
        .ok { color: #86efac; } .err { color: #fca5a5; }
`;

module.exports = { LOGO_SVG, PAGE_CSS };
