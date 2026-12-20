"""Manually rebuild the PDF font offline with python scripts/build-report-font.py.

Generated with Python 3.11 and fontTools 4.25.0. Neither is a web build dependency.
Keep public/fonts/OFL.txt alongside the original and the renamed subset.
"""
from hashlib import sha256
from io import BytesIO
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont


FONTS = Path(__file__).resolve().parents[1] / "public" / "fonts"
SOURCE = FONTS / "NotoSansCJKsc-VF.ttf"
OUTPUT = FONTS / "LiftCutReport-Regular.ttf"
SOURCE_SHA256 = "990c807e79c25662a5a9ecf7f971baeb2bf2eab9a559e5ecf15cdfdb8561d21f"
WEIGHT = 420


def coverage(source_cmap):
    # All assigned GB 2312 double-byte characters, including 6,763 Han characters.
    points = {
        ord(ch)
        for lead in range(0xA1, 0xF8)
        for trail in range(0xA1, 0xFF)
        for ch in bytes((lead, trail)).decode("gb2312", errors="ignore")
    }
    if len(points) != 7445:
        raise ValueError("Unexpected GB 2312 mapping")
    points.update(range(0x20, 0x7F))
    points.update(range(0xA0, 0x100))
    points.update(map(ord, "腘—–·×～、，。（）−…•→"))
    # Include supported punctuation, mathematical symbols, arrows and fullwidth forms.
    points.update(cp for cp in source_cmap if
                  0x2000 <= cp < 0x2700 or 0x3000 <= cp < 0x3040 or 0xFF01 <= cp <= 0xFFEF)
    return points


def build():
    raw = SOURCE.read_bytes()
    if sha256(raw).hexdigest() != SOURCE_SHA256:
        raise ValueError("Review updated source, attribution and character coverage before rebuilding")
    font = TTFont(BytesIO(raw), recalcTimestamp=False)
    points = coverage(font.getBestCmap())
    # Only horizontal, direct Unicode glyphs are used by jsPDF. Subset before
    # pinning the axis to avoid instantiating thousands of unused outlines.
    options = subset.Options()
    options.drop_tables += ["GDEF", "GPOS", "GSUB", "vhea", "vmtx"]
    options.hinting = False
    options.ignore_missing_unicodes = False
    options.name_IDs = [0, 5, 7, 8, 9, 10, 11, 13, 14]
    options.name_languages = [0x409]
    attribution = {key: font["name"].getDebugName(key) for key in options.name_IDs}
    subsetter = subset.Subsetter(options=options)
    subsetter.populate(unicodes=points)
    subsetter.subset(font)
    instantiateVariableFont(font, {"wght": WEIGHT}, inplace=True)
    if "STAT" in font:
        del font["STAT"]
    font["OS/2"].usWeightClass = WEIGHT
    names = font["name"]
    names.names = [record for record in names.names if record.nameID in attribution]
    for key, value in {
        1: "LiftCut Report", 2: "Regular", 3: "LiftCutReport-Regular-2.004-420",
        4: "LiftCut Report Regular", 6: "LiftCutReport-Regular",
    }.items():
        names.setName(value, key, 3, 1, 0x409)
    buffer = BytesIO()
    font.save(buffer)
    buffer.seek(0)
    result = TTFont(buffer)
    cmap = result["cmap"].getcmap(3, 1)
    if not cmap or cmap.format != 4 or set(cmap.cmap) != points or cmap.cmap != result.getBestCmap():
        raise ValueError("Missing or inconsistent Windows BMP cmap")
    if any(result["name"].getDebugName(key) != value for key, value in attribution.items()):
        raise ValueError("Lost attribution or license metadata")
    if "fvar" in result or "gvar" in result or result["OS/2"].usWeightClass != WEIGHT:
        raise ValueError("Expected a static 420-weight font")
    data = buffer.getvalue()
    OUTPUT.write_bytes(data)
    print(f"{OUTPUT.name}: {len(points)} code points, {len(data)} bytes, SHA-256 {sha256(data).hexdigest()}")


if __name__ == "__main__":
    build()
