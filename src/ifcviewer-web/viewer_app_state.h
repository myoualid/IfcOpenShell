/********************************************************************************
 *                                                                              *
 * This file is part of IfcOpenShell.                                           *
 *                                                                              *
 ********************************************************************************/

#ifndef IFCVIEWER_WEB_VIEWER_APP_STATE_H
#define IFCVIEWER_WEB_VIEWER_APP_STATE_H

class ViewportCore;
class WebViewportHost;
class MeasureToolHost;

struct ViewerAppAccess {
    ViewportCore*     core   = nullptr;
    WebViewportHost*  host   = nullptr;
    MeasureToolHost*  measure = nullptr;
    bool              ready  = false;
    int               viewport_w = 0;
    int               viewport_h = 0;
};

ViewerAppAccess viewerAppAccess();
void viewerRequestFrame(const ViewerAppAccess& app);

#endif
