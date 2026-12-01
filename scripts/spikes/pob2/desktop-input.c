/* XTest input for the disposable Xwayland display used by the spike only. */
#include <X11/Xlib.h>
#include <X11/keysym.h>
#include <X11/extensions/XTest.h>
#include <ctype.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static int send_text(Display *display, const unsigned char *text)
{
    KeyCode shift = XKeysymToKeycode(display, XK_Shift_L);
    for (; *text; text++) {
        int shifted = isupper(*text) || *text == '_' || *text == '=';
        KeySym sym = *text == '_' ? XK_minus : *text == '=' ? XK_equal : tolower(*text);
        /* '=' is unshifted on the isolated default US keymap. */
        if (*text == '=') shifted = 0;
        KeyCode code = XKeysymToKeycode(display, sym);
        if (!code) return 2;
        if (shifted) XTestFakeKeyEvent(display, shift, True, CurrentTime);
        XTestFakeKeyEvent(display, code, True, CurrentTime);
        XTestFakeKeyEvent(display, code, False, CurrentTime);
        if (shifted) XTestFakeKeyEvent(display, shift, False, CurrentTime);
    }
    return 0;
}

int main(int argc, char **argv)
{
    const char *display_name = getenv("DISPLAY");
    if (!display_name || strcmp(display_name, ":20") != 0) {
        fputs("Expected isolated DISPLAY=:20\n", stderr);
        return 2;
    }

    Display *display = XOpenDisplay(display_name);
    if (!display) {
        fputs("Could not open isolated display\n", stderr);
        return 1;
    }

    int status = 0;
    if (argc == 4 && strcmp(argv[1], "click") == 0) {
        XTestFakeMotionEvent(display, -1, atoi(argv[2]), atoi(argv[3]), CurrentTime);
        XTestFakeButtonEvent(display, 1, True, CurrentTime);
        XTestFakeButtonEvent(display, 1, False, CurrentTime);
    } else if (argc == 3 && strcmp(argv[1], "ctrl") == 0) {
        KeyCode ctrl = XKeysymToKeycode(display, XK_Control_L);
        KeyCode key = XKeysymToKeycode(display, XStringToKeysym(argv[2]));
        if (!key) {
            XCloseDisplay(display);
            return 2;
        }
        XTestFakeKeyEvent(display, ctrl, True, CurrentTime);
        XTestFakeKeyEvent(display, key, True, CurrentTime);
        XTestFakeKeyEvent(display, key, False, CurrentTime);
        XTestFakeKeyEvent(display, ctrl, False, CurrentTime);
    } else if (argc == 3 && strcmp(argv[1], "text") == 0) {
        status = send_text(display, (const unsigned char *)argv[2]);
    } else {
        fputs("Usage: desktop-input click X Y | ctrl KEY | text CODE\n", stderr);
        XCloseDisplay(display);
        return 2;
    }

    XSync(display, False);
    XCloseDisplay(display);
    return status;
}
