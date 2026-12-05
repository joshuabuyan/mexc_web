/**
 * newsCirclePopup.js
 * Cross-device news circle pop-up controller (desktop, tablet, smartphone).
 * Avoids undefined mouse/touch coordinate crashes and adapts to < 768px viewports.
 */

function escapeText(v) {
  return v === null || v === undefined ? "" : String(v);
}

export class NewsCirclePopupController {
  constructor(options = {}) {
    this.greenColor = options.greenColor || "#26a69a";
    this.redColor = options.redColor || "#ef5350";
    this.mutedColor = options.mutedColor || "#787b86";
    this.formatUtc8Full = options.formatUtc8Full || ((ts) => new Date(ts * 1000).toISOString());
    this.onCloseAllPopups = options.onCloseAllPopups || (() => {});
  }

  open(item, nativeEvent = null, triggerEl = null) {
    if (!item || typeof item !== "object") return;
    try {
      this.onCloseAllPopups("news-modal");
    } catch (_) {}

    const modal = document.getElementById("news-modal");
    if (!modal) return;

    const sent = escapeText(item.sentiment || "NEUTRAL").toUpperCase();
    const pill = document.getElementById("news-badge-pill");
    if (pill) {
      pill.textContent = sent;
      pill.style.background =
        sent === "BULLISH"
          ? this.greenColor
          : sent === "BEARISH" || sent === "HIGH IMPACT"
            ? this.redColor
            : this.mutedColor;
    }

    const titleEl = document.getElementById("news-modal-title");
    if (titleEl) {
      titleEl.textContent = escapeText(item.source || "Market News");
    }

    const tsNum = Number(item.timestamp);
    const localPhStr = Number.isFinite(tsNum) && tsNum > 0 ? this.formatUtc8Full(tsNum) : "";
    const rawTimeStr = escapeText(item.time_str || item.timeLabel || "");
    const timeDisplay = localPhStr && rawTimeStr ? `${localPhStr} (${rawTimeStr})` : localPhStr || rawTimeStr;

    const metaEl = document.getElementById("news-meta-text");
    if (metaEl) {
      const srcTxt = escapeText(item.source || "");
      metaEl.textContent = srcTxt && timeDisplay ? `${srcTxt} • ${timeDisplay}` : srcTxt || timeDisplay;
    }

    const headlineEl = document.getElementById("news-headline");
    if (headlineEl) {
      headlineEl.textContent = escapeText(item.title || "");
    }

    const detailsEl = document.getElementById("news-details-text");
    if (detailsEl) {
      detailsEl.textContent = escapeText(item.details || item.summary || "");
    }

    const mediaBox = document.getElementById("news-media-box");
    if (mediaBox) {
      mediaBox.innerHTML = "";
      const imgUrl = escapeText(item.image_url || "");
      if (imgUrl) {
        const img = document.createElement("img");
        img.src = imgUrl;
        img.alt = escapeText(item.title || "News");
        img.onerror = () => {
          mediaBox.textContent = escapeText(item.badge || "NEWS");
        };
        mediaBox.appendChild(img);
      } else {
        mediaBox.textContent = escapeText(item.badge || "NEWS");
      }
    }

    // Safe viewport adaptation for tablet & smartphone (< 768px) vs desktop
    const dialog = modal.querySelector(".modal-card, .modal-dialog, .news-modal-card");
    if (dialog) {
      const isCompact = window.innerWidth < 768;
      if (isCompact) {
        dialog.style.maxWidth = "100%";
        dialog.style.width = "calc(100vw - 16px)";
        dialog.style.maxHeight = "82vh";
        dialog.style.overflowY = "auto";
      } else {
        dialog.style.maxWidth = "";
        dialog.style.width = "";
        dialog.style.maxHeight = "";
        dialog.style.overflowY = "";
      }
    }

    modal.classList.remove("hidden");
  }

  close() {
    const modal = document.getElementById("news-modal");
    if (modal) modal.classList.add("hidden");
  }
}
