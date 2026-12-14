from pathlib import Path
import fitz

output = Path(__file__).parent / "sample_resume.pdf"
doc = fitz.open()
page = doc.new_page()
page.insert_text((72, 72), "Maya Patel\nSoftware Engineer Intern\n\nSkills\nPython, React, PostgreSQL, Docker, Machine Learning\n\nEducation\nB.Tech Computer Science, Sample University")
doc.save(output)
doc.close()
