/********************************************************************************
 *                                                                              *
 * This file is part of IfcOpenShell.                                           *
 *                                                                              *
 ********************************************************************************/

#include "OverlayTextRaster.h"

#include <algorithm>
#include <cmath>
#include <cstring>

#ifndef EMSCRIPTEN
#include <QFont>
#include <QFontMetrics>
#include <QImage>
#include <QPainter>
#include <QString>
#endif

#ifdef EMSCRIPTEN
#include <emscripten/emscripten.h>

EM_JS(int, overlay_rasterize_text_js, (const char* text, int font_pt, int dpr), {
  var str = UTF8ToString(text);
  var canvas = document.createElement('canvas');
  var ctx = canvas.getContext('2d');
  if (!ctx) return 0;
  var fontSize = font_pt;
  var ratio = Math.max(1, dpr);
  ctx.font = fontSize + 'pt sans-serif';
  var lines = str.split('\n');
  var maxW = 0;
  var lineH = Math.ceil(fontSize * 1.35);
  for (var i = 0; i < lines.length; ++i) {
    maxW = Math.max(maxW, Math.ceil(ctx.measureText(lines[i]).width));
  }
  var padX = 6;
  var padY = 3;
  var wLogical = maxW + 2 * padX;
  var hLogical = lineH * lines.length + 2 * padY;
  var wPx = Math.max(1, Math.ceil(wLogical * ratio));
  var hPx = Math.max(1, Math.ceil(hLogical * ratio));
  canvas.width = wPx;
  canvas.height = hPx;
  ctx.scale(ratio, ratio);
  ctx.font = fontSize + 'pt sans-serif';
  ctx.fillStyle = 'rgba(20, 20, 20, 0.92)';
  var r = 3;
  ctx.beginPath();
  ctx.moveTo(r, 0);
  ctx.lineTo(wLogical - r, 0);
  ctx.quadraticCurveTo(wLogical, 0, wLogical, r);
  ctx.lineTo(wLogical, hLogical - r);
  ctx.quadraticCurveTo(wLogical, hLogical, wLogical - r, hLogical);
  ctx.lineTo(r, hLogical);
  ctx.quadraticCurveTo(0, hLogical, 0, hLogical - r);
  ctx.lineTo(0, r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'white';
  ctx.textBaseline = 'top';
  for (var j = 0; j < lines.length; ++j) {
    ctx.fillText(lines[j], padX, padY + j * lineH);
  }
  var img = ctx.getImageData(0, 0, wPx, hPx);
  var n = wPx * hPx * 4;
  var heapPtr = Module._malloc(n);
  if (!heapPtr) return 0;
  Module.HEAPU8.set(img.data, heapPtr);
  if (!Module.__overlayTextScratch) Module.__overlayTextScratch = {};
  Module.__overlayTextScratch[heapPtr] = { w: wPx, h: hPx, n: n };
  return heapPtr;
});

EM_JS(int, overlay_rasterize_text_width, (int ptr), {
  var rec = Module.__overlayTextScratch && Module.__overlayTextScratch[ptr];
  return rec ? rec.w : 0;
});

EM_JS(int, overlay_rasterize_text_height, (int ptr), {
  var rec = Module.__overlayTextScratch && Module.__overlayTextScratch[ptr];
  return rec ? rec.h : 0;
});

EM_JS(void, overlay_rasterize_text_release, (int ptr), {
  if (Module.__overlayTextScratch && Module.__overlayTextScratch[ptr]) {
    Module._free(ptr);
    delete Module.__overlayTextScratch[ptr];
  }
});
#endif

namespace {

#ifndef EMSCRIPTEN
OverlayTextRasterResult rasterizeWithQt(const std::string& text,
                                        int font_pt,
                                        int dpr) {
    OverlayTextRasterResult out;
    if (text.empty()) {
        return out;
    }

    const QString qtext = QString::fromStdString(text);
    QFont font;
    font.setPointSize(font_pt);
    font.setStyleHint(QFont::SansSerif);
    QFontMetrics fm(font);
    const QStringList lines = qtext.split('\n');
    int text_w_logical = 0;
    for (const auto& ln : lines) {
        text_w_logical = std::max(text_w_logical, fm.horizontalAdvance(ln));
    }
    const int line_h_logical = fm.height();
    const int text_h_logical = line_h_logical * lines.size();
    const int pad_x_logical  = 6;
    const int pad_y_logical  = 3;
    const int w_logical = text_w_logical + 2 * pad_x_logical;
    const int h_logical = text_h_logical + 2 * pad_y_logical;
    const int w_px = std::max(1, w_logical * dpr);
    const int h_px = std::max(1, h_logical * dpr);

    QImage img(w_px, h_px, QImage::Format_RGBA8888_Premultiplied);
    img.setDevicePixelRatio(dpr);
    img.fill(Qt::transparent);
    {
        QPainter painter(&img);
        painter.setRenderHint(QPainter::Antialiasing, true);
        painter.setRenderHint(QPainter::TextAntialiasing, true);
        painter.setPen(Qt::NoPen);
        painter.setBrush(QColor(20, 20, 20, 235));
        painter.drawRoundedRect(QRect(0, 0, w_logical, h_logical), 3, 3);
        painter.setPen(Qt::white);
        painter.setFont(font);
        painter.drawText(QRect(pad_x_logical, pad_y_logical,
                               text_w_logical, text_h_logical),
                         Qt::AlignLeft | Qt::AlignTop, qtext);
    }

    out.width_px  = w_px;
    out.height_px = h_px;
    out.rgba.resize(size_t(w_px) * size_t(h_px) * 4);
    std::memcpy(out.rgba.data(), img.constBits(), out.rgba.size());
    return out;
}
#endif

#ifdef EMSCRIPTEN
OverlayTextRasterResult rasterizeWithCanvas(const std::string& text,
                                            int font_pt,
                                            int dpr) {
    OverlayTextRasterResult out;
    if (text.empty()) {
        return out;
    }

    const int ptr = overlay_rasterize_text_js(text.c_str(), font_pt, dpr);
    if (ptr == 0) {
        return out;
    }

    const int w_px = overlay_rasterize_text_width(ptr);
    const int h_px = overlay_rasterize_text_height(ptr);
    const int n_bytes = w_px * h_px * 4;
    if (w_px <= 0 || h_px <= 0 || n_bytes <= 0) {
        overlay_rasterize_text_release(ptr);
        return out;
    }

    out.width_px  = w_px;
    out.height_px = h_px;
    out.rgba.resize(size_t(n_bytes));
    std::memcpy(out.rgba.data(),
                reinterpret_cast<const std::uint8_t*>(ptr),
                size_t(n_bytes));
    overlay_rasterize_text_release(ptr);
    return out;
}
#endif

}  // namespace

OverlayTextRasterResult rasterizeOverlayLabelText(const std::string& text,
                                                  int font_pt,
                                                  int dpr) {
#ifdef EMSCRIPTEN
    return rasterizeWithCanvas(text, font_pt, dpr);
#else
    return rasterizeWithQt(text, font_pt, dpr);
#endif
}
