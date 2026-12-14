from pathlib import Path
from uuid import uuid4
from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy import delete, select
from sqlalchemy.orm import Session
from ..database import get_db, settings
from ..models import Resume, Student, StudentSkill
from ..resume_schemas import ResumeAnalysisResponse, ResumeResponse, SkillResponse, SkillUpdateRequest
from ..security import bearer, subject_from_credentials
from ..services.resume_pipeline import ResumeProcessingError, process_resume_bytes

router = APIRouter(tags=["resume"])
MAX_BYTES = 5 * 1024 * 1024


def current_student(credentials: HTTPAuthorizationCredentials | None, db: Session) -> Student:
    student_id = subject_from_credentials(credentials)
    student = db.scalar(select(Student).where(Student.id == student_id))
    if not student:
        raise HTTPException(status_code=401, detail="Student account not found")
    return student


def latest_resume(student_id: int, db: Session) -> Resume | None:
    return db.scalar(select(Resume).where(Resume.student_id == student_id).order_by(Resume.updated_at.desc()))


def safe_resume(resume: Resume) -> ResumeResponse:
    return ResumeResponse.model_validate(resume)


def save_detected_skills(student: Student, structured: dict, db: Session):
    for item in structured.get("skill_details", []):
        name = str(item.get("name", "")).strip()
        category = str(item.get("category", "Skill")).strip()
        if not name:
            continue
        existing = db.scalar(select(StudentSkill).where(StudentSkill.student_id == student.id, StudentSkill.skill_name == name))
        if not existing:
            db.add(StudentSkill(student_id=student.id, skill_name=name, skill_category=category, source="resume", confidence=90))
    db.flush()
    student.skills = [skill.skill_name for skill in db.scalars(select(StudentSkill).where(StudentSkill.student_id == student.id)).all()]


@router.post("/api/resume/upload", response_model=ResumeAnalysisResponse, status_code=status.HTTP_201_CREATED)
async def upload_resume(file: UploadFile = File(...), credentials: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)):
    student = current_student(credentials, db)
    if file.content_type != "application/pdf" or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=415, detail="Only PDF resumes are accepted")
    data = await file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise HTTPException(status_code=413, detail="Resume files must be 5 MB or smaller")
    if not data:
        raise HTTPException(status_code=400, detail="The uploaded PDF is empty")
    storage_dir = Path(settings.storage_dir)
    storage_dir.mkdir(parents=True, exist_ok=True)
    storage_key = f"{student.id}/{uuid4().hex}.pdf"
    (storage_dir / storage_key.replace("/", "_" )).write_bytes(data)
    old = latest_resume(student.id, db)
    if old:
        db.delete(old)
    resume = Resume(student_id=student.id, original_filename=file.filename, file_size=len(data), storage_key=storage_key, processing_status="processing")
    db.add(resume)
    try:
        extracted_text, structured = process_resume_bytes(data)
        resume.extracted_text = extracted_text
        resume.structured_data = structured
        resume.processing_status = "processed"
        resume.processing_error = None
        save_detected_skills(student, structured, db)
    except ResumeProcessingError as exc:
        resume.processing_status = "failed"
        resume.processing_error = str(exc)
        db.commit()
        raise HTTPException(status_code=422, detail=str(exc))
    db.commit()
    db.refresh(resume)
    return {"resume": safe_resume(resume), "analysis": structured}


@router.get("/api/resume", response_model=dict)
def get_resume(credentials: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)):
    student = current_student(credentials, db)
    resume = latest_resume(student.id, db)
    return {"resume": safe_resume(resume) if resume else None}


@router.get("/api/resume/analysis", response_model=ResumeAnalysisResponse)
def get_analysis(credentials: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)):
    student = current_student(credentials, db)
    resume = latest_resume(student.id, db)
    if not resume:
        raise HTTPException(status_code=404, detail="No resume has been uploaded yet")
    return {"resume": safe_resume(resume), "analysis": resume.structured_data}


@router.delete("/api/resume", status_code=status.HTTP_204_NO_CONTENT)
def delete_resume(credentials: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)):
    student = current_student(credentials, db)
    resume = latest_resume(student.id, db)
    if resume:
        db.delete(resume)
    db.execute(delete(StudentSkill).where(StudentSkill.student_id == student.id, StudentSkill.source == "resume"))
    student.skills = [skill.skill_name for skill in db.scalars(select(StudentSkill).where(StudentSkill.student_id == student.id)).all()]
    db.commit()


@router.get("/api/students/me/skills", response_model=dict)
def get_skills(credentials: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)):
    student = current_student(credentials, db)
    skills = db.scalars(select(StudentSkill).where(StudentSkill.student_id == student.id).order_by(StudentSkill.skill_category, StudentSkill.skill_name)).all()
    return {"skills": [SkillResponse.model_validate(skill) for skill in skills]}


@router.put("/api/students/me/skills", response_model=dict)
def update_skills(payload: SkillUpdateRequest, credentials: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)):
    student = current_student(credentials, db)
    db.execute(delete(StudentSkill).where(StudentSkill.student_id == student.id))
    for skill in payload.skills:
        db.add(StudentSkill(student_id=student.id, skill_name=skill.skill_name.strip(), skill_category=skill.skill_category.strip() or "Skill", source=skill.source, confidence=90 if skill.source == "resume" else None))
    db.flush()
    saved = db.scalars(select(StudentSkill).where(StudentSkill.student_id == student.id).order_by(StudentSkill.skill_category, StudentSkill.skill_name)).all()
    student.skills = [skill.skill_name for skill in saved]
    db.commit()
    return {"skills": [SkillResponse.model_validate(skill) for skill in saved]}
