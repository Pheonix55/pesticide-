# Overflow Inspector

A Chrome extension for frontend developers to visualize element boundaries and detect overflow culprits — a faithful recreation and improvement of the classic Pesticide / LayoutBoundaries extensions.

## Install (unpacked)

1. Open `chrome://extensions`
2. Enable **Developer mode** (top right toggle)
3. Click **Load unpacked**
4. Select this folder



## Features

| Feature | Original | This version |
|---|---|---|
| Show element borders | ✓ | ✓ |
| Color by element type | ✗ | ✓ (block/inline/flex) |
| Overflow detection | ✗ | ✓ |
| Hover tooltip (tag, id, class, size) | ✗ | ✓ |
| Non-destructive (doesn't clobber inline styles) | ✗ | ✓ |
| Persistent across popup close | ✗ | ✓ |
| Clean teardown | ✗ | ✓ |

## Color legend

- 🔵 **Blue** — block elements (`div`, `section`, `p`, etc.)
- 🟢 **Green** — inline / inline-block elements (`span`, `a`, etc.)
- 🟠 **Orange** — flex / grid containers
- 🔴 **Red** — elements causing overflow (exceeds viewport or parent bounds)

## Why `outline` instead of `border`?

The original used `element.style.outline` which overwrites any existing inline outline (breaking focus rings). This version injects a `<style>` tag with CSS classes — completely non-destructive and easy to fully remove.
