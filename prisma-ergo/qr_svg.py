#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Generador minimalista 100 % Python estándar de Códigos QR reales (ISO/IEC 18004) en SVG.
Soporta modo Byte (UTF-8) hasta 134 bytes (Versiones 1 a 6, Nivel ECC-L, bloque único).
Cero dependencias externas para máxima persistencia en el espacio de trabajo.
"""

# Parámetros para Nivel L (bloque único en versiones 1 a 5; versión 6 usa 2 bloques)
# (version, size, total_data_codewords, ec_codewords_per_block, num_blocks, align_centers)
QR_VERSIONS_L = [
    (1, 21, 19, 7, 1, []),
    (2, 25, 34, 10, 1, [6, 18]),
    (3, 29, 55, 15, 1, [6, 22]),
    (4, 33, 80, 20, 1, [6, 26]),
    (5, 37, 108, 26, 1, [6, 30]),
    (6, 41, 136, 18, 2, [6, 34]),
]

# Tablas GF(256) con polinomio primitivo 0x11D
GF_EXP = [0] * 512
GF_LOG = [0] * 256
_x = 1
for _i in range(255):
    GF_EXP[_i] = _x
    GF_LOG[_x] = _i
    _x <<= 1
    if _x & 0x100:
        _x ^= 0x11D
for _i in range(255, 512):
    GF_EXP[_i] = GF_EXP[_i - 255]


def gf_mul(a: int, b: int) -> int:
    if a == 0 or b == 0:
        return 0
    return GF_EXP[GF_LOG[a] + GF_LOG[b]]


def rs_generator_poly(degree: int):
    poly = [1]
    for i in range(degree):
        next_poly = [0] * (len(poly) + 1)
        root = GF_EXP[i]
        for j, coeff in enumerate(poly):
            next_poly[j] ^= coeff
            next_poly[j + 1] ^= gf_mul(coeff, root)
        poly = next_poly
    return poly


def rs_encode(data_bytes, ec_len: int):
    gen = rs_generator_poly(ec_len)
    res = list(data_bytes) + [0] * ec_len
    for i in range(len(data_bytes)):
        coef = res[i]
        if coef != 0:
            for j in range(1, len(gen)):
                res[i + j] ^= gf_mul(gen[j], coef)
    return res[len(data_bytes):]


def select_version(payload_len: int):
    for ver, size, data_cw, ec_cw, blocks, align in QR_VERSIONS_L:
        # Byte mode header: 4 bits mode + 8 bits len (v1..9) = 12 bits -> 2 bytes overhead max
        if payload_len + 2 <= data_cw:
            return ver, size, data_cw, ec_cw, blocks, align
    raise ValueError("Texto demasiado largo para QR compacto (>134 bytes)")


def make_qr_svg(text: str, box_size: int = 6, border: int = 3) -> str:
    raw = text.encode("utf-8")
    ver, size, data_cw, ec_cw, num_blocks, align_pos = select_version(len(raw))

    # Build bit stream: Mode 0100 (Byte), 8-bit count
    bits = [0, 1, 0, 0]
    for i in range(7, -1, -1):
        bits.append((len(raw) >> i) & 1)
    for b in raw:
        for i in range(7, -1, -1):
            bits.append((b >> i) & 1)

    max_bits = data_cw * 8
    bits.extend([0] * min(4, max_bits - len(bits)))
    while len(bits) % 8 != 0:
        bits.append(0)

    codewords = []
    for i in range(0, len(bits), 8):
        val = 0
        for bit in bits[i:i + 8]:
            val = (val << 1) | bit
        codewords.append(val)

    pad_Seq = [0xEC, 0x11]
    idx = 0
    while len(codewords) < data_cw:
        codewords.append(pad_Seq[idx % 2])
        idx += 1

    # Split blocks & compute Reed-Solomon EC
    block_len = data_cw // num_blocks
    data_blocks = [codewords[i * block_len:(i + 1) * block_len] for i in range(num_blocks)]
    ec_blocks = [rs_encode(blk, ec_cw) for blk in data_blocks]

    final_cw = []
    for i in range(block_len):
        for blk in data_blocks:
            final_cw.append(blk[i])
    for i in range(ec_cw):
        for eblk in ec_blocks:
            final_cw.append(eblk[i])

    all_bits = []
    for cw in final_cw:
        for i in range(7, -1, -1):
            all_bits.append((cw >> i) & 1)
    # Remainder bits (7 bits for v2..6)
    if ver >= 2:
        all_bits.extend([0] * 7)

    grid = [[None] * size for _ in range(size)]
    is_func = [[False] * size for _ in range(size)]

    def set_func(r, c, val):
        if 0 <= r < size and 0 <= c < size:
            grid[r][c] = 1 if val else 0
            is_func[r][c] = True

    def place_finder(top, left):
        for dr in range(-1, 8):
            for dc in range(-1, 8):
                r, c = top + dr, left + dc
                if 0 <= r < size and 0 <= c < size:
                    in_outer = 0 <= dr <= 6 and 0 <= dc <= 6 and (dr in (0, 6) or dc in (0, 6))
                    in_inner = 2 <= dr <= 4 and 2 <= dc <= 4
                    set_func(r, c, in_outer or in_inner)

    place_finder(0, 0)
    place_finder(0, size - 7)
    place_finder(size - 7, 0)

    # Alignment patterns
    if align_pos:
        for ar in align_pos:
            for ac in align_pos:
                if (ar == 6 and ac == 6) or (ar == 6 and ac == size - 7) or (ar == size - 7 and ac == 6):
                    continue
                for dr in range(-2, 3):
                    for dc in range(-2, 3):
                        val = max(abs(dr), abs(dc)) != 1
                        set_func(ar + dr, ac + dc, val)

    # Timing patterns
    for i in range(8, size - 8):
        set_func(6, i, i % 2 == 0)
        set_func(i, 6, i % 2 == 0)

    # Dark module & reserved format areas
    set_func(size - 8, 8, True)
    for i in range(9):
        if not is_func[8][i]:
            set_func(8, i, False)
        if not is_func[i][8]:
            set_func(i, 8, False)
    for i in range(8):
        if not is_func[8][size - 1 - i]:
            set_func(8, size - 1 - i, False)
        if not is_func[size - 1 - i][8]:
            set_func(size - 1 - i, 8, False)

    # Zigzag placement
    bit_idx = 0
    upward = True
    col = size - 1
    while col > 0:
        if col == 6:
            col -= 1
        rows = range(size - 1, -1, -1) if upward else range(size)
        for r in rows:
            for dc in (0, -1):
                c = col + dc
                if not is_func[r][c]:
                    b = all_bits[bit_idx] if bit_idx < len(all_bits) else 0
                    bit_idx += 1
                    # Mask 0: (r + c) % 2 == 0
                    if (r + c) % 2 == 0:
                        b ^= 1
                    grid[r][c] = b
        upward = not upward
        col -= 2

    # Format bits for Level L (01) + Mask 0 (000) -> 0x77C4 (15 bits, MSB=bit14 .. LSB=bit0)
    fmt = 0x77C4
    fmt_bits = [(fmt >> i) & 1 for i in range(15)]  # fmt_bits[0] is LSB, fmt_bits[14] is MSB

    # Place format around top-left
    tl_coords = [
        (8, 0), (8, 1), (8, 2), (8, 3), (8, 4), (8, 5), (8, 7), (8, 8),
        (7, 8), (5, 8), (4, 8), (3, 8), (2, 8), (1, 8), (0, 8),
    ]
    for i, (r, c) in enumerate(tl_coords):
        grid[r][c] = fmt_bits[14 - i]

    # Place second copy (bottom-left + top-right)
    for i in range(7):
        grid[size - 1 - i][8] = fmt_bits[14 - i]
    for i in range(7, 15):
        grid[8][size - 15 + i] = fmt_bits[14 - i]

    dim = (size + border * 2) * box_size
    rects = []
    for r in range(size):
        for c in range(size):
            if grid[r][c] == 1:
                x = (c + border) * box_size
                y = (r + border) * box_size
                rects.append(f'<rect x="{x}" y="{y}" width="{box_size}" height="{box_size}"/>')

    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {dim} {dim}" width="{dim}" height="{dim}" shape-rendering="crispEdges">'
        f'<rect width="{dim}" height="{dim}" fill="#ffffff"/>'
        f'<g fill="#0f172a">{"".join(rects)}</g>'
        f'</svg>'
    )
