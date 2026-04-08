# Nakamigos Marketplace Widget

Embeddable NFT marketplace widget — drop it on any website.

## Usage

```html
<!-- Add the script -->
<script src="https://nakamigos.gallery/widget/nakamigos-widget.js"></script>

<!-- Add the widget -->
<nakamigos-marketplace
  collection="nakamigos"
  theme="dark"
  max-items="12"
></nakamigos-marketplace>
```

## Attributes

| Attribute | Default | Description |
|-----------|---------|-------------|
| `collection` | `nakamigos` | Collection slug |
| `theme` | `dark` | `dark` or `light` |
| `max-items` | `12` | Max listings to show |
| `show-buy` | `true` | Show buy buttons |

## How it Works

- Widget fetches listings from the Nakamigos Developer API (`/api/v1`)
- Buy buttons connect to user's wallet via WalletConnect
- All transactions route through the native orderbook (0.5% fee)
- Revenue flows to the protocol regardless of which site embeds the widget

## Build

```bash
cd widget
npm run build
# Outputs: dist/nakamigos-widget.js
```
