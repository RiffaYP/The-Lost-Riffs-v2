"""
Lossless-structure Binary FBX v7500+ embedded PNG -> resized WebP compressor.

Parses the full node tree, converts embedded PNG textures inside Video/Content
nodes to resized WebP (max 1024px, quality 82), updates .png -> .webp in
Video/Texture filename properties so Three.js FBXLoader decodes them with
MIME type image/webp, and re-serializes with exact recalculated end_offsets.
"""
import io
import os
import re
import struct
import sys
from PIL import Image

PNG_MAGIC = b"\x89PNG\r\n\x1a\n"
MAX_DIM = 1024
WEBP_QUALITY = 82
PNG_EXT_RE = re.compile(rb"\.png\b", re.IGNORECASE)


def parse_fbx_nodes(data: bytes):
    magic = data[:23]
    if not magic.startswith(b"Kaydara FBX Binary  \x00"):
        raise ValueError("Not a valid Binary FBX file")
    version = struct.unpack_from("<I", data, 23)[0]
    wide = version >= 7500
    hdr_fmt = "<QQQB" if wide else "<IIIB"
    hdr_sz = struct.calcsize(hdr_fmt)
    null_sz = 25 if wide else 13
    header = data[:27]

    def read_node(pos: int):
        end_off, num_props, prop_len, name_len = struct.unpack_from(hdr_fmt, data, pos)
        if end_off == 0 and num_props == 0 and prop_len == 0 and name_len == 0:
            return None, pos + null_sz
        p = pos + hdr_sz
        name = data[p : p + name_len]
        p += name_len

        props = []
        for _ in range(num_props):
            tc = chr(data[p])
            p += 1
            if tc in "C":
                raw = data[p : p + 1]
                p += 1
                props.append([tc, raw])
            elif tc in "Y":
                raw = data[p : p + 2]
                p += 2
                props.append([tc, raw])
            elif tc in "IF":
                raw = data[p : p + 4]
                p += 4
                props.append([tc, raw])
            elif tc in "DL":
                raw = data[p : p + 8]
                p += 8
                props.append([tc, raw])
            elif tc in "SR":
                l = struct.unpack_from("<I", data, p)[0]
                p += 4
                raw = data[p : p + l]
                p += l
                props.append([tc, raw])
            elif tc in "fdilbc":
                arr_hdr = data[p : p + 12]
                _, _, comp_len = struct.unpack("<III", arr_hdr)
                p += 12
                raw = data[p : p + comp_len]
                p += comp_len
                props.append([tc, arr_hdr + raw])
            else:
                raise ValueError(f"Unknown FBX property type '{tc}' at {p - 1}")

        children = []
        has_null_sentinel = False
        if p < end_off:
            while p < end_off:
                child, p = read_node(p)
                if child is None:
                    has_null_sentinel = True
                    break
                children.append(child)
        if p != end_off:
            raise ValueError(
                f"Offset mismatch in node {name!r}: expected {end_off}, got {p}"
            )
        return {
            "name": name,
            "props": props,
            "children": children,
            "has_null": has_null_sentinel,
        }, end_off

    top_nodes = []
    pos = 27
    while pos < len(data):
        node, pos = read_node(pos)
        if node is None:
            break
        top_nodes.append(node)

    footer = data[pos:]
    return header, wide, top_nodes, footer


def serialize_fbx(header: bytes, wide: bool, top_nodes: list, footer: bytes) -> bytes:
    hdr_fmt = "<QQQB" if wide else "<IIIB"
    null_bytes = b"\x00" * (25 if wide else 13)
    out = bytearray(header)

    def write_node(node: dict):
        start_pos = len(out)
        # Placeholder header
        out.extend(b"\x00" * struct.calcsize(hdr_fmt))
        name = node["name"]
        out.extend(name)

        props_start = len(out)
        for tc, raw in node["props"]:
            out.append(ord(tc))
            if tc in "SR":
                out.extend(struct.pack("<I", len(raw)))
                out.extend(raw)
            else:
                out.extend(raw)
        prop_len = len(out) - props_start

        for child in node["children"]:
            write_node(child)
        if node["has_null"]:
            out.extend(null_bytes)

        end_off = len(out)
        struct.pack_into(
            hdr_fmt, out, start_pos, end_off, len(node["props"]), prop_len, len(name)
        )

    for n in top_nodes:
        write_node(n)
    out.extend(null_bytes)
    out.extend(footer)
    return bytes(out)


def png_to_webp(png_bytes: bytes):
    im = Image.open(io.BytesIO(png_bytes))
    orig_size = im.size
    if max(im.size) > MAX_DIM:
        scale = MAX_DIM / max(im.size)
        new_size = (max(1, round(im.size[0] * scale)), max(1, round(im.size[1] * scale)))
        im = im.resize(new_size, Image.Resampling.LANCZOS)
    if im.mode not in ("RGB", "RGBA"):
        im = im.convert("RGBA" if "A" in im.mode else "RGB")
    buf = io.BytesIO()
    im.save(buf, format="WEBP", quality=WEBP_QUALITY, method=4)
    return buf.getvalue(), orig_size, im.size


def compress_tree(nodes: list):
    stats = {"images": 0, "orig_bytes": 0, "new_bytes": 0, "renamed": 0}

    def walk(node: dict, parent_name: bytes):
        nm = node["name"]
        # Re-encode embedded PNGs inside Video/Content
        if parent_name == b"Video" and nm == b"Content":
            for prop in node["props"]:
                if prop[0] == "R" and prop[1].startswith(PNG_MAGIC):
                    orig = prop[1]
                    webp, osz, nsz = png_to_webp(orig)
                    prop[1] = webp
                    stats["images"] += 1
                    stats["orig_bytes"] += len(orig)
                    stats["new_bytes"] += len(webp)
                    print(
                        f"  PNG {osz} ({len(orig)/1024/1024:.2f} MB) -> WebP {nsz} ({len(webp)/1024:.1f} KB)"
                    )

        # Update .png -> .webp in Video and Texture filename strings
        if parent_name in (b"Video", b"Texture") and nm in (
            b"Filename",
            b"RelativeFilename",
            b"FileName",
        ):
            for prop in node["props"]:
                if prop[0] == "S" and PNG_EXT_RE.search(prop[1]):
                    prop[1] = PNG_EXT_RE.sub(b".webp", prop[1])
                    stats["renamed"] += 1

        for ch in node["children"]:
            walk(ch, nm)

    for n in nodes:
        walk(n, b"")
    return stats


def compress_file(src_path: str, dst_path: str, quality: int = WEBP_QUALITY):
    print(f"=== {os.path.basename(src_path)} -> {os.path.basename(dst_path)} (q={quality}) ===")
    data = open(src_path, "rb").read()
    header, wide, top_nodes, footer = parse_fbx_nodes(data)
    global WEBP_QUALITY
    prev_q = WEBP_QUALITY
    WEBP_QUALITY = quality
    try:
        stats = compress_tree(top_nodes)
    finally:
        WEBP_QUALITY = prev_q
    out = serialize_fbx(header, wide, top_nodes, footer)
    os.makedirs(os.path.dirname(dst_path), exist_ok=True)
    with open(dst_path, "wb") as f:
        f.write(out)
    print(
        f"  DONE: {len(data)/1024/1024:.2f} MB -> {len(out)/1024/1024:.2f} MB "
        f"({stats['images']} images, {stats['renamed']} filenames updated)"
    )


if __name__ == "__main__":
    pairs = [
        (
            r"D:\the-lost-riffs\public\models\male_character_rigged.fbx",
            r"D:\the-lost-riffs-v2\public\models\male_character_rigged.fbx",
            84,
        ),
        (
            r"D:\the-lost-riffs\public\models\Jason.fbx",
            r"D:\the-lost-riffs-v2\public\models\jason.fbx",
            82,
        ),
        (
            r"D:\the-lost-riffs\public\models\female_character.fbx",
            r"D:\the-lost-riffs-v2\public\models\emma.fbx",
            82,
        ),
    ]
    for s, d, q in pairs:
        compress_file(s, d, q)
