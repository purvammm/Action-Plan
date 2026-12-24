"""render_batch.py: render one route's Holi-weekend tickets as PDF files.

Runs inside the ticket-pdf-worker image as one index of the Indexed Job
holi-tickets: index 0 renders BLR-PNQ, 1 PNQ-BLR, 2 HYD-BLR and 3 BLR-HYD.
The Job controller sets JOB_COMPLETION_INDEX for each Pod.

Exit codes the Job's podFailurePolicy relies on:
  0   every ticket for this route was written
  42  bad input (an index with no route, or a bad seat count): retrying
      cannot help, so the policy marks the index failed at once
Any other failure (a full disk, a crash) is retried up to backoffLimitPerIndex.

Standard library only. The PDFs are deliberately minimal: one page, one line.
"""
import os
import pathlib
import sys

ROUTES = ["BLR-PNQ", "PNQ-BLR", "HYD-BLR", "BLR-HYD"]
TRAVEL_DATE = "2027-03-14"
BAD_INPUT = 42


def pdf(text: str) -> bytes:
    """A one-page PDF 1.4 file showing `text` in Helvetica, with a correct xref table."""
    safe = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    stream = f"BT /F1 12 Tf 24 100 Td ({safe}) Tj ET".encode("latin-1")
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 200] /Contents 4 0 R"
        b" /Resources << /Font << /F1 5 0 R >> >> >>",
        b"<< /Length %d >>\nstream\n" % len(stream) + stream + b"\nendstream",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = []
    for number, body in enumerate(objects, start=1):
        offsets.append(len(out))
        out += b"%d 0 obj\n" % number + body + b"\nendobj\n"
    xref_at = len(out)
    out += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objects) + 1)
    out += b"".join(b"%010d 00000 n \n" % offset for offset in offsets)
    out += b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objects) + 1, xref_at)
    return bytes(out)


def main() -> int:
    index = int(os.environ.get("JOB_COMPLETION_INDEX", "-1"))
    if not 0 <= index < len(ROUTES):
        print(f"index={index}: no route for this index; check the Job's completions", file=sys.stderr)
        return BAD_INPUT
    try:
        seats = int(os.environ.get("SEATS_PER_ROUTE", "40"))
    except ValueError:
        seats = 0
    if not 1 <= seats <= 1000:
        print(f"index={index}: SEATS_PER_ROUTE must be 1 to 1000", file=sys.stderr)
        return BAD_INPUT

    route = ROUTES[index]
    out_dir = pathlib.Path(os.environ.get("TICKETS_DIR", "/data/tickets")) / route
    out_dir.mkdir(parents=True, exist_ok=True)
    operator = route.split("-")[0]
    for seat in range(1, seats + 1):
        booking = f"SS-{operator}-2027-{index * 1000 + seat:06d}"
        line = f"SeatSaathi {route} {TRAVEL_DATE} seat {seat} booking {booking}"
        (out_dir / f"{booking}.pdf").write_bytes(pdf(line))
    print(f"index={index} route={route} rendered={seats} dir={out_dir}", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
