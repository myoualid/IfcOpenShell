/********************************************************************************
 *                                                                              *
 * This file is part of IfcOpenShell.                                           *
 *                                                                              *
 ********************************************************************************/

#ifndef OVERLAYTEXTRASTER_H
#define OVERLAYTEXTRASTER_H

#include <cstdint>
#include <string>
#include <vector>

// Rasterise overlay label / HUD strings into tightly-packed RGBA8.
// Desktop uses Qt's QPainter; web uses an offscreen Canvas 2D context.
struct OverlayTextRasterResult {
    std::vector<std::uint8_t> rgba;
    int width_px  = 0;
    int height_px = 0;
};

OverlayTextRasterResult rasterizeOverlayLabelText(const std::string& text,
                                                  int font_pt,
                                                  int dpr);

#endif  // OVERLAYTEXTRASTER_H
