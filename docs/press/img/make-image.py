# Builds the FGC press-release image. QR matrices were generated with qrcode-generator
# and each was verified by decoding it back with jsQR before being pasted here.
import sys

QR = {
 "fgcommunities.com": "1111111010100100001111111,1000001011100100101000001,1011101011000101101011101,1011101001100101101011101,1011101011101110101011101,1000001001110000101000001,1111111010101010101111111,0000000000100101100000000,1001111111101010110010111,0010100001110011000111110,0011101010001001101001001,1010100000101010000101111,0000011000101001001100001,1111110010000101100010010,1101101000011001001011111,1000010100010000010101101,1011111101001110111110110,0000000011111100100010110,1111111010010000101010001,1000001010100111100010011,1011101010111011111110000,1011101010010011111000011,1011101000110110110011111,1000001000000010000110111,1111111010001000100001001",
 "ir.fgcommunities.com": "11111110011000011110001111111,10000010110011101000101000001,10111010100011010000001011101,10111010111100001101101011101,10111010000100011001101011101,10000010000100010110001000001,11111110101010101010101111111,00000000111010111000100000000,10000010101110001110111001110,00000100101011001111000110110,10011111101001111100100000000,11101001001111000010011111000,00011111011101011000101100001,01111000100100001011101110011,10100110100110000110010001100,00000100100000010001010100101,11101010010100001101000001100,11111001110011100111101010111,11010010000010010001000101001,10011001100011000000111010000,10001010110010110100111110111,00000000101010100111100011000,11111110010010000001101011100,10000010010000111001100010000,10111010011011100111111111000,10111010010001100111010101110,10111010011010111101111111110,10000010010100101110010111101,11111110101001010001000000100",
}

W, H = 1600, 900
BAR = 196                      # bottom border height
TOP = H - BAR                  # navy area height
NAVY_D, NAVY_M = "#0d2748", "#1b4480"
SKY, MIST = "#8fb4ee", "#c9dbf5"
INK, MUTE, RULE = "#12305e", "#5b7characters", "#dbe4f2"
INK, MUTE, RULE = "#12305e", "#5b7399", "#dbe4f2"
ACCENT = "#2f6fd0"
FONT = "Avenir Next, Helvetica Neue, Helvetica, Arial, sans-serif"

def esc(s): return s.replace("&","&amp;").replace("<","&lt;").replace(">","&gt;")

def qr_svg(key, x, y, size):
    rows = QR[key].split(",")
    n = len(rows)
    quiet = 3
    unit = size / (n + 2*quiet)
    out = [f'<rect x="{x:.1f}" y="{y:.1f}" width="{size}" height="{size}" fill="#ffffff"/>']
    # merge horizontal runs into single rects: fewer nodes, no hairline seams between modules
    for r, row in enumerate(rows):
        c = 0
        while c < n:
            if row[c] == "1":
                s = c
                while c < n and row[c] == "1": c += 1
                out.append(
                  f'<rect x="{x+(s+quiet)*unit:.3f}" y="{y+(r+quiet)*unit:.3f}" '
                  f'width="{(c-s)*unit:.3f}" height="{unit:.3f}" fill="#0b1f3d"/>')
            else:
                c += 1
    return "\n".join(out)

def fg_mark(x, y, box, bg, fg):
    """The FG lockup tile: rounded square, 'FG' centred."""
    return (f'<rect x="{x}" y="{y}" width="{box}" height="{box}" rx="{box*0.17:.1f}" fill="{bg}"/>'
            f'<text x="{x+box/2:.1f}" y="{y+box*0.70:.1f}" font-family="{FONT}" '
            f'font-size="{box*0.46:.1f}" font-weight="700" fill="{fg}" text-anchor="middle" '
            f'letter-spacing="0.5">FG</text>')

def houses(y_base):
    """Faint roofline motif - drawn, not a photograph, so there is no image-rights question.
    Sits in the empty gap right of the headline, clear of the stat rail."""
    p = []
    x = 1150
    i = 0
    while x < W + 110:
        w = 118 if i % 3 else 152
        h = 92 if i % 2 else 116
        rf = 30
        p.append(f'<path d="M{x} {y_base} L{x} {y_base-h} L{x+w/2:.0f} {y_base-h-rf} '
                 f'L{x+w} {y_base-h} L{x+w} {y_base} Z"/>')
        x += w + 22
        i += 1
    return f'<g fill="#ffffff" opacity="0.045">{"".join(p)}</g>'

def stat(x, value, l1, l2):
    s = (f'<text x="{x}" y="632" font-family="{FONT}" font-size="58" font-weight="700" '
         f'fill="#ffffff" letter-spacing="-1">{esc(value)}</text>'
         f'<text x="{x}" y="666" font-family="{FONT}" font-size="17.5" font-weight="500" '
         f'fill="{SKY}">{esc(l1)}</text>')
    if l2:
        s += (f'<text x="{x}" y="689" font-family="{FONT}" font-size="17.5" font-weight="500" '
              f'fill="{SKY}">{esc(l2)}</text>')
    return s

def artwork(qr_key, qr_caption):
    cols = [72, 452, 832, 1212]
    stats = [
        ("$35.1M", "Cash and equivalents", "at September 30, 2026"),
        ("$55.3M", "Total stockholders\u2019 equity", "at September 30, 2026"),
        ("$30.0M", "Stock repurchased,", "first nine months of 2026"),
        ("78",     "Homesites acquired in", "North Carolina, October 2026"),
    ]
    g = [f'<rect width="{W}" height="{TOP}" fill="url(#bg)"/>',
         f'<rect width="{W}" height="{TOP}" fill="url(#glow)"/>',
         houses(538)]

    # masthead
    g.append(fg_mark(72, 60, 58, "#ffffff", NAVY_D))
    g.append(f'<text x="148" y="103" font-family="{FONT}" font-size="31" font-weight="600" '
             f'fill="#ffffff" letter-spacing="4.5">COMMUNITIES</text>')
    PILL_W, PILL_H, PILL_TXT = 296, 52, 235.2
    px = W - 72 - PILL_W
    py = 89 - PILL_H / 2                     # centred on the masthead tile (60..118)
    g.append(f'<rect x="{px}" y="{py:.0f}" width="{PILL_W}" height="{PILL_H}" '
             f'rx="{PILL_H/2:.0f}" fill="#ffffff" fill-opacity="0.07" '
             f'stroke="#ffffff" stroke-opacity="0.5" stroke-width="1.5"/>')
    # Measured: text-anchor="middle" already excludes the trailing letter-space here,
    # so the pill centre is the correct anchor and needs no nudge (verified 30.4px each side).
    g.append(f'<text x="{px + PILL_W/2:.1f}" y="95" font-family="{FONT}" font-size="18" '
             f'font-weight="600" fill="#ffffff" text-anchor="middle" '
             f'letter-spacing="2">NASDAQ: FGC · FGCPP</text>')

    # headline block
    g.append(f'<text x="72" y="252" font-family="{FONT}" font-size="22" font-weight="600" '
             f'fill="{SKY}" letter-spacing="5.5">THIRD QUARTER 2026 RESULTS</text>')
    g.append(f'<text x="72" y="352" font-family="{FONT}" font-size="88" font-weight="700" '
             f'fill="#ffffff" letter-spacing="-2.2">FG Communities Holdings</text>')
    g.append(f'<text x="72" y="442" font-family="{FONT}" font-size="88" font-weight="700" '
             f'fill="#ffffff" letter-spacing="-2.2">files Form 10-Q</text>')
    g.append(f'<text x="72" y="498" font-family="{FONT}" font-size="27" font-weight="500" '
             f'fill="{MIST}">For the quarter ended September 30, 2026 · Filed November 6, 2026</text>')

    # stat rail
    g.append(f'<rect x="72" y="556" width="1456" height="1.4" fill="#ffffff" opacity="0.22"/>')
    for i, (v, a, b) in enumerate(stats):
        g.append(stat(cols[i], v, a, b))
        if i:
            g.append(f'<rect x="{cols[i]-34}" y="584" width="1.2" height="112" '
                     f'fill="#ffffff" opacity="0.16"/>')

    # ---- bottom border ----
    g.append(f'<rect x="0" y="{TOP}" width="{W}" height="{BAR}" fill="#ffffff"/>')
    g.append(f'<rect x="0" y="{TOP}" width="{W}" height="5" fill="{ACCENT}"/>')
    g.append(fg_mark(72, TOP + 58, 80, NAVY_D, "#ffffff"))
    g.append(f'<text x="176" y="{TOP+100}" font-family="{FONT}" font-size="31" font-weight="700" '
             f'fill="{INK}" letter-spacing="-0.3">FG Communities Holdings Inc.</text>')
    g.append(f'<text x="176" y="{TOP+136}" font-family="{FONT}" font-size="20.5" font-weight="500" '
             f'fill="{MUTE}" letter-spacing="0.3">Nasdaq: FGC · FGCPP</text>')
    qs = 156
    qx, qy = W - 72 - qs, TOP + 20
    g.append(qr_svg(qr_key, qx, qy, qs))
    g.append(f'<text x="{qx-30}" y="{TOP+92}" font-family="{FONT}" font-size="18" '
             f'font-weight="500" fill="{MUTE}" text-anchor="end">Scan to visit</text>')
    g.append(f'<text x="{qx-30}" y="{TOP+124}" font-family="{FONT}" font-size="25" '
             f'font-weight="700" fill="{INK}" text-anchor="end">{esc(qr_caption)}</text>')
    return "\n".join(g)

DEFS = f'''<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="{NAVY_M}"/><stop offset="0.55" stop-color="#143866"/>
  <stop offset="1" stop-color="{NAVY_D}"/>
</linearGradient>
<radialGradient id="glow" cx="0.14" cy="0.1" r="0.85">
  <stop offset="0" stop-color="#3f7fd8" stop-opacity="0.30"/>
  <stop offset="1" stop-color="#3f7fd8" stop-opacity="0"/>
</radialGradient>
</defs>'''

def write(path, qr_key, caption, square=False):
    body = artwork(qr_key, caption)
    if square:
        off = (W - H) // 2
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{W}" '
               f'viewBox="0 0 {W} {W}">{DEFS}<rect width="{W}" height="{W}" fill="#ffffff"/>'
               f'<g transform="translate(0,{off})">{body}</g></svg>')
    else:
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" '
               f'viewBox="0 0 {W} {H}">{DEFS}{body}</svg>')
    open(path, "w", encoding="utf-8").write(svg)
    print("wrote", path, len(svg), "bytes")

if __name__ == "__main__":
    out = sys.argv[1]
    write(f"{out}/fgc-q3-2026-pr.svg", "fgcommunities.com", "fgcommunities.com")
    write(f"{out}/_sq-main.svg", "fgcommunities.com", "fgcommunities.com", square=True)
    write(f"{out}/fgc-q3-2026-pr-ir.svg", "ir.fgcommunities.com", "ir.fgcommunities.com")
    write(f"{out}/_sq-ir.svg", "ir.fgcommunities.com", "ir.fgcommunities.com", square=True)
