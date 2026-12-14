import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from app.services.resume_pipeline import ResumeProcessingError, process_resume_bytes


if __name__ == "__main__":
    try:
        pdf_bytes = Path(sys.argv[1]).read_bytes()
        text, structured = process_resume_bytes(pdf_bytes)
        print(json.dumps({"extracted_text": text, "structured_data": structured}))
    except ResumeProcessingError as exc:
        print(json.dumps({"error": str(exc)}))
        raise SystemExit(2)
    except Exception:
        print(json.dumps({"error": "Resume processing is temporarily unavailable."}))
        raise SystemExit(3)
